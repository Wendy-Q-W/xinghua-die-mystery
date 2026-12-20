export type IconName = 'mirror' | 'evidence' | 'sound-on' | 'sound-off' | 'blossom' | 'expand' | 'contract' | 'return' | 'journal' | 'arrow' | 'close' | 'play';
export function iconMarkup(name: IconName): string {
  const sprite = document.getElementById('embedded-game-icons') ? '' : `${import.meta.env.BASE_URL}assets/ui/icons.svg`;
  return `<svg class="ui-icon" aria-hidden="true" focusable="false"><use href="${sprite}#${name}"></use></svg>`;
}
