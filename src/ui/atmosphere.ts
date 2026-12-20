// Small independent layers keep text and illustrations still while petals drift.
export function atmosphere(petals = true, rain = true): string {
  const layers = Array.from({ length: petals ? 16 : 0 }, (_, i) => {
    const size = 5 + (i * 7 % 11);
    return `<i style="left:${(i * 31 + 36) % 105}%;width:${size}px;animation-duration:${10 + i % 7}s;animation-delay:-${(i * 2.81).toFixed(2)}s"></i>`;
  }).join('');
  return `<div class="atmosphere${rain ? ' with-rain' : ''}" aria-hidden="true">${layers}</div>`;
}
