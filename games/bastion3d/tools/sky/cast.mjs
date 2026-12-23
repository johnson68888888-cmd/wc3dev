// The 31 models of the sky forge: where each delivery lies, its budget, its size in the world and its texture edge.
// `m`: metres per unit of the delivered mesh. `lod`: triangles of the shadow caster. `turn`: the art faces +Z, not +X.
export const CAST = {
  B01B: { tris: 80000, lod: 14000, m: 17, tile: 2048, rough: 2.6, relief: 0.67 },
  B02: { tris: 58000, lod: 12000, m: 17, tile: 2048 },
  B03: { tris: 90000, lod: 16000, m: 26, tile: 2048 },
  B04C: { tris: 72000, lod: 12000, m: 17, tile: 2048 },
  B05: { tris: 52000, lod: 10000, m: 14, tile: 2048 },
  P01: { tris: 48000, lod: 9000, m: 10, tile: 1024 },
  P02: { tris: 56000, lod: 9000, m: 11, tile: 1024 },
  P03: { tris: 59000, lod: 9000, m: 11, tile: 1024 },
  P04: { tris: 40000, lod: 8000, m: 9, tile: 1024 },
  P05: { tris: 19000, lod: 4500, m: 7, tile: 1024 },
  P06: { tris: 46000, lod: 8000, m: 10, tile: 1024 },
  T01: { tris: 24000, lod: 5000, m: 5.2, tile: 1024 },
  T02: { tris: 38000, lod: 7000, m: 6.2, tile: 1024 },
  T03: { tris: 34000, lod: 6000, m: 7.4, tile: 1024 },
  T04: { tris: 19000, lod: 4500, m: 6, tile: 1024 },
  T05: { tris: 26000, lod: 5000, m: 6.2, tile: 1024 },
  T06: { tris: 34000, lod: 6000, m: 7, tile: 1024 },
  T07: { tris: 28000, lod: 5000, m: 5.2, tile: 1024 },
  T08: { tris: 33000, lod: 6500, m: 6.4, tile: 1024 },
  T09: { tris: 26000, lod: 5500, m: 7.2, tile: 1024, turn: true },
  T10: { tris: 55000, lod: 10000, m: 11, tile: 2048 },
  U01: { tris: 32000, lod: 6000, m: 3.4, tile: 1024 },
  U02: { tris: 29000, lod: 6000, m: 5.5, tile: 1024 },
  U03: { tris: 30000, lod: 6000, m: 5.5, tile: 1024 },
  U04: { tris: 24000, lod: 5000, m: 3, tile: 1024 },
  U05: { tris: 40000, lod: 7000, m: 7.5, tile: 1024 },
  U06: { tris: 46000, lod: 8000, m: 4.4, tile: 1024 },
  U07: { tris: 62000, lod: 9000, m: 7.6, tile: 2048 },
  U08: { tris: 62000, lod: 10000, m: 10.5, tile: 2048, turn: true },
  J2: { tris: 110000, lod: 14000, m: 13.4, tile: 2048 },
  J3: { tris: 130000, lod: 16000, m: 15.2, tile: 2048 },
};
const FIRST = '苍穹机械神庭-首批/建模定稿/portable';
const BOSS = 'Tripo-天罚熔君/机械龙终阶/苍翼龙皇/portable';
/** The high mesh of `id` inside the delivery folder. The titan's was mended: its delivered hind legs came apart. */
export const highMesh = (id) =>
  `${id.startsWith('J') ? BOSS : FIRST}/${id}/${id === 'U07' ? 'repaired' : 'source'}.glb`;
