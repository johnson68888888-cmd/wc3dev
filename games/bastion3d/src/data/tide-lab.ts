// The landmarks of the sunken court on the lab's beach. `s`: metres per unit of the model; `w` x `d`: solid ground, m;
// `top`: height its name hangs at.
export const HALLS = [
  { id: 'B5', name: '远古海神石碑', landmark: true, x: -27, z: -44, s: 9, w: 3.2, d: 3.2, top: 9 },
  { id: 'B2', name: '潮汐神殿', landmark: true, x: -17, z: -48, s: 12, w: 11.6, d: 7.4, top: 8.6 },
  { id: 'B1', name: '沉没王庭', landmark: true, x: 1, z: -48.5, s: 18, w: 17, d: 15, top: 13.6 },
  { id: 'B3', name: '海神圣泉', landmark: true, x: 18, z: -47, s: 11, w: 10.6, d: 10, top: 7.8 },
  { id: 'B4', name: '深渊宝库', landmark: true, x: 31, z: -47, s: 10, w: 9.6, d: 8.4, top: 8.2 },
] as const;
export type HallId = (typeof HALLS)[number]['id'];
export const ARMS = [
  { id: 'E7', name: '绯潮神罚' },
  { id: 'W1', name: '沉舰破城锤' },
  { id: 'W3', name: '月螺法杖' },
  { id: 'W4', name: '破浪长矛' },
] as const;
