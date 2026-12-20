export interface IntroContent {
  readonly schemaVersion: '1.0.0';
  readonly sceneId: 'SCN_INTRO';
  readonly nodeId: 'NODE_001';
  readonly chapter: string;
  readonly location: string;
  readonly paragraphs: readonly string[];
  readonly notification: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseIntro(value: unknown): IntroContent {
  if (!isRecord(value)
    || value['schemaVersion'] !== '1.0.0'
    || value['sceneId'] !== 'SCN_INTRO'
    || value['nodeId'] !== 'NODE_001'
    || typeof value['chapter'] !== 'string' || value['chapter'].trim().length === 0
    || typeof value['location'] !== 'string' || value['location'].trim().length === 0
    || typeof value['notification'] !== 'string' || value['notification'].trim().length === 0
    || !Array.isArray(value['paragraphs']) || value['paragraphs'].length === 0
    || !value['paragraphs'].every((item: unknown) => typeof item === 'string' && item.trim().length > 0)) {
    throw new Error('序幕资源格式不符合 NODE_001 规格');
  }
  return Object.freeze({
    schemaVersion: '1.0.0', sceneId: 'SCN_INTRO', nodeId: 'NODE_001',
    chapter: value['chapter'], location: value['location'], notification: value['notification'],
    paragraphs: Object.freeze([...value['paragraphs']] as string[]),
  });
}
