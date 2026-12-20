import { describe, expect, it, vi } from 'vitest';
import { createGameStore } from '../../src/core/game-state';
import { SceneManager } from '../../src/core/scene-manager';

function setup() {
  const store = createGameStore({ inputLockMs: 0 });
  const disposeCover = vi.fn();
  const disposeIntro = vi.fn();
  const cover = { mount: vi.fn(() => disposeCover) };
  const intro = { mount: vi.fn(() => disposeIntro) };
  const manager = new SceneManager(store, { SCN_ENDING:{mount:vi.fn(()=>vi.fn())},SCN_COVER: cover, SCN_INTRO: intro, STAGE_2: { mount: vi.fn(() => vi.fn()) }, STAGE_1: { mount: vi.fn(() => vi.fn()) } });
  return { store, manager, cover, intro, disposeCover, disposeIntro };
}

describe('场景生命周期', () => {
  it('挂载内派发同场景状态只挂载和清理一次', () => {
    const store=createGameStore({inputLockMs:0});const cleanup=vi.fn();const intro={mount:vi.fn(()=>{store.dispatch('STORY_NEXT');return cleanup;})};const noop={mount:()=>()=>{}};
    const manager=new SceneManager(store,{SCN_COVER:noop,SCN_INTRO:intro,STAGE_1:noop,STAGE_2:noop,SCN_ENDING:noop});manager.start();store.dispatch('START_GAME');manager.stop();expect(intro.mount).toHaveBeenCalledTimes(1);expect(cleanup).toHaveBeenCalledTimes(1);
  });
  it('首次挂载派发另一场景时清理旧挂载并显示最新场景', () => {
    const store=createGameStore({inputLockMs:0});const cleanup=vi.fn(),endCleanup=vi.fn();const cover={mount:vi.fn(()=>{store.dispatch('START_GAME');return cleanup;})};const intro={mount:vi.fn(()=>endCleanup)};const noop={mount:()=>()=>{}};
    const manager=new SceneManager(store,{SCN_COVER:cover,SCN_INTRO:intro,STAGE_1:noop,STAGE_2:noop,SCN_ENDING:noop});manager.start();expect(intro.mount).toHaveBeenCalledTimes(1);expect(cleanup).toHaveBeenCalledTimes(1);manager.stop();expect(endCleanup).toHaveBeenCalledTimes(1);
  });
  it('挂载期间停止也释放刚建立的场景，避免遗留订阅', () => {
    const store=createGameStore({inputLockMs:0});const cleanup=vi.fn();const noop={mount:()=>()=>{}};let manager:SceneManager;
    manager=new SceneManager(store,{SCN_COVER:{mount:()=>{manager.stop();return cleanup;}},SCN_INTRO:noop,STAGE_1:noop,STAGE_2:noop,SCN_ENDING:noop});manager.start();expect(cleanup).toHaveBeenCalledTimes(1);manager.stop();expect(cleanup).toHaveBeenCalledTimes(1);
  });
  it('启动时只挂载一次首页', () => {
    const { manager, cover, intro } = setup();
    manager.start();
    manager.start();
    expect(cover.mount).toHaveBeenCalledTimes(1);
    expect(intro.mount).not.toHaveBeenCalled();
  });
  it('进入序幕前清理首页，重复开始不会再次挂载', () => {
    const { manager, store, intro, disposeCover } = setup();
    manager.start();
    store.dispatch('START_GAME');
    store.dispatch('START_GAME');
    expect(disposeCover).toHaveBeenCalledTimes(1);
    expect(intro.mount).toHaveBeenCalledTimes(1);
  });
  it('返回首页时清理序幕，支持再次进入', () => {
    const { manager, store, cover, intro, disposeIntro } = setup();
    manager.start();
    store.dispatch('START_GAME');
    store.dispatch('RETURN_TO_COVER');
    store.dispatch('START_GAME');
    expect(disposeIntro).toHaveBeenCalledTimes(1);
    expect(cover.mount).toHaveBeenCalledTimes(2);
    expect(intro.mount).toHaveBeenCalledTimes(2);
  });
  it('停止后取消订阅并且只清理一次，可重新启动', () => {
    const { manager, store, cover, intro, disposeCover } = setup();
    manager.start();
    manager.stop();
    manager.stop();
    store.dispatch('START_GAME');
    expect(disposeCover).toHaveBeenCalledTimes(1);
    expect(intro.mount).not.toHaveBeenCalled();
    expect(cover.mount).toHaveBeenCalledTimes(1);
    manager.start();
    expect(intro.mount).toHaveBeenCalledTimes(1);
  });
});
