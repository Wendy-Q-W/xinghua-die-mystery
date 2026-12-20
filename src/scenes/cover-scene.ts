import { assetUrl } from '../core/runtime-assets';
import { hasCollationProgress } from '../puzzles/collation-engine';
import type { GameStore } from '../core/game-state';
import type { Scene } from '../core/scene-manager';
import { focusHeading, mountScreen, requireElement } from '../ui/screen';
import { iconMarkup } from '../ui/icons';
import { atmosphere } from '../ui/atmosphere';

export function createCoverScene(root: HTMLElement, store: GameStore, saveMessage: () => string = () => ''): Scene {
  return {
    mount() {
      const state = store.getState();
      const {collation, story, mirror} = state;
      const progress = hasCollationProgress(collation) || story.visited.length > 1;
      const solved = Object.values(collation.puzzles).filter(p => p.status === 'solved').length;
      const chapter = story.nodeId === 'END' ? '全篇已读' : solved === 3 ? '执笔改判' : mirror.phase === 'STATE_SOLVED' ? '第三卷'
        : solved === 2 ? '合镜追忆' : solved === 1 ? '第二卷' : story.inPrelude ? '雨中拾音' : story.nodeId === 'PUZZLE_1' ? '第一卷' : '雨夜残页';
      const screen = mountScreen(root, `
        <main class="game-screen cover-screen" data-scene="SCN_COVER">
          <img class="cover-landscape" src="${assetUrl('assets/backgrounds/songjiang-night.webp')}" alt="" fetchpriority="high" />
          ${atmosphere()}
          <header class="screen-header">
            <button class="button fullscreen" type="button" aria-label="全屏" hidden></button>
          </header>
          <section class="cover-copy" aria-labelledby="game-title">
            <h1 id="game-title" tabindex="-1">
              <span class="wordmark"><img src="${assetUrl('assets/ui/title.webp')}" alt="杏花牒" fetchpriority="high"/><span aria-hidden="true" class="red-seal">松江</span></span>
              <span class="game-subtitle"><i></i>残页疑云<i></i></span>
            </h1>
            <p class="cover-verse">一纸残篇藏旧事，半面铜镜照前身。</p>
            <div class="entry-actions">
              <button class="button button-primary enter-button" id="${progress ? 'resume-collation' : 'enter-game'}" type="button"><i></i>${progress ? '继续游戏' : '进入游戏'}<i></i></button>
              ${progress ? `<button class="bookmark" id="enter-game" type="button" aria-label="进入游戏" title="进入游戏">${iconMarkup('journal')} ${chapter}<span>证据 ${collation.evidenceIds.length} / 4</span> ${iconMarkup('arrow')}</button>` : ''}
              ${state.sceneId === 'SCN_COVER' && state.canUndoRestart ? '<button class="bookmark" id="undo-restart" type="button">撤销重开，回到结局</button>' : ''}
              <div class="secondary-actions">
                <button class="guide-button" type="button">${iconMarkup('journal')}游玩指南</button>
                ${progress ? '<button type="button" id="restart-game">重新开始游戏</button>' : ''}
              </div>
              <p class="cover-save-note" id="cover-save-note"></p>
            </div>
          </section>
          <footer class="cover-footer">${iconMarkup('blossom')}取材自陈继儒《杨幽妍别传》</footer>
          <dialog class="paper-dialog" id="play-guide" aria-labelledby="guide-title">
            <figure><img class="archive-image" src="${assetUrl('assets/backgrounds/bg-01-contemporary-archive.webp')}" width="1376" height="768" alt="古籍馆的残稿与半面铜镜" /></figure>
            <h2 id="guide-title">雨夜入卷</h2>
            <p>你是研究生沈澈。今夜，你要找出一份残稿里被人改动的字，查明执笔人究竟是谁。</p>
            <dl>
              <dt>对白</dt><dd>点击画面或按空格、回车翻页。打开「回顾」可重读已见对白。</dd>
              <dt>拾音</dt><dd>照诗意点景，奏出四音，解锁终章的一封信。静音也能完成。</dd>
              <dt>校勘</dt><dd>对照三版文字，选两处异文。引用线索，再落笔选出结论。遇阻时可逐次查看提示。</dd>
              <dt>合镜</dt><dd>合上铜镜，移动镜光寻找三个异常。也可用方向键调整滑块。</dd>
            </dl>
            <small>进度保存在当前浏览器。人物、对白和幻境均为游戏改编。</small>
            <button class="button button-primary" type="button" data-close>我知道了</button>
          </dialog>
          <dialog class="paper-dialog" id="confirm-reset" aria-labelledby="reset-title">
            <h2 id="reset-title">重新启卷？</h2><p>这会清除本局的校勘、拾音和剧情进度。</p>
            <div><button type="button" class="button button-quiet" data-close autofocus>保留进度</button>
            <button class="button button-primary" id="confirm-restart" type="button">清除并重新开始</button></div>
          </dialog>
        </main>`);
      const options = {signal:screen.signal};
      const button = (selector:string) => requireElement<HTMLButtonElement>(root, selector);
      const guide = requireElement<HTMLDialogElement>(root, '#play-guide');
      const reset = requireElement<HTMLDialogElement>(root, '#confirm-reset');
      const title = requireElement<HTMLImageElement>(root, '.wordmark img');
      const useText = () => { title.replaceWith('杏花牒'); };
      title.addEventListener('error',useText,options);
      if (title.complete && !title.naturalWidth) useText();
      root.querySelector('.cover-landscape')?.addEventListener('error',event => (event.target as Element).remove(),options);
      button('.guide-button').addEventListener('click', () => guide.showModal(), options);
      root.querySelectorAll('[data-close]').forEach(el=>el.addEventListener('click',()=>el.closest('dialog')?.close(),options));
      root.querySelector('#undo-restart')?.addEventListener('click',()=>store.dispatch('UNDO_RESTART'),options);
      const primary = button('.enter-button');
      primary.addEventListener('click', () => store.dispatch(primary.id === 'enter-game' ? 'START_GAME' : 'RESUME_COLLATION'), options);
      if (progress) {
        button('#enter-game').addEventListener('click', () => store.dispatch('START_GAME'), options);
        button('#restart-game').addEventListener('click', () => reset.showModal(), options);
        button('#confirm-restart').addEventListener('click', () => {
          reset.close();
          store.dispatch('RESTART');
          button('#enter-game').remove();
          button('#restart-game').remove();
          primary.id = 'enter-game';
          primary.innerHTML = '<i></i>进入游戏<i></i>';
          primary.focus();
        }, options);
      }
      const fullscreen = button('.fullscreen');
      if(document.fullscreenEnabled) {
        const update = () => {
          fullscreen.hidden = false;
          const active = !!document.fullscreenElement;
          fullscreen.innerHTML = iconMarkup(active ? 'contract' : 'expand');
          fullscreen.title = active ? '退出全屏' : '全屏';
          fullscreen.setAttribute('aria-label',fullscreen.title);
        };
        update();
        document.addEventListener('fullscreenchange',update,options);
        fullscreen.addEventListener('click',async () => {
          try {
            if (document.fullscreenElement) await document.exitFullscreen();
            else await document.documentElement.requestFullscreen();
          } catch { fullscreen.hidden = true; }
        }, options);
      }
      const note = saveMessage();
      requireElement(root,'#cover-save-note').textContent = /损坏|异常|冲突|未允许/.test(note) ? note : '';
      focusHeading(root);
      return screen.dispose;
    },
  };
}
