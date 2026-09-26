import { describe, expect, it, vi } from 'vitest';
import { FocusSoundPlayer, focusSoundOptions } from './focus-sound';

function makeAudioContext() {
  const source = {
    buffer: null as AudioBuffer | null,
    loop: false,
    connect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
  };
  const filter = {
    type: 'lowpass' as BiquadFilterType,
    frequency: { value: 0 },
    connect: vi.fn(),
  };
  const gain = { gain: { value: 0 }, connect: vi.fn() };
  const context = {
    sampleRate: 10,
    destination: {},
    createBuffer: vi.fn(() => ({ getChannelData: () => new Float32Array(30) })),
    createBufferSource: vi.fn(() => source),
    createBiquadFilter: vi.fn(() => filter),
    createGain: vi.fn(() => gain),
    close: vi.fn().mockResolvedValue(undefined),
  } as unknown as AudioContext;

  return { context, source, filter, gain };
}

describe('FocusSoundPlayer', () => {
  it('starts a looping sound with the selected filter and volume', () => {
    const fake = makeAudioContext();
    const player = new FocusSoundPlayer(() => fake.context);

    player.play(focusSoundOptions[0], 34);

    expect(fake.source.start).toHaveBeenCalledOnce();
    expect(fake.source.loop).toBe(true);
    expect(fake.filter.frequency.value).toBe(820);
    expect(fake.gain.gain.value).toBeCloseTo(0.1292);

    player.setVolume(50);
    expect(fake.gain.gain.value).toBeCloseTo(0.19);
  });

  it('continues cleanly when switching sounds and releases audio on stop', () => {
    const first = makeAudioContext();
    const second = makeAudioContext();
    const createContext = vi.fn().mockReturnValueOnce(first.context).mockReturnValueOnce(second.context);
    const player = new FocusSoundPlayer(createContext);

    player.play(focusSoundOptions[0], 34);
    player.play(focusSoundOptions[1], 34);

    expect(first.source.stop).toHaveBeenCalledOnce();
    expect(first.context.close).toHaveBeenCalledOnce();
    expect(second.filter.frequency.value).toBe(360);

    player.stop();
    expect(second.source.stop).toHaveBeenCalledOnce();
    expect(second.context.close).toHaveBeenCalledOnce();
  });
});
