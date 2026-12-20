interface EmbeddedAssets {
  images: Record<string, string>;
  intro: unknown;
}

let embedded: EmbeddedAssets | undefined;

export function loadEmbeddedAssets(): EmbeddedAssets | undefined {
  const element = document.getElementById('embedded-game-assets');
  if (element && !embedded) {
    embedded = JSON.parse(element.textContent ?? '') as EmbeddedAssets;
  }
  return embedded;
}

export function assetUrl(path: string): string {
  return embedded?.images[path] ?? `${import.meta.env.BASE_URL}${path}`;
}
