// Utility scoring (design/faction-ai.md 4.2): candidates with 0..1 inputs, scored by data-table considerations and
// ranked best first; ties keep the order candidates were added in, so a decision is deterministic. No game rules.

/** How an input maps to 0..1: as is, reversed, or 1 from `at` up (0 below). */
type Curve = 'linear' | 'inverse' | 'step' | 'power' | 'sigmoid' | 'offset';

/** One consideration: which input, its curve and weight 0..1 (0: ignored, 1: the curve alone scales the score). */
export interface Consideration {
  readonly in: number;
  readonly curve: Curve;
  readonly w: number;
  readonly at?: number;
  /** Exponent, sigmoid steepness or signed shift. */
  readonly amount?: number;
}

/** A preallocated candidate list: the action and target of each row, `width` inputs per row, its score. */
export interface Candidates {
  n: number;
  readonly cap: number;
  readonly width: number;
  readonly act: Int16Array;
  readonly target: Int32Array;
  readonly input: Float32Array;
  readonly score: Float32Array;
  /** rows ranked best first (rank fills it) */
  readonly order: Int16Array;
}

export function createCandidates(cap: number, width: number): Candidates {
  return {
    n: 0,
    cap,
    width,
    act: new Int16Array(cap),
    target: new Int32Array(cap),
    input: new Float32Array(cap * width),
    score: new Float32Array(cap),
    order: new Int16Array(cap),
  };
}

/** Adds a candidate with all inputs 0 and returns its row, or -1 when the list is full. */
export function addCandidate(c: Candidates, act: number, target: number): number {
  if (c.n >= c.cap) return -1;
  const row = c.n++;
  c.act[row] = act;
  c.target[row] = target;
  c.input.fill(0, row * c.width, (row + 1) * c.width);
  return row;
}

export function setInput(c: Candidates, row: number, input: number, v: number): void {
  c.input[row * c.width + input] = Math.min(1, Math.max(0, v));
}

function curveOf(cons: Consideration, x: number): number {
  if (cons.curve === 'inverse') return 1 - x;
  if (cons.curve === 'step') return x >= (cons.at ?? 0.5) ? 1 : 0;
  if (cons.curve === 'power') return x ** (cons.amount ?? 2);
  if (cons.curve === 'sigmoid') return 1 / (1 + Math.exp(-(cons.amount ?? 10) * (x - (cons.at ?? 0.5))));
  if (cons.curve === 'offset') return Math.max(0, Math.min(1, x + (cons.amount ?? 0)));
  return x;
}

/** Effective multiplier shown in #ai, including the consideration weight. */
export function factorOf(c: Candidates, row: number, q: Consideration): number {
  return 1 - q.w + q.w * curveOf(q, c.input[row * c.width + q.in] as number);
}

/** Score of a row: base times, per consideration, 1 - w + w * curve(input). */
export function scoreRow(c: Candidates, row: number, base: number, cons: readonly Consideration[]): number {
  let s = base;
  for (let k = 0; k < cons.length; k++) {
    const q = cons[k] as Consideration;
    s *= factorOf(c, row, q);
  }
  return s;
}

/** Ranks the scored rows best first into `order` (stable insertion sort: n stays small). */
export function rank(c: Candidates): void {
  for (let i = 0; i < c.n; i++) {
    let j = i;
    const s = c.score[i] as number;
    while (j > 0 && (c.score[c.order[j - 1] as number] as number) < s) {
      c.order[j] = c.order[j - 1] as number;
      j--;
    }
    c.order[j] = i;
  }
}
