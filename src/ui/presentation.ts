import type { GameState, GameStore } from '../core/game-state';
import { AudioDirector } from '../audio/audio-director';
import type { AudioCue } from '../audio/audio-director';
import { iconMarkup } from './icons';

export function presentationCue(previous: GameState, next: GameState): AudioCue | null {
  const solved = next.mirror.phase === 'STATE_SOLVED' && previous.mirror.phase !== 'STATE_SOLVED'
    || Object.entries(next.collation.puzzles).some(([id, p]) => p.status === 'solved' && previous.collation.puzzles[id]?.status !== 'solved');
  if (solved) return 'solved';
  if (next.mirror.phase === 'STATE_SCANNING' && previous.mirror.phase === 'STATE_SNAPPING') return 'align';
  if (next.mirror.foundIds.length > previous.mirror.foundIds.length || next.collation.evidenceIds.some(id => !previous.collation.evidenceIds.includes(id))) return 'clue';
  if (next.collation !== previous.collation && next.collation.activePuzzleId === previous.collation.activePuzzleId) {
    const id = next.collation.activePuzzleId;
    if ((next.collation.puzzles[id]?.wrongAttempts ?? 0) > (previous.collation.puzzles[id]?.wrongAttempts ?? 0)) return 'wrong';
    const before = previous.collation.puzzles[id]?.selectedKeywordIds ?? [];
    const after = next.collation.puzzles[id]?.selectedKeywordIds ?? [];
    if (before.length !== after.length || before.some((word, i) => word !== after[i])) return 'paper';
  }
  if (next.story.nodeId !== previous.story.nodeId && next.sceneId !== 'SCN_COVER') {
    if (next.story.nodeId === 'NODE_304_TRUE') return 'ending';
    if (['ACT_001','PUZZLE_3B'].includes(previous.story.nodeId)) return 'choice';
    return 'advance';
  }
  return null;
}
export function createSoundButton(audio: AudioDirector): { element: HTMLButtonElement; dispose: () => void } {
  const element = document.createElement('button'); element.type = 'button'; element.className = 'button sound-toggle';
  element.title = '程序合成配乐与音效；关闭后立即静音';
  const render = () => {
    const label = audio.status === 'unavailable' ? '声音：不可用' : audio.status === 'starting' ? '声音：准备中' : audio.status === 'paused' ? '声音：暂停' : audio.enabled ? '声音：开启' : '声音：关闭';
    element.setAttribute('aria-label',label);
    element.innerHTML = iconMarkup(audio.enabled ? 'sound-on' : 'sound-off') + `<span>${label}</span>`;
    element.setAttribute('aria-pressed', String(audio.enabled)); element.dataset['audioState'] = audio.status;
  };
  element.addEventListener('click', () => audio.toggle());
  const off = audio.subscribe(render); render();
  return { element, dispose: off };
}
export function mountPresentation(store: GameStore): { audio: AudioDirector; attach: () => void; dispose: () => void } {
  const audio = new AudioDirector(); const control = createSoundButton(audio);
  const dock = document.createElement('div'); dock.id = 'presentation-dock'; dock.className = 'presentation-dock'; dock.setAttribute('role', 'group'); dock.setAttribute('aria-label', '声音与证据'); dock.append(control.element);
  let previous = store.getState();
  const apply = (state: GameState) => {
    const header = document.querySelector('#app .game-screen > header');
    if (header && dock.parentElement !== header) header.append(dock);
    audio.setScene(state.sceneId);
    document.body.classList.toggle('reduce-effects', state.mirror.reducedMotion);
    const cue = presentationCue(previous, state); if (cue) audio.play(cue);
    previous = state;
  };
  let unsubscribe: (() => void) | undefined;
  const attach = () => { unsubscribe ??= store.subscribe(apply); apply(store.getState()); };
  const visibility = () => { void audio.visibility(document.hidden); }; document.addEventListener('visibilitychange', visibility);
  return { audio, attach, dispose: () => { unsubscribe?.(); control.dispose(); dock.remove(); document.removeEventListener('visibilitychange', visibility); audio.dispose(); document.body.classList.remove('reduce-effects'); } };
}
