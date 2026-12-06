// CDP profiles → top sites: self bytes per allocation site (heap sampling), self time per function (CPU profile).
// Shared by `npm run alloc` and `npm run alloc:sim`.

/** The parts of a CDP sampling heap profile node read here. */
export interface ProfileNode {
  callFrame: { functionName: string; lineNumber: number };
  selfSize: number;
  children: ProfileNode[];
}

/** The parts of a CDP CPU profile read here: a flat node list, and per sample its node and the time since the last. */
export interface CpuProfile {
  nodes: { id: number; callFrame: { functionName: string; lineNumber: number } }[];
  samples?: number[];
  timeDeltas?: number[];
}

const site = (f: { functionName: string; lineNumber: number }): string =>
  `${f.functionName || '(anon)'}:${f.lineNumber + 1}`;

/** Self bytes per "function:line <- caller", and their sum; frames of the function named `skip` (and below) left out. */
export function heapSites(head: ProfileNode, skip = ''): { self: Map<string, number>; total: number } {
  const self = new Map<string, number>();
  let total = 0;
  const walk = (n: ProfileNode, caller: string): void => {
    if (skip && n.callFrame.functionName === skip) return;
    const k = site(n.callFrame);
    if (n.selfSize) {
      const key = `${k} <- ${caller}`;
      self.set(key, (self.get(key) ?? 0) + n.selfSize);
      total += n.selfSize;
    }
    for (const c of n.children) walk(c, k);
  };
  walk(head, '');
  return { self, total };
}

/** Self microseconds per "function:line" (all its call sites together), and their sum. */
export function cpuSites(p: CpuProfile): { self: Map<string, number>; total: number } {
  const byId = new Map(p.nodes.map((n) => [n.id, site(n.callFrame)]));
  const self = new Map<string, number>();
  let total = 0;
  const { samples = [], timeDeltas = [] } = p;
  // a sample's time is the delta to the next sample
  for (let i = 0; i < samples.length - 1; i++) {
    const k = byId.get(samples[i]) ?? '?';
    const us = timeDeltas[i + 1];
    self.set(k, (self.get(k) ?? 0) + us);
    total += us;
  }
  return { self, total };
}
