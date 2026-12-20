import { assetUrl } from '../core/runtime-assets';
import type { GameStore } from '../core/game-state';
import type { Scene } from '../core/scene-manager';
import { MIRROR_HOTSPOTS, inMirrorLight } from '../puzzles/mirror-puzzle';
import type { MirrorAction } from '../puzzles/mirror-puzzle';
import { brandMarkup, mountScreen, requireElement, focusHeading } from '../ui/screen';

type Hotspot = (typeof MIRROR_HOTSPOTS)[number];

const engravings: Record<Hotspot['id'], string> = {
  HS_CALENDAR: '<path d="M8 4h18l4 24H11L8 4 2 28h9M10 10h16M15 16h7M16 21h7"/>',
  HS_TABLET: '<path d="M8 24V7h3a5 5 0 0 1 10 0h3v17M5 24h22l2 5H3zM16 9v10M13 14h6"/>',
  HS_WINDOW: '<path d="M3 4h26v24H3zM3 12h26M9 4v24M23 4v24M16 4v8M13 24c1-4 6-4 8-9M17 20l-2-4M17 20l4 2"/>',
};
const center = (h: Hotspot) => ({ x: h.x + h.w / 2, y: h.y + h.h / 2 });

function sceneMarkup(): string {
  const hotspots = MIRROR_HOTSPOTS.map(h => `<button class="mirror-hotspot" id="${h.id}" type="button"
    style="left:${center(h).x}%;top:${center(h).y}%;width:${h.w}%;height:${h.h}%" aria-label="检查${h.label}" hidden><span>检查</span></button>`).join('');
  const prompts = MIRROR_HOTSPOTS.map(h => `<button type="button" id="guide-${h.id}" aria-label="提示${h.label}方位" aria-pressed="false">
    <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true">${engravings[h.id]}</svg>
    ${h.id === 'HS_WINDOW' ? '窗景' : h.label.slice(-2)}</button>`).join('');
  return `<main class="game-screen mirror-screen" data-scene="STAGE_2">
    <header class="screen-header">${brandMarkup}<button type="button" class="button button-quiet" id="back-collation">返回校勘</button></header>
    <section class="mirror-shell" aria-labelledby="mirror-title">
      <div class="mirror-heading">
        <h1 tabindex="-1" id="mirror-title">合镜追忆</h1>
        <div class="mirror-steps" aria-label="调查进度"><span>合镜</span><span>照影</span><span>追忆</span></div>
      </div>
      <div class="mirror-world" id="mirror-world">
        <div class="present-world">
          <img class="world-layer" src="${assetUrl('assets/backgrounds/mirror-library.webp')}" data-fallback="library-placeholder.svg"
            alt="雨夜古籍馆，案上立着台历，窗外是当代街景" draggable="false"/>
          <span class="world-inscription calendar-inscription">2026</span>
        </div>
        <div class="past-world" id="past-world" hidden>
          <img class="world-layer" src="${assetUrl('assets/backgrounds/mirror-shrine.webp')}" data-fallback="shrine-placeholder.svg"
            alt="烛光下的晚明茆龛，柜中立着牌位，窗外有老梅与修竹" draggable="false"/>
          <span class="world-inscription calendar-inscription">壬戌</span>
          <span class="world-inscription tablet-inscription">杨幽妍之位</span>
        </div>
        <div class="mirror-place"><span>今</span>松江 · 古籍馆</div>
        <div class="mirror-light-rim" aria-hidden="true"></div>
        <div class="mirror-guide" aria-hidden="true" hidden></div>
        <div class="mirror-fit" aria-hidden="true"></div>
        <div class="mirror-arrow" aria-hidden="true"></div>
        <div class="half-mirror fixed-half" aria-hidden="true"></div>
        <button id="mirror-handle" type="button" class="half-mirror moving-half" aria-label="可拖动的半面古镜"
          aria-describedby="mirror-feedback" title="拖动或使用方向键移动"></button>
        ${hotspots}
      </div>
      <div class="mirror-journal">
        <p id="mirror-feedback" role="status"></p>
        <blockquote class="mirror-inscription">执念未消，<br/>今夕即壬戌。<cite>眉公朱批</cite></blockquote>
        <div class="mirror-prompts" hidden>
          <div class="mirror-trail"><span id="mirror-hint" role="status"></span><span id="mirror-count"></span></div>
          <div class="mirror-symbols">${prompts}</div>
        </div>
        <section id="mirror-story" hidden aria-labelledby="mirror-story-title">
          <h2 id="mirror-story-title" tabindex="-1">镜照真形</h2>
          <p>历法异象与镜照记录已收入证据袋。带着它们，去辨认末页的执笔人。</p>
          <button class="button button-primary" id="mirror-continue" type="button">继续执笔校勘</button>
        </section>
        <ul id="mirror-clues" aria-live="polite"></ul>
      </div>
      <div class="mirror-tools">
        <div class="mirror-controls">
          <label>合镜位置<input id="alignment" type="range" min="0" max="100" step="1" value="0" title="移至中点可合镜"/></label>
          <label>镜面旋转<input id="rotation" type="range" min="-180" max="180" value="15"/></label>
          <label>镜光横向<input id="lens-x" type="range" min="0" max="100" value="50"/></label>
          <label>镜光纵向<input id="lens-y" type="range" min="0" max="100" value="50"/></label>
        </div>
        <div class="mirror-utilities">
          <label class="motion-choice"><input type="checkbox" id="reduce-motion"/>降低动画效果</label>
          <button class="button button-quiet" id="mirror-reset" type="button">重新尝试</button>
        </div>
      </div>
    </section>
  </main>`;
}

export function createMirrorScene(root: HTMLElement, store: GameStore): Scene {
  return { mount() {
    const screen = mountScreen(root, sceneMarkup());
    const { signal } = screen;
    const get = <T extends HTMLElement = HTMLElement>(selector: string) => requireElement<T>(root, selector);
    const world = get('#mirror-world');
    const spriteUrl = new URL(assetUrl('assets/props/bronze-mirror.webp'), window.location.href);
    get('.mirror-shell').style.setProperty('--mirror-sprite', `url(${JSON.stringify(spriteUrl.href)})`);
    for (const layer of world.querySelectorAll<HTMLImageElement>('img[data-fallback]')) {
      const useFallback = () => {
        layer.parentElement?.classList.add('art-fallback');
        layer.src = assetUrl(`assets/backgrounds/${layer.dataset['fallback']}`);
      };
      if (layer.complete && layer.naturalWidth === 0) useFallback();
      else layer.addEventListener('error', useFallback, { once: true, signal });
    }

    const handle = get<HTMLButtonElement>('#mirror-handle');
    const past = get('#past-world');
    const guide = get('.mirror-guide');
    const alignment = get<HTMLInputElement>('#alignment');
    const rotation = get<HTMLInputElement>('#rotation');
    const lensX = get<HTMLInputElement>('#lens-x');
    const lensY = get<HTMLInputElement>('#lens-y');
    const motion = get<HTMLInputElement>('#reduce-motion');
    const send = (action: MirrorAction) => store.dispatch({ type: 'MIRROR', action });
    let timer: ReturnType<typeof setTimeout> | null = null;
    let marked: Hotspot | null = null;
    let phase = '';
    let foundCount = -1;

    const targets = MIRROR_HOTSPOTS.map(h => ({
      h,
      point: center(h),
      button: get<HTMLButtonElement>(`#${h.id}`),
      prompt: get<HTMLButtonElement>(`#guide-${h.id}`),
    }));

    const renderGuide = () => {
      guide.hidden = !marked;
      get('#mirror-hint').textContent = !marked ? '点选图标可查看方位'
        : marked.id === 'HS_CALENDAR' ? '左下方 · 案头台历'
        : marked.id === 'HS_TABLET' ? '中央偏右 · 柜中牌位' : '右上方 · 窗外景致';
      if (marked) {
        guide.style.left = `${center(marked).x}%`;
        guide.style.top = `${center(marked).y}%`;
      }
      for (const { h, prompt } of targets) prompt.setAttribute('aria-pressed', String(h === marked));
    };

    function render() {
      const state = store.getState();
      if (state.sceneId !== 'STAGE_2') return;
      const s = state.mirror;
      const init = s.phase === 'STATE_INIT';
      const scan = s.phase === 'STATE_SCANNING';
      const solved = s.phase === 'STATE_SOLVED';
      const count = s.foundIds.length;
      world.classList.toggle('low-motion', s.reducedMotion);
      motion.checked = s.reducedMotion;
      if (phase !== s.phase) {
        phase = s.phase;
        world.dataset['phase'] = phase;
        past.hidden = !(scan || solved);
        handle.disabled = !init && !scan;
        handle.setAttribute('aria-label', scan ? '用方向键移动镜光' : '可拖动的半面古镜');
        get('.mirror-place').innerHTML = solved ? '<span>昔</span>天启二年 · 茆龛' : '<span>今</span>松江 · 古籍馆';
        root.querySelectorAll('.mirror-steps span').forEach((item, i) => {
          if (i === (solved ? 2 : scan ? 1 : 0)) item.setAttribute('aria-current', 'step');
          else item.removeAttribute('aria-current');
        });
        get('.mirror-inscription').hidden = scan || solved;
        get('.mirror-prompts').hidden = !scan;
        get('.mirror-tools').hidden = solved;
        for (const input of [alignment, rotation, lensX, lensY]) {
          input.disabled = input === alignment || input === rotation ? !init : !scan;
          if (input.parentElement) input.parentElement.hidden = input === alignment || input === rotation ? scan : !scan;
        }
        get('#mirror-story').hidden = !solved;
        get('#mirror-feedback').hidden = solved;
        get('#mirror-feedback').textContent = scan ? '轻点或拖动场景移镜，点「检查」记录异象。'
          : init ? '拖动右半镜，让断口相合。也可将位置滑块移到中央。' : '镜光渐明，两界相映……';
        if (solved) get('#mirror-story-title').focus({ preventScroll: true });
        if (phase === 'STATE_SNAPPING') {
          timer = setTimeout(() => { timer = null; send({ type: 'TICK', elapsedMs: 300 }); }, 300);
        } else if (timer !== null) {
          clearTimeout(timer);
          timer = null;
        }
        marked = null;
        renderGuide();
      }

      // The light and both worlds share the same normalized 5:3 coordinate space.
      world.style.setProperty('--light-x', `${s.lensX}%`);
      world.style.setProperty('--light-y', `${s.lensY}%`);
      world.classList.toggle('at-start', init && s.rightX === 78 && s.rightY === 50);
      handle.style.left = `${scan ? s.lensX : s.rightX}%`;
      handle.style.top = `${scan ? s.lensY : s.rightY}%`;
      handle.style.setProperty('--angle', `${s.angle}deg`);
      // Direct manipulation and the optional rail show the same horizontal position.
      alignment.value = String(Math.round((78 - s.rightX) / .72));
      rotation.value = String(s.angle);
      lensX.value = String(s.lensX);
      lensY.value = String(s.lensY);
      for (const { h, button, prompt, point } of targets) {
        const illuminated = scan && inMirrorLight(s, point.x, point.y);
        button.hidden = !solved && !illuminated;
        if (illuminated && marked === h) {
          marked = null;
          renderGuide();
        }
        if (foundCount !== count) {
          const found = s.foundIds.includes(h.id);
          button.disabled = found;
          button.classList.toggle('found', found);
          requireElement(button, 'span').textContent = found ? '已记' : '检查';
          prompt.disabled = found;
          prompt.setAttribute('aria-label', found ? `已记录${h.label}` : `提示${h.label}方位`);
        }
      }
      if (foundCount !== count) {
        const clues = get('#mirror-clues');
        get('#mirror-count').textContent = `已记 ${count} / 3`;
        if (count === 0) clues.replaceChildren();
        // Keep existing entries stable, so only new discoveries animate and are read aloud.
        for (const id of s.foundIds.slice(Math.max(0, foundCount))) {
          const h = MIRROR_HOTSPOTS.find(item => item.id === id);
          if (!h) continue;
          const li = document.createElement('li');
          li.textContent = h.clue;
          clues.prepend(li);
        }
        foundCount = count;
      }
    }

    // A touch can synthesize a click on a newly revealed mark under the finger.
    // Only collect a mark that was already lit when the gesture began.
    let pressedMark: HTMLButtonElement | null = null;
    for (const { h, button, prompt, point } of targets) {
      button.addEventListener('click', event => {
        if (event.detail !== 0 && pressedMark !== button) return;
        pressedMark = null;
        send({ type: 'HIT', id: h.id, ...point });
      }, { signal });
      prompt.addEventListener('click', () => {
        marked = marked === h ? null : h;
        renderGuide();
      }, { signal });
    }
    const point = (event: MouseEvent) => {
      const box = world.getBoundingClientRect();
      return { x: (event.clientX - box.left) / box.width * 100, y: (event.clientY - box.top) / box.height * 100 };
    };
    let dragging: { id: number; dx: number; dy: number; scan: boolean } | null = null;
    world.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0 || dragging) return;
      const s = store.getState().mirror;
      const scan = s.phase === 'STATE_SCANNING';
      if (!scan && (s.phase !== 'STATE_INIT' || event.target !== handle)) return;
      pressedMark = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('.mirror-hotspot') : null;
      if (pressedMark) return;
      const p = point(event);
      dragging = { id: event.pointerId, dx: scan ? 0 : s.rightX - p.x, dy: scan ? 0 : s.rightY - p.y, scan };
      world.setPointerCapture(event.pointerId);
      if (scan) send({ type: 'LENS', ...p });
    }, { signal });
    world.addEventListener('pointermove', event => {
      if (!dragging || dragging.id !== event.pointerId) return;
      const p = point(event);
      if (dragging.scan) send({ type: 'LENS', ...p });
      else {
        // Keep enough of the right half within reach after dragging outside the picture.
        const x = Math.max(0, Math.min(87, p.x + dragging.dx));
        const y = Math.max(10, Math.min(90, p.y + dragging.dy));
        send({ type: 'MOVE', x, y });
      }
    }, { signal });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      world.addEventListener(name, event => {
        if (event.pointerId === dragging?.id) dragging = null;
      }, { signal });
    }
    handle.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (phase === 'STATE_INIT') alignment.focus();
        else (targets.find(({ button }) => !button.hidden && !button.disabled)?.button ?? lensX).focus();
        return;
      }
      const step = event.shiftKey ? 5 : 2;
      const dx = event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0;
      const dy = event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0;
      if (!dx && !dy) return;
      event.preventDefault();
      const s = store.getState().mirror;
      if (s.phase === 'STATE_SCANNING') send({ type: 'LENS', x: s.lensX + dx, y: s.lensY + dy });
      else send({ type: 'MOVE', x: Math.max(0, Math.min(87, s.rightX + dx)), y: Math.max(10, Math.min(90, s.rightY + dy)) });
    }, { signal });
    alignment.addEventListener('input', () => send({ type: 'SLIDER', value: Number(alignment.value) }), { signal });
    rotation.addEventListener('input', () => send({ type: 'ROTATE', value: Number(rotation.value) }), { signal });
    for (const input of [lensX, lensY]) input.addEventListener('input', () => send({ type: 'LENS', x: Number(lensX.value), y: Number(lensY.value) }), { signal });
    motion.addEventListener('change', () => send({ type: 'REDUCE_MOTION', value: motion.checked }), { signal });
    get('#mirror-reset').addEventListener('click', () => send({ type: 'RESET' }), { signal });
    for (const id of ['#back-collation', '#mirror-continue']) get(id).addEventListener('click', () => store.dispatch('RETURN_COLLATION'), { signal });
    const unsubscribe = store.subscribe(render);
    render();
    focusHeading(root);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) send({ type: 'REDUCE_MOTION', value: true });
    return () => {
      if (timer !== null) clearTimeout(timer);
      unsubscribe();
      screen.dispose();
    };
  } };
}
