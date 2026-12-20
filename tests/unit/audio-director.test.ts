import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioDirector } from '../../src/audio/audio-director';

// Keep the actual scheduler and synthesis code. Only the browser audio device is replaced.
function testDevice() {
  const nodes = new Set<object>();
  const notes: [at: number, hz: number][] = [];
  const parameter = () => ({
    value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime(_hz: number, _at: number) {},
    cancelScheduledValues() {}, setTargetAtTime() {},
  });
  const node = () => ({
    gain: parameter(),
    frequency: parameter(),
    connect: (target: object) => target,
    disconnect() { nodes.delete(this); },
    start() { nodes.add(this); },
    stop() {},
  });
  const device = {
    state: 'running', currentTime: 0, sampleRate: 44100, destination: {},
    createGain: node, createBufferSource: node, createBiquadFilter: node, createConvolver: node,
    createBuffer: (_channels: number, length: number, rate: number) => ({
      length, duration: length / rate, getChannelData: () => new Float32Array(length),
    }),
    createOscillator() {
      const osc = node();
      osc.frequency = {
        ...parameter(),
        exponentialRampToValueAtTime(hz, at) { notes.push([at, hz]); },
      };
      return osc;
    },
    suspend: async () => { device.state = 'suspended'; },
    resume: async () => { device.state = 'running'; },
    close: vi.fn(async () => { device.state = 'closed'; }),
  };
  const director = new AudioDirector(() => device as unknown as AudioContext);
  return { director, device, nodes, notes };
}

describe('Procedural score', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('plays the same four pitches in the collectible, replay and ending, without stacking replays', async () => {
    vi.useFakeTimers();
    const { director, device, notes } = testDevice();
    const fundamentals = () => notes.filter(([, hz]) => hz > 180 && hz < 270);
    director.setScene('SCN_INTRO');
    await director.enable();
    notes.length = 0;
    for (const cue of ['eaves', 'pagoda', 'letter', 'pagoda'] as const) {
      device.currentTime += .5;
      director.play(cue);
    }
    const pitches = fundamentals().map(([, hz]) => hz);
    expect(pitches).toEqual([196, 220, 261.63, 220]);
    for (const cue of ['melody', 'ending'] as const) {
      notes.length = 0;
      device.currentTime += 5;
      director.play(cue);
      director.play(cue);
      const theme = fundamentals().slice(0, 4);
      expect(theme.map(([, hz]) => hz)).toEqual(pitches);
      // Frequency settles 70 ms after each attack.
      expect(theme.map(([at]) => Math.round((at - device.currentTime - .07) * 1000))).toEqual([0, 560, 1000, 1880]);
      expect(fundamentals().filter(([, hz]) => hz === 196)).toHaveLength(1);
    }
    director.dispose();
  });

  it('skips hidden time and releases rain, pending notes, cues and timer on mute', async () => {
    vi.useFakeTimers();
    const { director, device, nodes, notes } = testDevice();
    director.setScene('STAGE_1');
    await director.enable();
    expect(nodes.size).toBeGreaterThan(1);
    await director.visibility(true);
    notes.length = 0;
    device.currentTime = 120;
    director.play('solved');
    vi.advanceTimersByTime(2000);
    expect(notes).toHaveLength(0);
    await director.visibility(false);
    vi.advanceTimersByTime(300);
    expect(notes.length).toBeGreaterThan(0);
    expect(notes.length).toBeLessThan(10);
    director.setScene('STAGE_2');
    for (const cue of ['align', 'clue', 'advance', 'choice', 'paper', 'wrong', 'solved'] as const) director.play(cue);
    director.toggle();
    expect(director.status).toBe('off');
    expect(nodes.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    director.dispose();
    expect(device.close).toHaveBeenCalledOnce();
  });
});
