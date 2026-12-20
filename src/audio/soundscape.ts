import type { SceneId } from '../core/game-state';

export type AudioCue = 'paper' | 'advance' | 'choice' | 'wrong' | 'clue' | 'align' | 'solved' | 'ending'
  | 'eaves' | 'pagoda' | 'letter' | 'melody';

// 松江雨夜。The four notes collected in the prologue also open the score.
const pitches = { eaves: 196, pagoda: 220, letter: 261.63 };
const motif = [pitches.eaves, pitches.pagoda, pitches.letter, pitches.pagoda];
const rhythm = [.56, .44, .88, 2.12];
type Note = readonly [hz: number, secondsToNext: number, velocity: number];
const night: Note[] = [
  ...motif.map((hz, i): Note => [hz, rhythm[i]!, i === 0 ? .95 : .76]),
  [110, 1.05, .86], [164.81, .4, .55], [196, 1.55, .64], [146.83, 3, .86],
  [130.81, .12, .82], [196, 1.88, .58], [293.66, 1, .68], [329.63, 2.5, .52],
  [261.63, .47, .52], [220, 1.53, .7], [164.81, 2, .75], [110, 4, .9],
];
const shrine: Note[] = [
  [146.83, .15, .82], [220, 2.85, .6], [293.66, .72, .62], [261.63, 4.28, .54],
  [98, 2, 1], [196, .5, .78], [220, 1.5, .66], [146.83, 4.5, .86],
];
const stillness: Note[] = [[110, 2, .8], [164.81, 3, .5], [220, 5, .6], [196, 2, .55], [110, 6, .75]];

/** Two independent, softly band-limited rain channels with near drops at the eaves. */
function rainBuffer(ctx: BaseAudioContext): AudioBuffer {
  const rate = 22050;
  const rain = ctx.createBuffer(2, 11 * rate, rate);
  for (let channel = 0; channel < 2; ++channel) {
    const data = rain.getChannelData(channel);
    let quick = 0;
    let slow = 0;
    for (let i = 0; i < data.length; ++i) {
      const noise = Math.random() * 2 - 1;
      quick += .49 * (noise - quick);
      slow += .045 * (noise - slow);
      data[i] = quick - slow;
    }
    for (let start = 0; start < data.length; start += Math.ceil(Math.random() * 620) + 35) {
      const level = .05 + .51 * Math.random() ** 3;
      const step = (650 + Math.random() * 2800) * 2 * Math.PI / rate;
      for (let i = 0; i < 420; ++i) {
        const index = (start + i) % data.length;
        const drop = .5 * Math.sin(step * i) + Math.random() - .5;
        data[index] = data[index]! + drop * level * Math.exp(-i / 76);
      }
    }
  }
  return rain;
}

/** A single damped stereo room response shared by the strings and bronze resonances. */
function room(ctx: BaseAudioContext): ConvolverNode {
  const ir = ctx.createBuffer(2, Math.ceil(1.4 * ctx.sampleRate), ctx.sampleRate);
  const level = Math.sqrt(30 / ir.length);
  for (let channel = 0; channel < 2; ++channel) {
    const data = ir.getChannelData(channel);
    for (let i = Math.ceil(.018 * ctx.sampleRate); i < data.length; ++i) {
      data[i] = level * (Math.random() * 2 - 1) * Math.exp(-5 * i / data.length);
    }
  }
  const reverb = ctx.createConvolver();
  reverb.normalize = false;
  reverb.buffer = ir;
  return reverb;
}

/** Generated music and foley only. Timing uses the audio clock, also when the tab is suspended. */
export class Soundscape {
  private readonly master: GainNode;
  private readonly music: GainNode;
  private readonly strings: GainNode;
  private readonly rain: GainNode;
  private readonly noise: AudioBuffer;
  private readonly active = new Set<AudioScheduledSourceNode>();
  private readonly last = new Map<AudioCue, number>();
  private score = night;
  private musicLevel = 1;
  private index = 0;
  private nextNote: number;

  constructor(private readonly ctx: BaseAudioContext) {
    this.master = ctx.createGain();
    this.master.gain.value = .45;
    this.master.connect(ctx.destination);
    this.strings = ctx.createGain();
    this.strings.connect(this.master);
    const wet = ctx.createGain();
    wet.gain.value = .22;
    this.strings.connect(room(ctx)).connect(wet).connect(this.master);
    this.music = ctx.createGain();
    this.music.connect(this.strings);
    this.rain = ctx.createGain();
    this.rain.gain.value = 0;
    this.rain.connect(this.master);
    this.noise = rainBuffer(ctx);
    const bed = ctx.createBufferSource();
    bed.buffer = this.noise;
    bed.loop = true;
    bed.connect(this.rain);
    this.track(bed);
    bed.start();
    this.nextNote = ctx.currentTime + .18;
  }

  mix(scene: SceneId, reading: boolean): void {
    const now = this.ctx.currentTime;
    const score = scene === 'STAGE_2' ? shrine : scene === 'SCN_ENDING' ? stillness : night;
    if (score !== this.score) {
      this.score = score;
      this.index = 0;
      this.nextNote = now + 1.1;
    }
    const level = reading ? .63 : score === shrine ? .52 : score === stillness ? .34 : 1;
    this.rain.gain.setTargetAtTime(.079 * level, now, .48);
    this.musicLevel = reading ? .76 : 1.2;
    this.music.gain.cancelScheduledValues(now);
    this.music.gain.setTargetAtTime(this.musicLevel, now, .3);
  }

  schedule(): void {
    const now = this.ctx.currentTime;
    // Skip missed wall-clock time after a long main-thread stall instead of playing a burst.
    this.nextNote = Math.max(this.nextNote, now);
    while (this.nextNote < now + .5) {
      const [hz, delay, velocity] = this.score[this.index]!;
      this.pluck(hz, this.nextNote, .125 * velocity, this.music);
      this.nextNote += delay;
      this.index = (this.index + 1) % this.score.length;
    }
  }

  private track(source: AudioScheduledSourceNode, ...nodes: AudioNode[]): void {
    this.active.add(source);
    source.onended = () => {
      this.active.delete(source);
      source.disconnect();
      for (const node of nodes) node.disconnect();
    };
  }

  private tone(hz: number, at: number, volume: number, duration: number, attack = .006, bus = this.strings): void {
    const source = this.ctx.createOscillator();
    source.frequency.setValueAtTime(hz * 1.009, at);
    source.frequency.exponentialRampToValueAtTime(hz, at + .07);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + attack);
    gain.gain.exponentialRampToValueAtTime(.00001, at + duration);
    source.connect(gain).connect(bus);
    this.track(source, gain);
    source.start(at);
    source.stop(at + duration);
  }

  private pluck(hz: number, at: number, level: number, bus = this.strings): void {
    // The attack is rich in upper partials. They fade sooner than the lightly bent fundamental.
    this.tone(hz, at, level, 3.9, .009, bus);
    this.tone(hz * 2.002, at, level * .46, 2.1, .005, bus);
    this.tone(hz * 3.009, at, level * .28, 1.2, .003, bus);
    this.tone(hz * 5.03, at, level * .105, .43, .002, bus);
  }

  private brush(at: number, duration: number, level: number, from: number, to: number): void {
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + duration);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + duration * .25);
    gain.gain.exponentialRampToValueAtTime(.0001, at + duration);
    source.connect(filter).connect(gain).connect(this.master);
    this.track(source, filter, gain);
    source.start(at, Math.random() * (this.noise.duration - duration));
    source.stop(at + duration);
  }

  // Leave space for the player's notes, including over the next scheduled background attack.
  private duck(until: number): void {
    const now = this.ctx.currentTime;
    this.nextNote = Math.max(this.nextNote, until);
    this.music.gain.cancelScheduledValues(now);
    this.music.gain.setTargetAtTime(.08, now, .04);
    this.music.gain.setTargetAtTime(this.musicLevel, until - .35, .16);
  }

  play(cue: AudioCue): void {
    const t = this.ctx.currentTime;
    const cooldown = cue === 'melody' ? 2.25 : cue === 'ending' ? 4 : .07;
    if (t - (this.last.get(cue) ?? -Infinity) < cooldown) return;
    this.last.set(cue, t);
    switch (cue) {
      case 'advance':
        this.brush(t, .24, .24, 750, 3200);
        this.brush(t + .08, .26, .19, 2000, 640);
        break;
      case 'paper':
        this.brush(t, .14, .31, 1800, 820);
        this.tone(270, t + .012, .09, .15);
        break;
      case 'choice':
        this.tone(196, t, .12, .24);
        this.tone(476, t + .005, .05, .16);
        this.brush(t + .03, .23, .15, 980, 2300);
        break;
      case 'wrong':
        this.tone(146.83, t, .125, .54);
        this.tone(110, t + .12, .14, .83);
        break;
      case 'align':
        this.duck(t + 2.8);
        this.tone(220, t, .17, 3.2);
        this.tone(446, t, .047, 1.57);
        this.tone(661, t + .012, .045, 2.8);
        this.tone(880, t + .14, .035, 2.1, .2);
        break;
      case 'clue':
        this.brush(t, .35, .115, 860, 2400);
        this.pluck(329.63, t, .115);
        this.pluck(493.88, t + .16, .075);
        break;
      case 'solved':
        this.duck(t + 3.5);
        this.pluck(329.63, t, .123);
        this.pluck(261.63, t + .22, .135);
        this.pluck(220, t + .55, .16);
        this.tone(110, t + .51, .115, 3.5, .42);
        break;
      case 'eaves':
      case 'pagoda':
      case 'letter':
        this.duck(t + 2.5);
        this.pluck(pitches[cue], t, .162);
        break;
      case 'melody':
      case 'ending': {
        let at = t;
        motif.forEach((hz, i) => {
          this.pluck(hz, at, .15);
          at += rhythm[i]!;
        });
        if (cue === 'ending') {
          this.tone(110, t, .125, 5, .65);
          this.pluck(329.63, t + 2.56, .086);
          this.pluck(440, t + 3.16, .065);
          this.pluck(110, t + 3.26, .16);
          this.rain.gain.setTargetAtTime(.005, t, 2);
        }
        this.duck(t + (cue === 'ending' ? 8 : 4));
        break;
      }
    }
  }

  dispose(): void {
    this.master.disconnect();
    for (const source of this.active) {
      source.onended = null;
      source.stop();
      source.disconnect();
    }
    this.active.clear();
  }
}
