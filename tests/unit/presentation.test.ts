import {describe, expect, it, vi} from 'vitest';
import {AudioDirector} from '../../src/audio/audio-director';
import {presentationCue} from '../../src/ui/presentation';
import {createInitialState} from '../../src/core/game-state';
import {createMirrorState, reduceMirror} from '../../src/puzzles/mirror-puzzle';
import {applyPuzzleAction} from '../../src/puzzles/collation-engine';
import {collationConfig} from '../../src/data/collation';
import {solveCurrent} from '../fixtures/collation';

describe('Presentation stays independent of game rules', () => {
  it('defaults silent and never creates an audio device just by loading or playing a cue', () => {
    const factory = vi.fn(() => { throw new Error('not available'); }); const audio = new AudioDirector(factory);
    audio.play('solved'); expect(audio.enabled).toBe(false); expect(audio.status).toBe('off'); expect(factory).not.toHaveBeenCalled(); audio.dispose();
  });
  it('unsupported audio fails softly and stays silent', async () => {
    const audio = new AudioDirector(() => { throw new Error('unsupported'); });
    await expect(audio.enable()).resolves.toBeUndefined(); expect(audio.status).toBe('unavailable'); expect(audio.enabled).toBe(false);
    audio.play('paper'); await audio.visibility(true); audio.dispose();
  });
  it('dispose during asynchronous resume closes once and prevents a late music timer', async () => {
    let resume!: () => void; const close = vi.fn(async () => {});
    const gain = {gain:{value:0},connect:vi.fn()};
    const context = {createGain:()=>gain,destination:{},resume:()=>new Promise<void>(resolve=>{resume=resolve;}),close} as unknown as AudioContext;
    const audio = new AudioDirector(()=>context); const pending = audio.enable(); audio.dispose(); resume(); await pending;
    expect(close).toHaveBeenCalledOnce(); expect(audio.status).toBe('off'); expect(audio.enabled).toBe(false);
    await audio.enable(); expect(close).toHaveBeenCalledOnce();
  });
  it('a solved puzzle emits one success cue without changing or re-awarding state', () => {
    const before=createInitialState(); const after={...before,collation:solveCurrent(before.collation)};
    const snapshot=JSON.stringify(after); expect(presentationCue(before,after)).toBe('solved'); expect(presentationCue(after,after)).toBeNull(); expect(JSON.stringify(after)).toBe(snapshot);
  });
  it('only an actual keyword selection change emits paper; hints and navigation do not', () => {
    const before=createInitialState();
    const hint={...before,collation:applyPuzzleAction(collationConfig,before.collation,{type:'HINT'})}; expect(presentationCue(before,hint)).toBeNull();
    const selected={...before,collation:applyPuzzleAction(collationConfig,before.collation,{type:'TOGGLE_KEYWORD',keywordId:'KW_01_A1'})};expect(presentationCue(before,selected)).toBe('paper');
    expect(presentationCue(before,{...before,sceneId:'SCN_INTRO',currentNodeId:'NODE_001',status:'playing'})).toBeNull();
  });
  it('alignment and a new hotspot emit separate cues, replay and reset emit none', () => {
    const initial=createInitialState(); const snapping={...initial,mirror:reduceMirror(createMirrorState(),{type:'SLIDER',value:50})};
    const scanning={...initial,mirror:reduceMirror(snapping.mirror,{type:'TICK',elapsedMs:300})};expect(presentationCue(snapping,scanning)).toBe('align');
    const lit={...initial,mirror:reduceMirror(scanning.mirror,{type:'LENS',x:30,y:73})};
    const found={...initial,mirror:reduceMirror(lit.mirror,{type:'HIT',id:'HS_CALENDAR',x:30,y:73})};
    expect(presentationCue(lit,found)).toBe('clue');expect(presentationCue(found,found)).toBeNull();expect(presentationCue(found,initial)).toBeNull();
  });
});
