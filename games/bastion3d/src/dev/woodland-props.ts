// The solid pieces of the other Thornwood effects, all Tripo models from thornwood/props/: how each is painted. Every
// model stands on y = 0, is one unit long and grows up +Y (the bolt points along +Z). The woven net is a
// texture. Loaded only by the shared model lab.
import { fbm, sstep } from '@wc3dev/render';
import { materialColor, materialRoughness, mix, positionGeometry, smoothstep, vec3 } from 'three/tsl';
import type { HotRock, RockPiece } from '../fx/hot-rock.ts';
import { amber, type DEBRIS, sheet, spoil, spoilPools, venom } from '../legion/spoils.ts';
import { modelFiles } from '../render/gltf.ts';
import {
  type Dress,
  openPiece,
  own,
  type PieceTable,
  piecePools,
  type ThornPiece,
  thornPools,
} from '../thornwood/woodland-props.ts';
import netUrl from './thornwood/props/hunter-net.webp?url';
import { propFile } from './woodland-files.ts';

/** Roots come up with the soil still clinging to their feet. */
const root: Dress = (mat, _, src) => {
  own(mat, src);
  const p = positionGeometry;
  const soil = sstep(0.4, 0.02, p.y.add(fbm(p.mul(6)).mul(0.25)));
  mat.colorNode = mix(materialColor.rgb.mul(vec3(0.5, 0.47, 0.42)), vec3(0.05, 0.035, 0.024), soil.mul(0.85));
  mat.roughnessNode = mix(materialRoughness, 1, soil);
};

/** A flower that opens lit from its heart and browns from the petal tips as `life` runs out. */
const bloom: Dress = (mat, life, src) => {
  own(mat, src);
  const p = positionGeometry;
  const dry = smoothstep(
    0,
    0.35,
    p.xz
      .length()
      .add(fbm(p.mul(5)).mul(0.2))
      .sub(life.mul(0.75)),
  );
  mat.colorNode = mix(materialColor.rgb, vec3(0.1, 0.055, 0.025), dry);
  mat.emissiveNode = materialColor.rgb
    .mul(sstep(0.45, 0, p.xz.length()))
    .mul(life)
    .mul(dry.oneMinus())
    .mul(0.45);
};

const PIECES = {
  burst: ['oak-root-burst', 4, root],
  ridge: ['oak-root-ridge', 20, root],
  venom: ['venom-clot', 6, venom],
  seed: ['amber-seed', 2, amber],
  bloom: ['amber-bloom', 24, bloom],
} as const satisfies PieceTable<string>;
type LabPiece = keyof typeof PIECES;
export type WoodPiece = LabPiece | ThornPiece | keyof typeof DEBRIS;

const names = Object.keys(PIECES) as LabPiece[];
const [opened, thorns, bolt] = await Promise.all([
  Promise.all(names.map((k) => (k === 'venom' ? spoil : (file: string) => openPiece(file, propFile))(PIECES[k][0]))),
  thornPools(modelFiles),
  openPiece('hunter-bolt', propFile),
]);

/** The hunter's bolt, one unit long, and the woven net. */
export { bolt as boltPiece };
export const netSheet = sheet(netUrl);

export const propPools = (): Record<WoodPiece, HotRock> => ({
  ...thorns,
  ...spoilPools(),
  ...piecePools(PIECES, Object.fromEntries(names.map((k, i) => [k, opened[i]])) as Record<LabPiece, RockPiece>),
});
