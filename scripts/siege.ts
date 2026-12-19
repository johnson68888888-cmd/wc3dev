// The measured siege of bastion3d, staged through __dbg: 60 buildings, 30 soldiers, the boss and a horde around them.
// Runs inside the page (page.evaluate), so it uses nothing from this module. Shared by gpu-perf and the visual check.

export interface SiegeDbg {
  startGame(diff: number, map?: object): void;
  placeBuilding(key: string, x: number, z: number, free: boolean): void;
  uSpawn(key: string, x: number, z: number): void;
  zSpawn(kind: number, x: number, z: number, free: boolean): number;
  Z: { n: number; id: number[] };
  G: { bossId: number };
}

/** New game with zombies up to `n` alive at 30–80 m (as the budget siege); `off` leaves out buildings, soldiers or
 *  boss; `map` must be the one the page already shows (default: DEFAULT_MAP). Returns the zombies alive. */
export function siege([n, off, map]: [number, string[], object?]): number {
  const D = (window as unknown as { __dbg: SiegeDbg }).__dbg;
  D.startGame(1, map);
  const keys = ['tower', 'house', 'ballista', 'tower', 'house', 'wall', 'wall', 'wall'];
  for (let i = 0; i < 60 && !off.includes('buildings'); i++) {
    const [a, r] = [i * 2.4, 8 + (i % 6) * 3];
    D.placeBuilding(keys[i % keys.length] ?? 'wall', Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r), true);
  }
  for (let i = 0; i < 30 && !off.includes('soldiers'); i++)
    D.uSpawn(i % 2 ? 'ranger' : 'sniper', (i % 6) - 3, 2 + Math.floor(i / 6));
  if (!off.includes('boss')) D.G.bossId = D.Z.id[D.zSpawn(3, 24, 6, true)] ?? -1;
  for (let i = 0; D.Z.n < n; i++) {
    const r = 30 + ((i * 0.618) % 1) * 50;
    if (D.zSpawn(i % 7 ? 0 : 1 + (i % 2), Math.cos(i * 2.4) * r, Math.sin(i * 2.4) * r, true) < 0) break;
  }
  return D.Z.n;
}
