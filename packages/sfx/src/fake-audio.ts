// Test double for AudioContext: records every node, connection, start / stop and parameter automation.

/** Records automation calls; exponential ramps to 0 or below throw, as in browsers. */
class FakeParam {
  value = 0;
  readonly calls: [string, number, number][] = [];
  setValueAtTime(v: number, t: number): void {
    this.calls.push(['set', v, t]);
  }
  linearRampToValueAtTime(v: number, t: number): void {
    this.calls.push(['lin', v, t]);
  }
  exponentialRampToValueAtTime(v: number, t: number): void {
    if (!(v > 0)) throw new RangeError(`exponential ramp to ${v}`);
    this.calls.push(['exp', v, t]);
  }
  cancelScheduledValues(t: number): void {
    this.calls.push(['cancel', 0, t]);
  }
}
export class FakeNode {
  readonly out: unknown[] = [];
  readonly gain = new FakeParam();
  readonly frequency = new FakeParam();
  readonly Q = new FakeParam();
  readonly detune = new FakeParam();
  readonly delayTime = new FakeParam();
  readonly pan = new FakeParam();
  type = '';
  buffer: unknown = null;
  loop = false;
  curve: Float32Array | null = null;
  started = Number.NaN;
  stopped = Number.NaN;
  /** Buffer offset passed to start(), seconds (NaN when none). */
  offset = Number.NaN;
  ended = false;
  onended: (() => void) | null = null;
  readonly kind: string;
  constructor(kind: string) {
    this.kind = kind;
  }
  connect<T>(n: T): T {
    this.out.push(n);
    return n;
  }
  start(t = 0, offset?: number): void {
    this.started = t;
    if (offset !== undefined) this.offset = offset;
  }
  /** Simulates the browser finishing playback: fires onended once. */
  end(): void {
    if (this.ended) return;
    this.ended = true;
    this.onended?.();
  }
  stop(t = 0): void {
    this.stopped = t;
  }
}
export class FakeContext {
  static last: FakeContext;
  readonly nodes: FakeNode[] = [];
  readonly sampleRate = 8000;
  readonly destination = new FakeNode('destination');
  currentTime = 1;
  constructor() {
    FakeContext.last = this;
  }
  private make(kind: string): FakeNode {
    const n = new FakeNode(kind);
    this.nodes.push(n);
    return n;
  }
  createGain = () => this.make('gain');
  createOscillator = () => this.make('osc');
  createBiquadFilter = () => this.make('filter');
  createBufferSource = () => this.make('source');
  createWaveShaper = () => this.make('shaper');
  createDynamicsCompressor = () => this.make('compressor');
  createConvolver = () => this.make('convolver');
  createDelay = () => this.make('delay');
  createStereoPanner = () => this.make('panner');
  createBuffer = (_ch: number, len: number) => ({ getChannelData: () => new Float32Array(len) });
  state = 'suspended';
  resume = async () => {
    this.state = 'running';
  };
  suspend = async () => {
    this.state = 'suspended';
  };
}
