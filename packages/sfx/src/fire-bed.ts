// Fire crackle bed: a looping buffer of sparse filtered noise pops, its gain following the fire level (0..1).
import { FIRE_BED } from './sfx-data.ts';

/** Random pops (noise bursts with a fast exponential decay) over silence, one loop long. */
function popBuffer(c: AudioContext): AudioBuffer {
  const rate = c.sampleRate;
  const buf = c.createBuffer(1, Math.round(rate * FIRE_BED.loop), rate);
  const d = buf.getChannelData(0);
  const n = Math.round(FIRE_BED.pops * FIRE_BED.loop);
  const len = Math.round(rate * FIRE_BED.dec * 5);
  for (let k = 0; k < n; k++) {
    const at = Math.floor(Math.random() * d.length);
    const amp = 0.3 + Math.random() * 0.7;
    for (let i = 0; i < len && at + i < d.length; i++)
      d[at + i] += (Math.random() * 2 - 1) * amp * Math.exp(-i / (rate * FIRE_BED.dec));
  }
  return buf;
}

interface Running {
  src: AudioBufferSourceNode;
  gain: GainNode;
}

export class FireBed {
  private run: Running | null = null;
  private level = 0;
  private buf: AudioBuffer | null = null;
  private c: AudioContext | null = null;
  private dest: AudioNode | null = null;

  /** Binds the bed to the audio context (created at the first sound-on); applies the level set so far. */
  attach(c: AudioContext, dest: AudioNode): void {
    this.c = c;
    this.dest = dest;
    const level = this.level;
    this.level = 0;
    this.set(level);
  }

  /** Glides the bed to `level` (0..1), starting it when it first rises above 0 and stopping it once it reaches 0;
   *  changes smaller than FIRE_BED.step are skipped (called per frame); kept until attached. */
  set(level: number): void {
    const to = level <= 0 ? 0 : Math.min(1, level);
    if (to === this.level || (to !== 0 && Math.abs(to - this.level) < FIRE_BED.step)) return;
    this.level = to;
    const c = this.c;
    if (!c) return;
    const t = c.currentTime;
    if (to === 0) {
      if (!this.run) return;
      const { src, gain } = this.run;
      this.run = null;
      this.ramp(gain, 0, t);
      src.stop(t + FIRE_BED.fade + 0.1);
      return;
    }
    this.run ??= this.start(c);
    this.ramp(this.run.gain, to * FIRE_BED.gain, t);
  }

  private ramp(g: GainNode, to: number, t: number): void {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(g.gain.value, t);
    g.gain.linearRampToValueAtTime(to, t + FIRE_BED.fade);
  }

  private start(c: AudioContext): Running {
    const src = c.createBufferSource();
    this.buf ??= popBuffer(c);
    src.buffer = this.buf;
    src.loop = true;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = FIRE_BED.freq;
    filter.Q.value = FIRE_BED.q;
    const gain = c.createGain();
    gain.gain.value = 0;
    src
      .connect(filter)
      .connect(gain)
      .connect(this.dest as AudioNode);
    src.start();
    return { src, gain };
  }
}
