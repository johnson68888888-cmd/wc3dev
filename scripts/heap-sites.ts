// Heap sampling profile → self bytes per allocation site; shared by `npm run alloc` and `npm run alloc:sim`.

/** The parts of a CDP sampling heap profile node read here. */
export interface ProfileNode {
  callFrame: { functionName: string; lineNumber: number };
  selfSize: number;
  children: ProfileNode[];
}

/** Self bytes per "function:line <- caller", and their sum; frames of the function named `skip` (and below) left out. */
export function heapSites(head: ProfileNode, skip = ''): { self: Map<string, number>; total: number } {
  const self = new Map<string, number>();
  let total = 0;
  const walk = (n: ProfileNode, caller: string): void => {
    if (skip && n.callFrame.functionName === skip) return;
    const k = `${n.callFrame.functionName || '(anon)'}:${n.callFrame.lineNumber + 1}`;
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
