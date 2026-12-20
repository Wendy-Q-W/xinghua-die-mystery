import type { SceneId } from '../core/game-state';
import { Soundscape, type AudioCue } from './soundscape';

export type { AudioCue } from './soundscape';
export type AudioStatus = 'off' | 'starting' | 'playing' | 'paused' | 'unavailable';

/** Owns the audio device. No context or generated samples until the player opts in. */
export class AudioDirector {
  private context: AudioContext | null = null;
  private sound: Soundscape | null = null;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private listeners = new Set<() => void>();
  private generation = 0;
  private scene: SceneId = 'SCN_COVER';
  private reading = false;
  private disposed = false;
  private currentStatus: AudioStatus = 'off';
  get status(): AudioStatus { return this.currentStatus; }
  get enabled(): boolean { return this.context !== null; }
  constructor(private readonly createContext: () => AudioContext = () => new AudioContext()) {}

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }
  private update(status: AudioStatus): void {
    this.currentStatus = status;
    for (const listener of this.listeners) listener();
  }
  async enable(): Promise<void> {
    if (this.disposed || this.context) return;
    const token = ++this.generation;
    this.update('starting');
    try {
      const ctx = this.createContext();
      this.context = ctx;
      await ctx.resume();
      if (token !== this.generation || this.disposed) return;
      this.sound = new Soundscape(ctx);
      this.sound.mix(this.scene, this.reading);
      const schedule = () => {
        if (ctx.state === 'running' && ctx === this.context) this.sound?.schedule();
      };
      schedule();
      this.musicTimer = setInterval(schedule, 300);
      this.update(ctx.state === 'running' ? 'playing' : 'paused');
    } catch {
      if (token !== this.generation) return;
      this.stop();
      this.update('unavailable');
    }
  }
  play(cue: AudioCue): void {
    if (this.context?.state === 'running') this.sound?.play(cue);
  }
  setScene(scene: SceneId): void {
    if (scene === this.scene && this.reading === (scene === 'STAGE_1')) return;
    this.scene = scene;
    this.setReading(scene === 'STAGE_1');
  }
  setReading(reading: boolean): void {
    this.reading = reading;
    this.sound?.mix(this.scene, reading);
  }
  async visibility(hidden: boolean): Promise<void> {
    const ctx = this.context;
    if (!ctx) return;
    try { if (hidden) await ctx.suspend(); else await ctx.resume(); }
    catch { /* Audio permission never blocks game input. */ }
    if (ctx === this.context) this.update(ctx.state === 'running' ? 'playing' : 'paused');
  }
  toggle(): void { if (this.context) this.stop(); else void this.enable(); }
  stop(): void {
    ++this.generation;
    if (this.musicTimer !== null) clearInterval(this.musicTimer);
    this.musicTimer = null;
    this.sound?.dispose();
    this.sound = null;
    const ctx = this.context;
    this.context = null;
    if (ctx) void ctx.close().catch(() => {});
    this.update('off');
  }
  dispose(): void {
    this.disposed = true;
    this.stop();
    this.listeners.clear();
  }
}
