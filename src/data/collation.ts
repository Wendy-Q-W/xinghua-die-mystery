import rawConfig from '../../docs/design/PUZZLE_DATA.json' with { type: 'json' };
import type { CollationConfig, DocumentVersion, EvidenceDefinition, FeedbackCode, PuzzleDefinition } from '../puzzles/types';

export function record(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error('校勘配置需要对象');
  return value as Record<string, unknown>;
}
export function text(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error('校勘配置含空字符串');
  return value;
}
export function list(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw new Error('校勘配置需要数组');
  return value as unknown[];
}
export function ids(value: unknown): string[] {
  const result = list(value).map(text);
  if (new Set(result).size !== result.length) throw new Error('校勘配置 ID 重复');
  return result;
}
function integer(value: unknown, min: number): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min) throw new Error('校勘配置数字非法');
  return value;
}
function documents(value: unknown): DocumentVersion[] {
  const result = list(value).map(item => {
    const d = record(item);
    return { id: text(d['id']), title: text(d['title']), label: text(d['label']),
      fragments: list(d['fragments']).map(fragment => {
        const f = record(fragment);
        return { text: text(f['text']), keywordId: f['keywordId'] === null ? null : text(f['keywordId']) };
      }) };
  });
  if (result.length !== 3 || new Set(result.map(d => d.id)).size !== 3 || result.some(d => !d.label.includes('游戏改编') || d.fragments.length === 0)) throw new Error('需要三版明确标注游戏改编的文献');
  return result;
}
export function parseCollationConfig(value: unknown): CollationConfig {
  const raw = record(value);
  if (raw['schemaVersion'] !== '1.0.0') throw new Error('校勘数据版本不兼容');
  const evidences: EvidenceDefinition[] = list(raw['evidences']).map(item => {
    const e = record(item);
    const source = e['source'];
    if (source !== 'document' && source !== 'external') throw new Error('证据来源无效');
    return { id: text(e['id']), title: text(e['title']), description: text(e['description']), source };
  });
  const evidenceIds = evidences.map(e => e.id);
  if (new Set(evidenceIds).size !== evidenceIds.length) throw new Error('证据 ID 重复');
  const feedbackCodes: Exclude<FeedbackCode, 'none'>[] = ['incomplete', 'limit', 'sameDocument', 'wrongPair', 'missingEvidence', 'wrongEvidence', 'wrongConclusion', 'invalid', 'locked', 'success'];
  const puzzles: PuzzleDefinition[] = list(raw['puzzles']).map(item => {
    const p = record(item);
    const contradiction = record(p['contradiction']);
    const pair = ids(contradiction['targetKeywordIds']);
    if (pair.length !== 2 || !pair[0] || !pair[1]) throw new Error('每题必须恰有两个目标词');
    const prereq = record(p['prerequisites']);
    const feedback = record(p['feedback']);
    const definition: PuzzleDefinition = {
      puzzleId: text(p['puzzleId']), order: integer(p['order'], 1), difficulty: text(p['difficulty']),
      title: text(p['title']), prompt: text(p['prompt']), adaptationNotice: text(p['adaptationNotice']),
      documents: documents(p['documents']), contradiction: { targetKeywordIds: [pair[0], pair[1]] },
      requiredEvidenceCount: integer(p['requiredEvidenceCount'], 1), correctEvidenceIds: ids(p['correctEvidenceIds']),
      correctOptionId: text(p['correctOptionId']),
      options: list(p['options']).map(option => { const o = record(option); return { id: text(o['id']), text: text(o['text']) }; }),
      providedEvidenceIds: ids(p['providedEvidenceIds']), rewardEvidenceIds: ids(p['rewardEvidenceIds']),
      prerequisites: { puzzleIds: ids(prereq['puzzleIds']), evidenceIds: ids(prereq['evidenceIds']) },
      hints: list(p['hints']).map(text),
      feedback: Object.fromEntries(feedbackCodes.map(code => [code, text(feedback[code])])) as PuzzleDefinition['feedback'],
    };
    const keywords = definition.documents.flatMap(d => d.fragments.flatMap(f => f.keywordId ? [f.keywordId] : []));
    const optionIds = definition.options.map(o => o.id);
    const refs = [...definition.correctEvidenceIds, ...definition.providedEvidenceIds, ...definition.rewardEvidenceIds, ...definition.prerequisites.evidenceIds];
    if (new Set(keywords).size !== keywords.length || pair.some(id => !keywords.includes(id))
      || definition.documents.filter(d => d.fragments.some(f => pair.includes(f.keywordId ?? ''))).length !== 2
      || !optionIds.includes(definition.correctOptionId) || new Set(optionIds).size !== optionIds.length || optionIds.length < 2
      || refs.some(id => !evidenceIds.includes(id)) || definition.correctEvidenceIds.length !== definition.requiredEvidenceCount
      || definition.providedEvidenceIds.some(id => evidences.find(e => e.id === id)?.source !== 'document')
      || definition.rewardEvidenceIds.some(id => evidences.find(e => e.id === id)?.source === 'external')
      || !definition.adaptationNotice.includes('游戏改编') || definition.hints.length === 0) throw new Error('谜题引用、改编标注或证据配置不完整');
    return definition;
  });
  if (puzzles.length === 0 || new Set(puzzles.map(p => p.puzzleId)).size !== puzzles.length
    || puzzles.some((p, i) => p.order !== i + 1 || p.prerequisites.puzzleIds.some(id => !puzzles.slice(0, i).some(previous => previous.puzzleId === id)))) throw new Error('谜题顺序或前置条件非法');
  // Verify that every required evidence has a configured source before its use.
  const earned = new Set<string>();
  for (const puzzle of puzzles) {
    for (const id of [...puzzle.correctEvidenceIds, ...puzzle.prerequisites.evidenceIds]) {
      if (!earned.has(id) && !puzzle.providedEvidenceIds.includes(id) && evidences.find(e => e.id === id)?.source !== 'external') throw new Error('证据依赖不可达');
    }
    puzzle.rewardEvidenceIds.forEach(id => earned.add(id));
  }
  return deepFreeze({ schemaVersion: '1.0.0', contentVersion: text(raw['contentVersion']), gameTitle: text(raw['gameTitle']), evidences, puzzles });
}
function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object') {
    Object.values(value).forEach(item => deepFreeze(item));
    Object.freeze(value);
  }
  return value;
}
export const collationConfig = parseCollationConfig(rawConfig);
