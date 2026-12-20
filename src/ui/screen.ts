import { iconMarkup } from './icons';

export function mountScreen(root: HTMLElement, markup: string): { signal: AbortSignal; dispose: () => void } {
  const controller = new AbortController();
  // Markup is local, authored UI; story text is inserted separately with textContent.
  root.innerHTML = markup;
  window.scrollTo(0, 0);
  root.addEventListener('error', event => {
    const image = event.target;
    if (!(image instanceof HTMLImageElement) || !image.classList.contains('archive-image')) return;
    image.hidden = true;
    const figure = image.closest('figure, .intro-atmosphere');
    figure?.classList.add('asset-unavailable');
    if (figure && !figure.querySelector('.asset-fallback')) {
      const note = document.createElement('p');
      note.className = 'asset-fallback';
      note.textContent = '场景插画暂不可用，已使用纯色背景。';
      figure.append(note);
    }
  }, { capture: true, signal: controller.signal });
  return {
    signal: controller.signal,
    dispose: () => {
      controller.abort();
      root.replaceChildren();
    },
  };
}

export function requireElement<T extends Element>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`界面缺少元素：${selector}`);
  return element;
}

export function focusHeading(root: HTMLElement): void {
  requireElement<HTMLElement>(root, 'h1').focus({ preventScroll: true });
}

export const brandMarkup = `
  <div class="brand" aria-label="杏花牒">
    <span class="brand-seal" aria-hidden="true">${iconMarkup('blossom')}</span>
    <span>杏花牒<span class="brand-caption">残页疑云</span></span>
  </div>`;
