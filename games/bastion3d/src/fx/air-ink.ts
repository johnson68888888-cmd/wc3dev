// Everything airborne in a great cast, fire and smoke, dust, vapour, souls and drops, as one shader family: every stage
// that throws cards shares one pipeline.
import { spellFamily } from '@wc3dev/render';
import { attribute } from 'three/tsl';
import type * as T from 'three/webgpu';
import { furnaceLayers } from '../caldera/caldera-ink.ts';
import { scarLayers } from '../scar/ink.ts';
import { CardPool } from './cards.ts';

type F = T.Node<'float'>;
const family = (time: F) => spellFamily({ ...furnaceLayers(time), ...scarLayers(time) });
type AirLayer = keyof ReturnType<typeof family>;
/** Cards that grow up from their foot; the others are centred. */
const STANDING: readonly AirLayer[] = ['flame', 'hearth', 'plume', 'dust', 'splash'];

/** The layers on one clock: makes a capped pool of one of them, drawn at `order`. */
export function airInk(time: F): (kind: AirLayer, max: number, order: number) => CardPool {
  const layers = family(time);
  const data = attribute<'vec2'>('aSeed', 'vec2');
  const inputs = { t: data.y, seed: data.x };
  return (kind, max, order) => {
    const mat = layers[kind](inputs);
    mat.polygonOffset = false;
    return new CardPool(mat, max, order, STANDING.includes(kind));
  };
}
