import { describe, expect, it, vi } from 'vitest';
import { createGameStore, type GameState, type GameStore } from '../../src/core/game-state';
import { createSaveRepository, encodeSave } from '../../src/core/save-system';
import { collationConfig as config } from '../../src/data/collation';
import { createStoryState } from '../../src/dialogue/story-state';
import { MIRROR_HOTSPOTS } from '../../src/puzzles/mirror-puzzle';
import { RAIN_MELODY, type RainNote } from '../../src/puzzles/rain-melody';
import { intro } from '../fixtures/story';

function atRainScene() {
  const store = createGameStore({ inputLockMs: 0 });
  store.dispatch('START_GAME');
  intro(store);
  return store;
}

function play(store: GameStore, note: RainNote) {
  return store.dispatch({ type: 'PLAY_NOTE', note });
}

function load(state: GameState, story = state.story) {
  const value = encodeSave(config, state.collation, state.mirror, story);
  return createSaveRepository(config, () => ({ getItem: () => value, setItem: vi.fn() })).load();
}

describe('序幕 · 雨中拾音', () => {
  it('未点第一声时续玩仍在拾音，主动开始校勘后续玩留在文献桌', () => {
    const store = atRainScene();
    const resume = () => {
      const saved = load(store.getState());
      const session = createGameStore({initialStory:saved.story!, initialCollation:saved.state!});
      session.dispatch('RESUME_COLLATION');
      return session.getState().sceneId;
    };
    expect(resume()).toBe('SCN_INTRO');
    expect(store.dispatch('REVISIT_VERDICT')).toBe(false);
    expect(store.dispatch('OPEN_COLLATION')).toBe(true);
    expect(resume()).toBe('STAGE_1');
  });
  it('只能在序幕对话结束后拾音，允许直接跳过支线', () => {
    const store = createGameStore({ inputLockMs: 0 });
    expect(play(store, 'eaves')).toBe(false);
    store.dispatch('START_GAME');
    expect(play(store, 'eaves')).toBe(false);
    intro(store);
    expect(store.dispatch('OPEN_COLLATION')).toBe(true);
    expect(play(store, 'eaves')).toBe(false);
    expect(store.getState().story.melodyStep).toBe(0);
  });

  it('错音不回退、不写档，四音完成后不能重复收录，也不会发放主线证据', () => {
    const store = atRainScene();
    const listener = vi.fn();
    store.subscribe(listener);
    const initial = store.getState();
    expect(RAIN_MELODY).toEqual(['eaves', 'pagoda', 'letter', 'pagoda']);
    for (const [step, note] of RAIN_MELODY.entries()) {
      const before = store.getState();
      expect(play(store, note === 'letter' ? 'pagoda' : 'letter')).toBe(false);
      expect(store.getState()).toBe(before);
      expect(play(store, note)).toBe(true);
      expect(store.getState().story.melodyStep).toBe(step + 1);
    }
    expect(play(store, 'eaves')).toBe(false);
    expect(listener).toHaveBeenCalledTimes(4);
    expect(store.getState().story.melodyStep).toBe(4);
    expect(Object.isFrozen(store.getState().story)).toBe(true);
    expect(store.getState().collation).toBe(initial.collation);
    expect(store.getState().mirror).toBe(initial.mirror);
  });

  it.each([1, 2, 3, 4])('保存第 %i 音后继续序幕，开始答题后优先恢复校勘草稿', count => {
    const store = atRainScene();
    for (const note of RAIN_MELODY.slice(0, count)) play(store, note);
    const saved = load(store.getState());
    expect(saved.status).toBe('restored');
    const resumed = createGameStore({ inputLockMs: 0, initialStory: saved.story!, initialCollation: saved.state! });
    resumed.dispatch('RESUME_COLLATION');
    expect(resumed.getState().sceneId).toBe('SCN_INTRO');
    expect(resumed.getState().story.melodyStep).toBe(count);
    for (const note of RAIN_MELODY.slice(count)) expect(play(resumed, note)).toBe(true);
    resumed.dispatch('OPEN_COLLATION');
    resumed.dispatch({ type: 'PUZZLE', action: { type: 'TOGGLE_KEYWORD', keywordId: 'KW_01_A1' } });
    resumed.dispatch('RETURN_TO_COVER');
    resumed.dispatch('RESUME_COLLATION');
    expect(resumed.getState().sceneId).toBe('STAGE_1');
    expect(resumed.getState().story.melodyStep).toBe(4);
    expect(resumed.getState().collation.puzzles['PZ_01_NARRATOR']?.selectedKeywordIds).toEqual(['KW_01_A1']);
  });

  it('没有拾音字段的旧存档沿用原来的继续入口', () => {
    const state = atRainScene().getState();
    const { nodeId, introChoice, visited } = state.story;
    const saved = load(state, { nodeId, introChoice, visited });
    expect(saved.recoveryMessage).toBeUndefined();
    expect(saved.story?.melodyStep).toBe(0);
    const resumed = createGameStore({ initialStory: saved.story! });
    resumed.dispatch('RESUME_COLLATION');
    expect(resumed.getState().sceneId).toBe('STAGE_1');
  });

  it.each([-1, .5, 5, '4', null, true])('拾音计数 %s 非法时仅清除拾音进度', value => {
    const state = atRainScene().getState();
    const saved = load(state, { ...state.story, melodyStep: value as number });
    expect(saved.status).toBe('restored');
    expect(saved.recoveryMessage).toBeUndefined();
    expect(saved.story).toEqual({ ...state.story, melodyStep: 0 });
  });

  it('拾音记录贯穿三卷、合镜及真结局，重新开始时重置', () => {
    const store = atRainScene();
    for (const note of RAIN_MELODY) play(store, note);
    const solve = () => {
      const puzzle = config.puzzles.find(p => p.puzzleId === store.getState().collation.activePuzzleId)!;
      for (const keywordId of puzzle.contradiction.targetKeywordIds) {
        store.dispatch({ type: 'PUZZLE', action: { type: 'TOGGLE_KEYWORD', keywordId } });
      }
      for (const evidenceId of puzzle.correctEvidenceIds) {
        store.dispatch({ type: 'PUZZLE', action: { type: 'TOGGLE_EVIDENCE', evidenceId } });
      }
      store.dispatch({ type: 'PUZZLE', action: { type: 'CHOOSE_OPTION', optionId: puzzle.correctOptionId } });
      store.dispatch({ type: 'PUZZLE', action: { type: 'SUBMIT' } });
    };
    const advance = () => { while (store.dispatch('STORY_NEXT')) { /* stop at the next decision */ } };
    store.dispatch('OPEN_COLLATION');
    solve();
    store.dispatch({ type: 'SELECT_PUZZLE', puzzleId: 'PZ_02_DEATH_DATE' });
    solve();
    advance();
    expect(store.dispatch('OPEN_MIRROR')).toBe(true);
    store.dispatch({ type: 'MIRROR', action: { type: 'SLIDER', value: 50 } });
    store.dispatch({ type: 'MIRROR', action: { type: 'TICK', elapsedMs: 300 } });
    advance();
    for (const { id, x, y, w, h } of MIRROR_HOTSPOTS) {
      const point = { x: x + w / 2, y: y + h / 2 };
      store.dispatch({ type: 'MIRROR', action: { type: 'LENS', ...point } });
      store.dispatch({ type: 'MIRROR', action: { type: 'HIT', id, ...point } });
    }
    advance();
    expect(store.dispatch('RETURN_COLLATION')).toBe(true);
    solve();
    advance();
    expect(store.dispatch({ type: 'STORY_CHOICE', choiceId: 'CHOOSE_TRUE' })).toBe(true);
    advance();
    expect(load(store.getState()).story).toMatchObject({ nodeId: 'END', melodyStep: 4 });
    const bag = store.getState().collation;
    expect(store.dispatch('REVISIT_VERDICT')).toBe(true);
    expect(store.getState().story.nodeId).toBe('PUZZLE_3B');
    expect(store.dispatch({type:'STORY_CHOICE',choiceId:'CHOOSE_LOOP'})).toBe(true);
    advance();
    expect(store.dispatch({type:'STORY_CHOICE',choiceId:'CHOOSE_TRUE'})).toBe(true);
    advance();
    expect(store.getState().collation).toBe(bag);
    expect(load(store.getState()).story?.visited).toContain('NODE_303_LOOP');
    store.dispatch('RESTART');
    expect(store.getState().story).toEqual(createStoryState());
    expect(store.getState().story.melodyStep).toBe(0);
    expect(store.dispatch('UNDO_RESTART')).toBe(true);
    expect(store.getState().story.nodeId).toBe('END');
    expect(store.getState().collation).toBe(bag);
    store.dispatch('RESTART');
    store.dispatch('START_GAME');
    expect(store.dispatch('UNDO_RESTART')).toBe(false);
  });
});
