// Test double for AudioContext: records every node, connection, start / stop and parameter automation.

/** Records automation calls; exponential ramps to 0 or below throw, as in browsers. */
class FakeParam {
  value: number;
  readonly calls: [string, number, number][] = [];
  constructor(initial = 0) {
    this.value = initial;
  }
  setTargetAtTime(v: number, t: number, _timeConstant: number): void {
    this.calls.push(['target', v, t]);
  }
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
  readonly gain = new FakeParam(1);
  readonly frequency = new FakeParam(0);
  readonly Q = new FakeParam(1);
  readonly detune = new FakeParam(0);
  readonly delayTime = new FakeParam(0);
  readonly pan = new FakeParam(0);
  readonly playbackRate = new FakeParam(1);
  readonly threshold = new FakeParam(-24);
  readonly knee = new FakeParam(30);
  readonly ratio = new FakeParam(12);
  readonly attack = new FakeParam(0.003);
  readonly release = new FakeParam(0.25);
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
  createBuffer = (ch: number, len: number, rate = this.sampleRate) => {
    const data = Array.from({ length: ch }, () => new Float32Array(len));
    return {
      numberOfChannels: ch,
      length: len,
      sampleRate: rate,
      duration: len / rate,
      getChannelData: (i: number) => data[i] ?? data[0],
    };
  };
  decodeAudioData = async (bytes: ArrayBuffer) => {
    const len = Math.max(64, bytes.byteLength);
    const buf = this.createBuffer(2, len, this.sampleRate);
    buf.getChannelData(0).fill(0.25);
    buf.getChannelData(1).fill(-0.25);
    return buf;
  };
  state = 'suspended';
  resume = async () => {
    this.state = 'running';
  };
  suspend = async () => {
    this.state = 'suspended';
  };
}
