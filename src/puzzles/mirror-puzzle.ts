export const MIRROR_HOTSPOTS = [
  { id: 'HS_CALENDAR', x: 24, y: 66, w: 12, h: 14, label: '案头台历', clue: '公历年份剥落，露出天启二年壬戌腊月二十七。' },
  { id: 'HS_TABLET', x: 52, y: 44, w: 14, h: 18, label: '镜中牌位', clue: '镜中人没有影子，案上立着“杨幽妍之位”。' },
  { id: 'HS_WINDOW', x: 76, y: 30, w: 15, h: 20, label: '窗外景致', clue: '现代街景变成修竹老梅与杏花坟茆龛。' },
] as const;
export const MIRROR_REWARDS = ['EV_03_CALENDAR_ANOMALY', 'EV_04_SHRINE_MIRROR'] as const;
export interface MirrorState {
  readonly phase: 'STATE_INIT' | 'STATE_SNAPPING' | 'STATE_SCANNING' | 'STATE_SOLVED';
  readonly rightX: number; readonly rightY: number; readonly angle: number; readonly slider: number;
  readonly lensX: number; readonly lensY: number;
  readonly foundIds: readonly string[]; readonly reducedMotion: boolean; readonly eventId: null | 'NODE_204';
}
export type MirrorAction = { type: 'MOVE'; x: number; y: number } | { type: 'SLIDER'; value: number }
  | { type: 'ROTATE'; value: number } | { type: 'TICK'; elapsedMs: number }
  | { type: 'LENS'; x: number; y: number } | { type: 'HIT'; id: string; x: number; y: number }
  | { type: 'RESET' } | { type: 'REDUCE_MOTION'; value: boolean };
const freeze = (s: MirrorState): MirrorState => Object.freeze({ ...s, foundIds: Object.freeze([...s.foundIds]) });
export const createMirrorState = (reducedMotion = false): MirrorState => freeze({ phase: 'STATE_INIT', rightX: 78, rightY: 50, angle: 15, slider: 0, lensX: 50, lensY: 50, foundIds: [], reducedMotion, eventId: null });
const finite = (...values: number[]) => values.every(Number.isFinite);
const clamp = (v: number) => Math.max(0, Math.min(100, v));
export const inMirrorLight = (s: MirrorState, x: number, y: number): boolean => finite(x, y) && Math.hypot(x - s.lensX, y - s.lensY) <= 26;
export function reduceMirror(s: MirrorState, action: MirrorAction): MirrorState {
  if (action.type === 'REDUCE_MOTION') return s.reducedMotion === action.value ? s : freeze({ ...s, reducedMotion: action.value });
  if (s.phase === 'STATE_SOLVED') return s;
  if (action.type === 'RESET') return createMirrorState(s.reducedMotion);
  if (action.type === 'TICK') return s.phase === 'STATE_SNAPPING' && Number.isFinite(action.elapsedMs) && action.elapsedMs >= 300 ? freeze({ ...s, phase: 'STATE_SCANNING' }) : s;
  if (action.type === 'LENS') return s.phase === 'STATE_SCANNING' && finite(action.x, action.y) ? freeze({ ...s, lensX: clamp(action.x), lensY: clamp(action.y) }) : s;
  if (action.type === 'HIT') {
    const h = MIRROR_HOTSPOTS.find(h => h.id === action.id);
    if (s.phase !== 'STATE_SCANNING' || !h || s.foundIds.includes(h.id) || !inMirrorLight(s, action.x, action.y)
      || action.x < h.x || action.x > h.x + h.w || action.y < h.y || action.y > h.y + h.h) return s;
    const foundIds = [...s.foundIds, h.id];
    return freeze({ ...s, foundIds, phase: foundIds.length === 3 ? 'STATE_SOLVED' : s.phase, eventId: foundIds.length === 3 ? 'NODE_204' : null });
  }
  if (s.phase !== 'STATE_INIT') return s;
  if (action.type === 'ROTATE') return finite(action.value) ? freeze({ ...s, angle: Math.max(-180, Math.min(180, action.value)) }) : s;
  let x: number, y: number, slider = s.slider;
  if (action.type === 'MOVE') { if (!finite(action.x, action.y)) return s; x = clamp(action.x); y = clamp(action.y); }
  else if (action.type === 'SLIDER') { if (!finite(action.value)) return s; slider = clamp(action.value); x = 78 - slider * .72; y = 50; }
  else return s;
  const snap = Math.hypot(x - 42, y - 50) <= 4.5 || (action.type === 'SLIDER' && slider >= 48 && slider <= 52);
  return freeze({ ...s, rightX: snap ? 42 : x, rightY: snap ? 50 : y, slider: snap ? 50 : slider, angle: snap ? 0 : s.angle, phase: snap ? 'STATE_SNAPPING' : 'STATE_INIT' });
}
export function parseMirror(value: unknown): MirrorState {
  if (!value || typeof value !== 'object') throw new Error('镜面存档格式错误');
  const s = value as MirrorState;
  if (!['STATE_INIT','STATE_SNAPPING','STATE_SCANNING','STATE_SOLVED'].includes(s.phase)
    || !finite(s.rightX,s.rightY,s.angle,s.slider,s.lensX,s.lensY) || [s.rightX,s.rightY,s.slider,s.lensX,s.lensY].some(v => v < 0 || v > 100)
    || Math.abs(s.angle) > 180 || typeof s.reducedMotion !== 'boolean' || !Array.isArray(s.foundIds)
    || new Set(s.foundIds).size !== s.foundIds.length || s.foundIds.some(id => !MIRROR_HOTSPOTS.some(h => h.id === id))
    || (s.phase !== 'STATE_INIT' && (s.rightX !== 42 || s.rightY !== 50 || s.angle !== 0 || s.slider !== 50))
    || ((s.phase === 'STATE_INIT' || s.phase === 'STATE_SNAPPING') && s.foundIds.length !== 0)
    || (s.phase === 'STATE_SOLVED' ? s.foundIds.length !== 3 || s.eventId !== 'NODE_204' : s.foundIds.length >= 3 || s.eventId !== null)) throw new Error('镜面存档状态非法');
  return freeze(s);
}
