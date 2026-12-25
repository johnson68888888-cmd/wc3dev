// Everything airborne in a great cast, fire and smoke, dust, vapour, souls and drops, as one shader family: every stage
// that throws cards shares one pipeline.
import { perMaterial, spellFamily } from '@wc3dev/render';
import { attribute, uniform } from 'three/tsl';
import { furnaceLayers } from '../caldera/caldera-ink.ts';
import { scarLayers } from '../scar/ink.ts';
import { CardPool } from './cards.ts';

type Clock = { readonly value: number };
/** The clock of the stage a card belongs to. */
const time = perMaterial(uniform(0), (m) => (m.userData.clock as Clock).value);
const layers = spellFamily({ ...furnaceLayers(time), ...scarLayers(time) });
type AirLayer = keyof typeof layers;
const data = attribute<'vec2'>('aSeed', 'vec2');
const inputs = { t: data.y, seed: data.x };
/** Cards that grow up from their foot; the others are centred. */
const STANDING: readonly AirLayer[] = ['flame', 'hearth', 'plume', 'dust', 'splash'];

/** The layers on one clock: makes a capped pool of one of them, drawn at `order`. */
export function airInk(clock: Clock): (kind: AirLayer, max: number, order: number) => CardPool {
  return (kind, max, order) => {
    const mat = layers[kind](inputs);
    mat.userData.clock = clock;
    mat.polygonOffset = false;
    return new CardPool(mat, max, order, STANDING.includes(kind));
  };
}
