export type FocusSoundOption = {
  name: string;
  description: string;
  tone: 'blue' | 'brown' | 'white' | 'aqua' | 'mint';
  cutoff: number;
  brownNoise?: boolean;
};

export const focusSoundOptions: readonly FocusSoundOption[] = [
  { name: 'Soft blue', description: 'Balanced concentration', tone: 'blue', cutoff: 820 },
  { name: 'Deep brown', description: 'Calm, low distraction', tone: 'brown', cutoff: 360, brownNoise: true },
  { name: 'Airy white', description: 'Clean mental space', tone: 'white', cutoff: 1800 },
  { name: 'Library hush', description: 'Subtle, close atmosphere', tone: 'aqua', cutoff: 560 },
  { name: 'Distant rain', description: 'Gentle rhythmic texture', tone: 'mint', cutoff: 1100 },
];

type AudioGraph = {
  context: AudioContext;
  source: AudioBufferSourceNode;
  gain: GainNode;
};

export class FocusSoundPlayer {
  private graph: AudioGraph | null = null;

  constructor(private readonly createContext: () => AudioContext = () => new AudioContext()) {}

  play(sound: FocusSoundOption, volume: number) {
    this.stop();

    const context = this.createContext();
    const buffer = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
    const samples = buffer.getChannelData(0);
    let brownSample = 0;

    for (let index = 0; index < samples.length; index += 1) {
      const whiteSample = Math.random() * 2 - 1;
      brownSample = 0.985 * brownSample + 0.015 * whiteSample;
      samples[index] = sound.brownNoise ? brownSample * 3.2 : whiteSample * 0.34;
    }

    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = sound.cutoff;
    const gain = context.createGain();
    gain.gain.value = this.gainFor(volume);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(context.destination);
    source.start();
    this.graph = { context, source, gain };
  }

  setVolume(volume: number) {
    if (this.graph) this.graph.gain.gain.value = this.gainFor(volume);
  }

  stop() {
    const graph = this.graph;
    this.graph = null;
    if (!graph) return;

    try {
      graph.source.stop();
    } catch {
      // The source may already have stopped as the page is closing.
    }

    void graph.context.close().catch(() => undefined);
  }

  dispose() {
    this.stop();
  }

  private gainFor(volume: number) {
    return Math.min(100, Math.max(0, volume)) / 100 * 0.38;
  }
}
