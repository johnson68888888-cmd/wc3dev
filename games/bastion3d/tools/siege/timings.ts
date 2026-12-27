// Times in ms. Keep cycles and frames separate. Averages use elapsed time, not an average of frame rates.
type Spread = { mean: number; p50: number; p95: number; p99: number; max: number };

export function durations(samples: number[]): Spread {
  if (!samples.length) throw Error('Empty timing window');
  const sorted = [...samples].sort((a, b) => a - b);
  const at = (p: number) => sorted[Math.ceil(p * sorted.length) - 1];
  return {
    mean: sorted.reduce((a, b) => a + b, 0) / sorted.length,
    p50: at(0.5),
    p95: at(0.95),
    p99: at(0.99),
    max: at(1),
  };
}

export function describe(samples: number[]): string {
  return `${Object.entries(durations(samples))
    .map(([k, v]) => `${k} ${v.toFixed(2)}`)
    .join(' ')} ms`;
}
