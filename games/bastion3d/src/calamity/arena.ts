// The calamities' clock and records: what has happened, where, and when it was cut short. No drawing here.
export type OmenKind =
  | 'hit'
  | 'chomp'
  | 'lash'
  | 'glob'
  | 'pool'
  | 'draught'
  | 'plunge'
  | 'ridge'
  | 'breach'
  | 'fall'
  | 'jaws'
  | 'rage'
  | 'thud'
  | 'prick'
  | 'toll'
  | 'rake'
  | 'cage'
  | 'knell'
  | 'uproot'
  | 'grip'
  | 'tread'
  | 'cleft'
  | 'sliver'
  | 'rift'
  | 'quills'
  | 'leap'
  | 'crater'
  | 'sunder'
  | 'shroud'
  | 'arise'
  | 'reap'
  | 'flash'
  | 'burst'
  | 'pyre'
  | 'blades'
  | 'seven'
  | 'sever'
  | 'bloom'
  | 'claw'
  | 'clench'
  | 'shower'
  | 'coffin'
  | 'splinters'
  | 'lunge'
  | 'bolt'
  | 'mow'
  | 'moon'
  | 'starfall'
  | 'harvest'
  | 'bats'
  | 'vigil'
  | 'bud'
  | 'unfurl'
  | 'cross'
  | 'lance'
  | 'river'
  | 'alight'
  | 'strings'
  | 'crush'
  | 'waltz'
  | 'encore'
  | 'stamp'
  | 'drag'
  | 'jab'
  | 'upheave'
  | 'hammer'
  | 'spikes'
  | 'noose'
  | 'dash'
  | 'dig'
  | 'blowoff'
  | 'homing'
  | 'throb'
  | 'lane'
  | 'slug'
  | 'echo'
  | 'rearmed'
  | 'uproar';
/** One thing to be drawn from its age. `path` as the kind needs it. */
export interface Omen {
  kind: OmenKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  at: number;
  size: number;
  seed: number;
  path: readonly number[];
  /** When its maker was broken off before it was done. */
  cut?: number;
}
const LIFE = 9;
export const ARENA = {
  time: 0,
  omens: [] as Omen[],
  dealt: 0,
  felled: 0,
  healed: 0,
  serial: 1,
};
interface Later {
  at: number;
  run: () => void;
  by: object;
}
let soon: Later[] = [];
/** Runs `run` in `wait` seconds unless `by` is broken off or the round ends. */
export function after(by: object, wait: number, run: () => void): void {
  soon.push({ at: ARENA.time + wait, run, by });
}
export function callOff(by: object): void {
  soon = soon.filter((s) => s.by !== by);
}
export function runDue(): void {
  const due = soon.filter((s) => s.at <= ARENA.time);
  soon = soon.filter((s) => s.at > ARENA.time);
  for (const s of due) s.run();
}
export function clearArena(): void {
  ARENA.omens = [];
  soon = [];
  ARENA.dealt = ARENA.felled = ARENA.healed = 0;
}
export function omen(
  kind: OmenKind,
  x: number,
  y: number,
  z: number,
  yaw: number,
  size: number,
  path: readonly number[] = [],
): Omen {
  const o: Omen = { kind, x, y, z, yaw, size, path, at: ARENA.time, seed: (ARENA.serial++ * 7) % 997 };
  ARENA.omens.push(o);
  return o;
}
export function forgetOmens(): void {
  ARENA.omens = ARENA.omens.filter((o) => ARENA.time - o.at < LIFE);
}
