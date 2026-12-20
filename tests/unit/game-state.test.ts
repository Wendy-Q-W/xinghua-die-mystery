import {intro} from '../fixtures/story';
import { describe, expect, it, vi } from 'vitest';
import { createGameStore } from '../../src/core/game-state';

describe('游戏状态与入口门禁', () => {
  it('从首页进入已确认的序幕首节点', () => {
    const store = createGameStore();
    expect(store.getState().sceneId).toBe('SCN_COVER');
    expect(store.dispatch('START_GAME')).toBe(true);
    expect(store.getState()).toMatchObject({ sceneId: 'SCN_INTRO', currentNodeId: 'NODE_001', status: 'playing' });
    expect(Object.isFrozen(store.getState())).toBe(true);
  });
  it('重复开始不重复触发场景通知', () => {
    const store = createGameStore();
    const listener = vi.fn();
    store.subscribe(listener);
    store.dispatch('START_GAME');
    expect(store.dispatch('START_GAME')).toBe(false);
    expect(listener).toHaveBeenCalledTimes(1);
  });
  it('首页不能执行返回操作', () => {
    const store = createGameStore();
    expect(store.dispatch('RETURN_TO_COVER')).toBe(false);
    expect(store.getState().status).toBe('ready');
  });
  it('250ms 内阻止连点，边界时刻可返回和重新进入', () => {
    let time = 0;
    const store = createGameStore({ now: () => time });
    store.dispatch('START_GAME');
    time = 249;
    expect(store.dispatch('RETURN_TO_COVER')).toBe(false);
    time = 250;
    expect(store.dispatch('RETURN_TO_COVER')).toBe(true);
    time = 500;
    expect(store.dispatch('START_GAME')).toBe(true);
  });
  it('场景解除订阅后不再收到更新', () => {
    const store = createGameStore();
    const listener = vi.fn();
    store.subscribe(listener)();
    store.dispatch('START_GAME');
    expect(listener).not.toHaveBeenCalled();
  });
});


describe('C02 全局状态门禁', () => {
  it('不能在封面操作谜题，也不能从封面跳过序幕直接 OPEN', () => {
    const store = createGameStore({ inputLockMs: 0 });
    expect(store.dispatch({ type: 'PUZZLE', action: { type: 'SUBMIT' } })).toBe(false);
    expect(store.dispatch('OPEN_COLLATION')).toBe(false);
    expect(store.getState().sceneId).toBe('SCN_COVER');
  });
  it('进入校勘并返回不会丢失当前草稿', () => {
    const store = createGameStore({ inputLockMs: 0 });
    store.dispatch('START_GAME');intro(store);
    store.dispatch('OPEN_COLLATION');
    store.dispatch({ type: 'PUZZLE', action: { type: 'TOGGLE_KEYWORD', keywordId: 'KW_01_A1' } });
    store.dispatch('RETURN_TO_COVER');
    store.dispatch('RESUME_COLLATION');
    expect(store.getState().collation.puzzles['PZ_01_NARRATOR']?.selectedKeywordIds).toEqual(['KW_01_A1']);
  });
  it('非法题号及第三题越权选择不改变全局状态', () => {
    const store = createGameStore({ inputLockMs: 0 });
    store.dispatch('RESUME_COLLATION');
    const before = store.getState();
    expect(store.dispatch({ type: 'SELECT_PUZZLE', puzzleId: 'BAD' })).toBe(false);
    expect(store.dispatch({ type: 'SELECT_PUZZLE', puzzleId: 'PZ_03_REINTERPRET' })).toBe(false);
    expect(store.getState()).toBe(before);
  });
  it('250ms 内相同表单的重复提交不重复累计错误', () => {
    let time = 0;
    const store = createGameStore({ now: () => time });
    store.dispatch('RESUME_COLLATION');intro(store);time=250;store.dispatch('OPEN_COLLATION');
    store.dispatch({ type: 'PUZZLE', action: { type: 'SUBMIT' } });
    const before = store.getState();
    expect(store.dispatch({ type: 'PUZZLE', action: { type: 'SUBMIT' } })).toBe(false);
    expect(store.getState()).toBe(before);
    time = 500;
    expect(store.dispatch({ type: 'PUZZLE', action: { type: 'SUBMIT' } })).toBe(true);
  });
});
