// Stream a bounded set of decoded ambience loops through gain ramps on the ambient bus.
interface Loop {
  gain?: GainNode;
  level: number;
}
const FADE = 1.25;
export class Layers {
  private readonly paths = new Map<string, Loop>();
  private context?: AudioContext;
  private out?: AudioNode;
  private read?: (key: string) => AudioBuffer | null;

  /** Also called when a late atlas finishes decoding. Existing loops keep their phase. */
  attach(context: AudioContext, out: AudioNode, read: (key: string) => AudioBuffer | null): void {
    this.context = context;
    this.out = out;
    this.read = read;
    for (const [key, loop] of this.paths) if (!loop.gain && loop.level) this.update(key, loop);
  }

  set(key: string, target: number): void {
    const level = Math.min(1, Math.max(0, target));
    let loop = this.paths.get(key);
    if (!loop) {
      if (level <= 0) return;
      loop = { level: 0 };
      this.paths.set(key, loop);
    }
    if (loop.level === level) return;
    loop.level = level;
    this.update(key, loop);
  }

  private update(key: string, loop: Loop): void {
    const c = this.context;
    if (!c || !this.out) return;
    if (!loop.gain) {
      const audio = this.read?.(key);
      if (!audio) return;
      loop.gain = c.createGain();
      loop.gain.gain.value = 0;
      const source = c.createBufferSource();
      source.buffer = audio;
      source.loop = true;
      source.connect(loop.gain).connect(this.out);
      source.start();
    }
    const g = loop.gain.gain;
    const now = c.currentTime;
    const level = g.value;
    g.cancelScheduledValues(now);
    g.setValueAtTime(level, now);
    g.linearRampToValueAtTime(loop.level, now + FADE);
  }
}
