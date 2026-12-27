// Wall-clock CPU load across the entire computer, including unrelated work.
import { cpus } from 'node:os';

function current() {
  let total = 0;
  let idle = 0;
  for (const { times } of cpus()) {
    idle += times.idle;
    for (const v of Object.values(times)) total += v;
  }
  return { total, idle };
}
export function observe() {
  const samples = [];
  let last = current();
  const timer = setInterval(() => {
    const now = current();
    samples.push(Math.round(100 * (1 - (now.idle - last.idle) / Math.max(1, now.total - last.total))));
    last = now;
  }, 1000);
  timer.unref();
  return () => {
    clearInterval(timer);
    return samples;
  };
}
