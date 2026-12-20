import { describe, expect, it, vi } from 'vitest';
import { collationConfig as config } from '../../src/data/collation';
import { applyPuzzleAction, createCollationState, selectPuzzle } from '../../src/puzzles/collation-engine';
import { checksum, createSaveRepository, decodeSave, encodeSave, SAVE_KEY } from '../../src/core/save-system';
import { solveCurrent } from '../fixtures/collation';

function twoSolved(external = false) {
  let state = solveCurrent(createCollationState(config, external ? ['EV_04_SHRINE_MIRROR'] : []));
  state = solveCurrent(selectPuzzle(config, state, 'PZ_02_DEATH_DATE'));
  return state;
}
function resign(value: string, edit: (payload: Record<string, unknown>) => void): string {
  const save = JSON.parse(value) as { payload: Record<string, unknown>; checksum: string };
  edit(save.payload);
  save.checksum = checksum(JSON.stringify(save.payload));
  return JSON.stringify(save);
}

describe('完成和编辑进度恢复', () => {
  it('两题完成后恢复答案与唯一奖励，第三题保持锁定', () => {
    const state = twoSolved();
    const restored = decodeSave(config, encodeSave(config, state));
    expect(restored).toEqual(state);
    expect(restored.evidenceIds).toEqual(['EV_01_NARRATOR_SHIFT', 'EV_02_MEDICAL_NOTE']);
    expect(applyPuzzleAction(config, restored, { type: 'SUBMIT' })).toBe(restored);
    expect(selectPuzzle(config, restored, 'PZ_03_REINTERPRET')).toBe(restored);
  });
  it('草稿、高亮、线索、结论和提示级别可恢复', () => {
    let state = createCollationState(config);
    state = applyPuzzleAction(config, state, { type: 'TOGGLE_KEYWORD', keywordId: 'KW_01_A1' });
    state = applyPuzzleAction(config, state, { type: 'TOGGLE_EVIDENCE', evidenceId: 'EV_01_NARRATOR_SHIFT' });
    state = applyPuzzleAction(config, state, { type: 'CHOOSE_OPTION', optionId: 'OPT_01_B' });
    state = applyPuzzleAction(config, state, { type: 'HINT' });
    expect(decodeSave(config, encodeSave(config, state))).toEqual(state);
  });
  it('独立 EV_04 夹具的第三题完成状态恢复后仍不重复奖励', () => {
    let state = selectPuzzle(config, twoSolved(true), 'PZ_03_REINTERPRET');
    state = solveCurrent(state);
    const restored = decodeSave(config, encodeSave(config, state));
    expect(restored).toEqual(state);
    expect(restored.puzzles['PZ_03_REINTERPRET']?.status).toBe('solved');
    expect(applyPuzzleAction(config, restored, { type: 'SUBMIT' })).toBe(restored);
  });
  it('校验和已重算的伪造完成、未知线索、非法活动题均被领域校验拒绝', () => {
    const initial = encodeSave(config, createCollationState(config));
    const forged = resign(initial, payload => { (payload['puzzles'] as { status: string }[])[0]!.status = 'solved'; });
    expect(() => decodeSave(config, forged)).toThrow();
    const badActive = resign(initial, payload => { payload['activePuzzleId'] = 'PZ_03_REINTERPRET'; });
    expect(() => decodeSave(config, badActive)).toThrow();
    const badExternal = resign(initial, payload => { payload['externalEvidenceIds'] = ['BAD']; });
    expect(() => decodeSave(config, badExternal)).toThrow();
    const badDraft = resign(initial, payload => { (payload['puzzles'] as { selectedKeywordIds: string[] }[])[2]!.selectedKeywordIds = ['KW_03_A1']; });
    expect(() => decodeSave(config, badDraft)).toThrow();
  });
  it('移除外部 EV_04 后即使重算校验和也不能保留第三题完成', () => {
    const solved = solveCurrent(selectPuzzle(config, twoSolved(true), 'PZ_03_REINTERPRET'));
    const missing = resign(encodeSave(config, solved), payload => { payload['externalEvidenceIds'] = []; });
    expect(() => decodeSave(config, missing)).toThrow();
  });
  it.each(['{', '{}', '{"schemaVersion":99}', 'null'])('损坏存档 %s 安全退回', serialized => {
    const storage = { getItem: () => serialized, setItem: vi.fn() };
    expect(createSaveRepository(config, () => storage).load()).toEqual({ status: 'invalid', state: null });
    expect(storage.setItem).not.toHaveBeenCalled();
  });
  it('版本不兼容和校验和不匹配均拒绝', () => {
    const serialized = encodeSave(config, createCollationState(config));
    expect(() => decodeSave(config, serialized.replace('C02.1', 'C02.0'))).toThrow();
    expect(() => decodeSave(config, serialized.replace('KW_NOT_USED', 'BAD').replace('editing', 'solved'))).toThrow();
  });
  it('存储拒绝读取或写入时降级，内存内游戏仍可完成', () => {
    const repo = createSaveRepository(config, () => { throw new Error('SecurityError'); });
    expect(repo.load()).toEqual({ status: 'unavailable', state: null });
    const state = twoSolved();
    expect(repo.save(state)).toBe(false);
    expect(state.puzzles['PZ_02_DEATH_DATE']?.status).toBe('solved');
  });
  it('localStorage 适配器使用指定键且保存后可恢复', () => {
    const values = new Map<string, string>();
    const repo = createSaveRepository(config, () => ({ getItem: key => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value); } }));
    expect(repo.load().status).toBe('empty');
    expect(repo.save(twoSolved())).toBe(true);
    expect(values.has(SAVE_KEY)).toBe(true);
    expect(repo.load().state?.evidenceIds).toHaveLength(2);
  });
});


describe('Q04-A 存档修订与冲突', () => {
  const memory = () => {
    const values = new Map<string,string>();
    return {getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);}};
  };
  it('旧标签从同一基线读取后，不得覆盖另一标签已保存证据；冲突持续到重新建立仓库', () => {
    const storage=memory();const a=createSaveRepository(config,()=>storage),b=createSaveRepository(config,()=>storage);
    a.load();b.load();expect(a.save(twoSolved())).toBe(true);const latest=storage.getItem(SAVE_KEY);
    expect(b.save(createCollationState(config))).toBe(false);expect(b.getWriteStatus()).toBe('conflict');expect(storage.getItem(SAVE_KEY)).toBe(latest);
    b.load();expect(b.save(createCollationState(config))).toBe(false);
    const reloaded=createSaveRepository(config,()=>storage);expect(reloaded.load().state?.evidenceIds).toHaveLength(2);expect(reloaded.save(twoSolved())).toBe(true);
  });
  it('旧版无revision存档可恢复，保存后递增修订且内容版本与证据不变', () => {
    const storage=memory();storage.setItem(SAVE_KEY,encodeSave(config,twoSolved()));const repo=createSaveRepository(config,()=>storage);
    const loaded=repo.load();expect(loaded.status).toBe('restored');expect(repo.save(loaded.state!)).toBe(true);
    let raw=JSON.parse(storage.getItem(SAVE_KEY)!);expect(raw.revision).toBe(1);expect(raw.schemaVersion).toBe(1);expect(raw.contentVersion).toBe(config.contentVersion);expect(decodeSave(config,JSON.stringify(raw)).evidenceIds).toHaveLength(2);
    expect(repo.save(loaded.state!)).toBe(true);raw=JSON.parse(storage.getItem(SAVE_KEY)!);expect(raw.revision).toBe(2);
  });
  it('外部改动可由storage通知前置检查发现，且只读会话从不写入', () => {
    const storage=memory();const repo=createSaveRepository(config,()=>storage);repo.load();storage.setItem(SAVE_KEY,encodeSave(config,twoSolved()));expect(repo.checkForConflict()).toBe(true);expect(repo.getWriteStatus()).toBe('conflict');
    const readonly=createSaveRepository(config,()=>storage,{writable:false});readonly.load();const value=storage.getItem(SAVE_KEY);expect(readonly.save(createCollationState(config))).toBe(false);expect(storage.getItem(SAVE_KEY)).toBe(value);
  });
  it.each([-1,1.5,'2',Number.MAX_SAFE_INTEGER])('非法revision %s 不恢复', revision => {
    const raw=JSON.parse(encodeSave(config,twoSolved()));raw.revision=revision;expect(()=>decodeSave(config,JSON.stringify(raw))).toThrow();
  });
  it('损坏存档经用户选择新局后可以保存有效初始状态', () => {
    const storage=memory();storage.setItem(SAVE_KEY,'{broken');const repo=createSaveRepository(config,()=>storage);expect(repo.load().status).toBe('invalid');expect(repo.save(createCollationState(config))).toBe(true);expect(repo.load().status).toBe('restored');
  });
});
