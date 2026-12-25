// Types of the crowd's strikes and bursts.
export type BurstKind = 'venom' | 'fireVenom' | 'fire' | 'rubble' | 'splinters' | 'rake' | 'acid' | 'grave';
declare const bursts: {
  add(kind: BurstKind, x: number, z: number, r: number, yaw?: number): void;
  clear(): void;
  step(dt: number): void;
};
export default bursts;
