import { describe, expect, it } from 'vitest';
import raw from '../../docs/design/PUZZLE_DATA.json';
import original from '../../XingHuaDie_MVP_Design_Package/PUZZLE_DATA.json';
import { collationConfig as config, parseCollationConfig } from '../../src/data/collation';
import { applyPuzzleAction, createCollationState, createPuzzleState, getContext, getPuzzleGate, reducePuzzle, selectPuzzle } from '../../src/puzzles/collation-engine';
import { answer, solveCurrent } from '../fixtures/collation';

const first = config.puzzles[0]!;
const second = config.puzzles[1]!;
const third = config.puzzles[2]!;
describe('配置与既定答案', () => {
  it('保留三题所有原始字段与正确答案', () => {
    for (const [index, puzzle] of original.puzzles.entries()) {
      expect(raw.puzzles[index]).toMatchObject(puzzle);
    }
  });
  it('生产配置深度冻结，三版均明确标注游戏改编', () => {
    expect(Object.isFrozen(config.puzzles[0]?.documents)).toBe(true);
    expect(config.puzzles.every(p => p.documents.length === 3 && p.documents.every(d => d.label.includes('游戏改编')))).toBe(true);
  });
  it.each(['badPair', 'unknownEvidence', 'duplicateId', 'cycle', 'missingCorrectOption', 'externalReward', 'missingSource', 'unmarkedText'])('拒绝错误配置 %s', kind => {
    const value = structuredClone(raw);
    const p = value.puzzles[0]!;
    if (kind === 'badPair') p.contradiction.targetKeywordIds = ['BAD', 'KW_01_B1'];
    if (kind === 'unknownEvidence') p.correctEvidenceIds = ['BAD'];
    if (kind === 'duplicateId') value.puzzles[1]!.puzzleId = p.puzzleId;
    if (kind === 'cycle') p.prerequisites.puzzleIds = [value.puzzles[2]!.puzzleId];
    if (kind === 'missingCorrectOption') p.correctOptionId = 'BAD';
    if (kind === 'externalReward') p.rewardEvidenceIds = ['EV_04_SHRINE_MIRROR'];
    if (kind === 'missingSource') p.providedEvidenceIds = [];
    if (kind === 'unmarkedText') p.documents[0]!.label = '真实史料';
    expect(() => parseCollationConfig(value)).toThrow();
  });
  it('新增同结构谜题无需改动交互或判题器', () => {
    const value = structuredClone(raw);
    const extra = structuredClone(value.puzzles[0]!);
    extra.puzzleId = 'PZ_FIXTURE_NEW'; extra.order = 4;
    value.puzzles.push(extra);
    const expanded = parseCollationConfig(value);
    const puzzle = expanded.puzzles[3]!;
    const context = { evidenceIds: [], completedPuzzleIds: [] };
    expect(reducePuzzle(puzzle, answer(puzzle, context), { type: 'SUBMIT' }, context).status).toBe('solved');
  });
});

describe('统一校勘判题', () => {
  const empty = { evidenceIds: [], completedPuzzleIds: [] };
  it.each([0, 1, 2])('第 %i 题保留配置答案且满足前置时通过', index => {
    const puzzle = config.puzzles[index]!;
    const context = { evidenceIds: ['EV_01_NARRATOR_SHIFT', 'EV_02_MEDICAL_NOTE', 'EV_04_SHRINE_MIRROR'], completedPuzzleIds: config.puzzles.slice(0, index).map(p => p.puzzleId) };
    const result = reducePuzzle(puzzle, answer(puzzle, context), { type: 'SUBMIT' }, context);
    expect(result.status).toBe('solved');
  });
  it('重复点击片段取消高亮，第三段不能挤掉已有配对', () => {
    let state = reducePuzzle(first, createPuzzleState(first.puzzleId), { type: 'TOGGLE_KEYWORD', keywordId: 'KW_01_A1' }, empty);
    state = reducePuzzle(first, state, { type: 'TOGGLE_KEYWORD', keywordId: 'KW_01_A1' }, empty);
    expect(state.selectedKeywordIds).toEqual([]);
    state = answer(first, empty);
    state = reducePuzzle(first, state, { type: 'TOGGLE_KEYWORD', keywordId: 'KW_01_C1' }, empty);
    expect(state.selectedKeywordIds).toEqual(first.contradiction.targetKeywordIds);
    expect(state.feedbackCode).toBe('limit');
  });
  it('顺序相反的正确配对同样有效', () => {
    const state = answer(first, empty);
    expect(reducePuzzle(first, { ...state, selectedKeywordIds: [...state.selectedKeywordIds].reverse() }, { type: 'SUBMIT' }, empty).status).toBe('solved');
  });
  it('错误片段、同本片段、错误结论均不发奖且可修正', () => {
    const state = answer(first, empty);
    expect(reducePuzzle(first, { ...state, selectedKeywordIds: ['KW_01_A2', 'KW_01_B2'] }, { type: 'SUBMIT' }, empty).feedbackCode).toBe('wrongPair');
    expect(reducePuzzle(first, { ...state, selectedKeywordIds: ['KW_01_A1', 'KW_01_A2'] }, { type: 'SUBMIT' }, empty).feedbackCode).toBe('sameDocument');
    const wrong = reducePuzzle(first, answer(first, empty, 'OPT_01_A'), { type: 'SUBMIT' }, empty);
    expect(wrong.status).toBe('editing');
    const fixed = reducePuzzle(first, wrong, { type: 'CHOOSE_OPTION', optionId: 'OPT_01_B' }, empty);
    expect(reducePuzzle(first, fixed, { type: 'SUBMIT' }, empty).status).toBe('solved');
  });
  it('未选择足够证据和未持有外部证据不能通过', () => {
    const state = answer(first, empty);
    expect(reducePuzzle(first, { ...state, selectedEvidenceIds: [] }, { type: 'SUBMIT' }, empty).feedbackCode).toBe('missingEvidence');
    expect(reducePuzzle(first, state, { type: 'TOGGLE_EVIDENCE', evidenceId: 'EV_04_SHRINE_MIRROR' }, empty).feedbackCode).toBe('missingEvidence');
  });
  it('数量足够但证据组合错误不能通过', () => {
    const context = { evidenceIds: config.evidences.map(e => e.id), completedPuzzleIds: [first.puzzleId, second.puzzleId] };
    const state = { ...answer(third, context), selectedEvidenceIds: ['EV_01_NARRATOR_SHIFT', 'EV_02_MEDICAL_NOTE'] };
    expect(reducePuzzle(third, state, { type: 'SUBMIT' }, context).feedbackCode).toBe('wrongEvidence');
  });
  it('非法 ID、缺失选择和错题状态不能产生完成', () => {
    const state = createPuzzleState(first.puzzleId);
    expect(reducePuzzle(first, state, { type: 'TOGGLE_KEYWORD', keywordId: 'BAD' }, empty).feedbackCode).toBe('invalid');
    expect(reducePuzzle(first, state, { type: 'CHOOSE_OPTION', optionId: 'BAD' }, empty).feedbackCode).toBe('invalid');
    expect(reducePuzzle(first, state, { type: 'SUBMIT' }, empty).feedbackCode).toBe('incomplete');
    expect(reducePuzzle(first, createPuzzleState('BAD'), { type: 'SUBMIT' }, empty).status).toBe('editing');
  });
  it('连续三次答错自动提示，手动提示和重置均可用', () => {
    let state = answer(first, empty, 'OPT_01_A');
    for (let i = 0; i < 3; i++) state = reducePuzzle(first, state, { type: 'SUBMIT' }, empty);
    expect(state.wrongAttempts).toBe(3);
    expect(state.hintLevel).toBe(1);
    state = reducePuzzle(first, state, { type: 'HINT' }, empty);
    expect(state.hintLevel).toBe(2);
    expect(reducePuzzle(first, state, { type: 'RESET' }, empty)).toEqual(createPuzzleState(first.puzzleId));
  });
  it('前两题只靠本模块可完成，奖励去重，第三题仍锁定', () => {
    let state = solveCurrent(createCollationState(config));
    expect(state.evidenceIds).toEqual(['EV_01_NARRATOR_SHIFT']);
    expect(applyPuzzleAction(config, state, { type: 'SUBMIT' })).toBe(state);
    expect(applyPuzzleAction(config, state, { type: 'RESET' })).toBe(state);
    state = solveCurrent(selectPuzzle(config, state, second.puzzleId));
    expect(state.evidenceIds).toEqual(['EV_01_NARRATOR_SHIFT', 'EV_02_MEDICAL_NOTE']);
    expect(selectPuzzle(config, state, third.puzzleId)).toBe(state);
    expect(getPuzzleGate(third, getContext(state)).missingEvidenceIds).toContain('EV_04_SHRINE_MIRROR');
    expect(reducePuzzle(third, createPuzzleState(third.puzzleId), { type: 'SUBMIT' }, getContext(state)).feedbackCode).toBe('locked');
  });
  it('独立夹具注入 EV_04 后可解锁第三题并完成，不增发证据', () => {
    let state = solveCurrent(createCollationState(config, ['EV_04_SHRINE_MIRROR']));
    state = solveCurrent(selectPuzzle(config, state, second.puzzleId));
    state = selectPuzzle(config, state, third.puzzleId);
    const before = state.evidenceIds;
    state = solveCurrent(state);
    expect(state.puzzles[third.puzzleId]?.status).toBe('solved');
    expect(state.evidenceIds).toEqual(before);
  });
});
