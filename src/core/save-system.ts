import { validateStory, inferStory } from '../dialogue/story-state';
import type { StoryState } from '../dialogue/story-state';
import { createMirrorState } from '../puzzles/mirror-puzzle';
import { parseMirror } from '../puzzles/mirror-puzzle';
import type { MirrorState } from '../puzzles/mirror-puzzle';
import type { CollationConfig, CollationState, PuzzleState } from '../puzzles/types';
import { MAX_WRONG_ATTEMPTS, createCollationState, createPuzzleState, freezeCollation, freezePuzzle, getAvailableEvidenceIds, getContext, getPuzzleGate, reducePuzzle } from '../puzzles/collation-engine';
import { ids, list, record, text } from '../data/collation';

export const SAVE_KEY = 'XHD_MVP_AUTOSAVE_V1';
interface PuzzleSnapshot extends Omit<PuzzleState, 'feedbackCode'> {}
interface CollationSnapshot {
  readonly story?:StoryState;
  readonly storyVersion?:'1.0.0';
  readonly mirror?: MirrorState;
  readonly evidenceOrder?: readonly string[];
  readonly activePuzzleId: string;
  readonly externalEvidenceIds: readonly string[];
  readonly puzzles: readonly PuzzleSnapshot[];
}
export interface SaveData {
  readonly revision?: number;
  readonly schemaVersion: 1;
  readonly contentVersion: string;
  readonly payload: CollationSnapshot;
  readonly checksum: string;
}
export interface StoragePort {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
export type SaveLoadResult = { readonly status: 'empty' | 'restored' | 'invalid' | 'unavailable'; readonly state: CollationState | null; readonly mirror?: MirrorState; readonly story?:StoryState; readonly recoveryMessage?:string };

// FNV-1a over JS UTF-16 code units: detects accidental corruption, not authentication.
export function checksum(value: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) hash = Math.imul(hash ^ value.charCodeAt(i), 0x01000193);
  return (hash >>> 0).toString(16).padStart(8, '0');
}
export function encodeSave(config: CollationConfig, state: CollationState, mirror?: MirrorState, story?:StoryState): string {
  const payload: CollationSnapshot = {
    ...(story ? {story,storyVersion:'1.0.0' as const}:{}),
    ...(mirror ? { mirror } : {}),
    evidenceOrder: state.evidenceIds,
    activePuzzleId: state.activePuzzleId,
    externalEvidenceIds: state.evidenceIds.filter(id => config.evidences.some(e => e.id === id && e.source === 'external')),
    puzzles: config.puzzles.map(p => {
      const current = state.puzzles[p.puzzleId];
      if (!current) throw new Error('无法保存缺失谜题');
      const { feedbackCode: _feedback, ...snapshot } = current;
      return snapshot;
    }),
  };
  const save: SaveData = { schemaVersion: 1, contentVersion: config.contentVersion, payload, checksum: checksum(JSON.stringify(payload)) };
  return JSON.stringify(save);
}
function count(value: unknown, max: number): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0 || value > max) throw new Error('存档计数无效');
  return value;
}
export function decodeSave(config: CollationConfig, serialized: string): CollationState {
  const envelope = record(JSON.parse(serialized) as unknown);
  if (envelope['schemaVersion'] !== 1 || envelope['contentVersion'] !== config.contentVersion
    || envelope['checksum'] !== checksum(JSON.stringify(envelope['payload']))) throw new Error('存档版本或校验和无效');
  if (envelope['revision'] !== undefined) count(envelope['revision'], Number.MAX_SAFE_INTEGER - 1);
  const payload = record(envelope['payload']);
  const snapshots = list(payload['puzzles']);
  if (snapshots.length !== config.puzzles.length) throw new Error('存档谜题数量不符');
  let state = createCollationState(config, ids(payload['externalEvidenceIds']));
  for (const [index, puzzle] of config.puzzles.entries()) {
    const raw = record(snapshots[index]);
    if (raw['puzzleId'] !== puzzle.puzzleId || (raw['status'] !== 'editing' && raw['status'] !== 'solved')) throw new Error('存档谜题状态非法');
    const selectedKeywordIds = ids(raw['selectedKeywordIds']);
    const selectedEvidenceIds = ids(raw['selectedEvidenceIds']);
    const selectedOptionId = raw['selectedOptionId'] === null ? null : text(raw['selectedOptionId']);
    const keywords = puzzle.documents.flatMap(d => d.fragments.map(f => f.keywordId));
    const context = getContext(state);
    const available = getAvailableEvidenceIds(puzzle, context);
    if (selectedKeywordIds.length > 2 || selectedKeywordIds.some(id => !keywords.includes(id))
      || selectedEvidenceIds.some(id => !available.includes(id))
      || (selectedOptionId !== null && !puzzle.options.some(o => o.id === selectedOptionId))) throw new Error('存档含非法选择');
    let restored = freezePuzzle({ ...createPuzzleState(puzzle.puzzleId), selectedKeywordIds, selectedEvidenceIds, selectedOptionId,
      wrongAttempts: Math.min(MAX_WRONG_ATTEMPTS, count(raw['wrongAttempts'], Number.MAX_SAFE_INTEGER)), hintLevel: count(raw['hintLevel'], puzzle.hints.length) });
    if (raw['status'] === 'solved') {
      restored = reducePuzzle(puzzle, restored, { type: 'SUBMIT' }, context);
      if (restored.status !== 'solved') throw new Error('存档已完成答案或前置条件无效');
    } else if (!getPuzzleGate(puzzle, context).unlocked && (selectedKeywordIds.length || selectedEvidenceIds.length || selectedOptionId || restored.hintLevel || restored.wrongAttempts)) {
      throw new Error('锁定谜题含越权进度');
    }
    state = freezeCollation({ ...state, puzzles: { ...state.puzzles, [puzzle.puzzleId]: restored },
      evidenceIds: [...new Set([...state.evidenceIds, ...(restored.status === 'solved' ? puzzle.rewardEvidenceIds : [])])] });
  }
  if (payload['mirror'] !== undefined) {
    const mirror = parseMirror(payload['mirror']);
    if (mirror.phase !== 'STATE_INIT' && config.puzzles.slice(0, 2).some(p => state.puzzles[p.puzzleId]?.status !== 'solved')) throw new Error('镜面前置进度缺失');
    if (mirror.phase === 'STATE_SOLVED' && !['EV_03_CALENDAR_ANOMALY','EV_04_SHRINE_MIRROR'].every(id => state.evidenceIds.includes(id))) throw new Error('镜面奖励不完整');
  }
  const activePuzzleId = text(payload['activePuzzleId']);
  const active = config.puzzles.find(p => p.puzzleId === activePuzzleId);
  if (!active || !getPuzzleGate(active, getContext(state)).unlocked) throw new Error('存档当前题不可进入');
  const evidenceOrder = payload['evidenceOrder'] === undefined ? state.evidenceIds : ids(payload['evidenceOrder']);
  if (evidenceOrder.length !== state.evidenceIds.length || evidenceOrder.some(id => !state.evidenceIds.includes(id))) throw new Error('存档证据顺序不符');
  return freezeCollation({ ...state, activePuzzleId, evidenceIds: evidenceOrder });
}
export type SaveWriteStatus = 'ready' | 'saved' | 'conflict' | 'unavailable';
export const SAVE_CONFLICT_MESSAGE = '存档冲突：另一标签页正在使用或已更新此存档。本页已暂停保存；请切回该页，或关闭其他游戏页面后刷新本页，恢复最新进度。';
export function createSaveRepository(config: CollationConfig, getStorage: () => StoragePort, options: { writable?: boolean } = {}) {
  let expectedSerialized: string | null | undefined;
  let revision = 0;
  let conflicted = options.writable === false;
  let writeStatus: SaveWriteStatus = conflicted ? 'conflict' : 'ready';
  return {
    getWriteStatus: (): SaveWriteStatus => writeStatus,
    checkForConflict(): boolean {
      try {
        if (expectedSerialized !== undefined && getStorage().getItem(SAVE_KEY) !== expectedSerialized) conflicted = true;
        if (conflicted) writeStatus = 'conflict';
      } catch { writeStatus = 'unavailable'; }
      return conflicted;
    },
    load(): SaveLoadResult {
      let serialized: string | null;
      try { serialized = getStorage().getItem(SAVE_KEY); expectedSerialized = serialized; revision = 0; } catch { writeStatus = 'unavailable'; return { status: 'unavailable', state: null }; }
      if (serialized === null) return { status: 'empty', state: null };
      try {
        const state=decodeSave(config,serialized);const envelope=JSON.parse(serialized) as SaveData;revision=envelope.revision??0;const payload=envelope.payload;
        const mirror=payload.mirror?parseMirror(payload.mirror):undefined;
        if(!payload.story)return {status:'restored',state,...(mirror?{mirror}:{} )};
        try{if(payload.storyVersion!=='1.0.0')throw new Error('剧情版本不兼容');const story=validateStory(payload.story,state,mirror??createMirrorState());return {status:'restored',state,...(mirror?{mirror}:{}),story};}
        catch{return {status:'restored',state,...(mirror?{mirror}:{}),story:inferStory(state,mirror??createMirrorState()),recoveryMessage:'剧情进度异常，已按核验过的证据恢复安全节点。'};}
      }
      catch { return { status: 'invalid', state: null }; }
    },
    save(state: CollationState, mirror?: MirrorState, story?:StoryState): boolean {
      if (conflicted) { writeStatus = 'conflict'; return false; }
      try {
        const storage = getStorage();
        const current = storage.getItem(SAVE_KEY);
        if (expectedSerialized === undefined) {
          expectedSerialized = current;
          if (current !== null) { decodeSave(config, current); revision = (JSON.parse(current) as SaveData).revision ?? 0; }
        }
        if (current !== expectedSerialized) { conflicted = true; writeStatus = 'conflict'; return false; }
        const nextRevision = count(revision + 1, Number.MAX_SAFE_INTEGER - 1);
        const envelope = JSON.parse(encodeSave(config, state, mirror, story)) as SaveData;
        const serialized = JSON.stringify({ ...envelope, revision: nextRevision });
        storage.setItem(SAVE_KEY, serialized);
        expectedSerialized = serialized; revision = nextRevision; writeStatus = 'saved';
        return true;
      } catch { writeStatus = 'unavailable'; return false; }
    },
  };
}
