// The matriarch on screen: her body, the heat in her throat, and what it gives off by itself.
import { HUNGER, matriarchClip } from '../data/calamity-matriarch.ts';
import { dice } from '../fx/dice.ts';
import { type Brood, CLOD, FUME, OFFAL } from './brood.ts';
import { CalamityBody } from './calamity-body.ts';
import { hide, hideDials } from './hide.ts';
import type { Matriarch } from './matriarch.ts';

/** Clips that bring her out of the ground or into it. */
const UNDER = ['Dive', 'Breach', 'Brood', 'Birth'];
/** From her neck to the end of her tail. */
const BACK = ['Neck', 'Chest', 'Waist', 'Rise2', 'Rise1', 'Belly', 'Tail1', 'Tail3', 'Tail5'];
export class MatriarchBody {
  private readonly dials = hideDials();
  readonly body = new CalamityBody('M33', (src) => hide(src, this.dials));

  show(m: Matriarch, dt: number, a: number, lag: number): void {
    if (!this.body.show(m, dt, a, lag)) return;
    const t = Math.max(0, m.t - lag * m.rate);
    const rage = Math.min(1, m.frenzy) * (0.9 + 0.3 * Math.sin(m.t * 9));
    const { maw, eyes } = this.dials;
    const want = m.down ? 0 : heat(m, t) + rage + (0.25 * m.hunger) / HUNGER.full;
    maw.value += (want - maw.value) * Math.min(1, dt * 10);
    eyes.value += ((m.down ? Math.max(0, 1 - t * 0.6) : 1 + rage + want * 0.4) - eyes.value) * Math.min(1, dt * 8);
    if (!UNDER.includes(m.clip) && !m.down) this.body.mark(m, [-5, -2, 1], 2.4);
  }
  /** Slaver, steam in a rage, earth that runs off her as she comes up. */
  breathe(brood: Brood, m: Matriarch, now: number): void {
    if (m.buried) return;
    if (!m.down && m.clip !== 'Brood') this.slaver(brood, now, m.frenzy > 0 ? 9 : 4);
    const shed = (m.clip === 'Breach' && m.t < 2.2) || (m.clip === 'Birth' && m.t < 2.6);
    if (m.frenzy > 0 || shed) this.steam(brood, now, shed);
  }
  private slaver(brood: Brood, now: number, wet: number): void {
    const { body } = this;
    const { x, y, z } = body.bone('Mouth');
    for (let i = 0; i < wet; i++) {
      const u = (now * 0.8 + i / wet) % 1;
      const [ox, oz] = [dice(i, 1) - 0.5, dice(i, 2) - 0.5];
      const drop = y - 1.2 - 8 * u * u;
      if (drop > 0.05) brood.bile.gob(x + ox * 1.6, drop, z + oz * 1.6, 0, -16 * u, 0, 0.13, 0.9 - u * 0.4);
    }
  }
  private steam(brood: Brood, now: number, shed: boolean): void {
    const { body } = this;
    for (const [k, name] of BACK.entries()) {
      const at = body.bone(name);
      const u = (now * (shed ? 1.6 : 0.9) + dice(k, 3)) % 1;
      const y0 = at.y + (shed ? 0.4 - 4 * u * u : 1.2 + 2.6 * u);
      if (y0 < 0) continue;
      const side = (dice(k, 5) - 0.5) * 2.4;
      brood.air.dust(
        at.x + side,
        y0,
        at.z - side,
        0.9 + u * 1.7,
        k * 31,
        0.18 + u * 0.75,
        shed ? CLOD : k % 2 ? OFFAL : FUME,
      );
    }
  }
}
/** How hot her throat is: it gathers before a blow and is spent after. */
function heat(m: Matriarch, t: number): number {
  const { hits } = matriarchClip(m.clip);
  if (!hits) return 0.12;
  const [first, last] = [hits[0], hits[hits.length - 1]];
  if (t < first) return 0.12 + 1.1 * (t / first) ** 2;
  return t < last ? 1.2 : 0.12 + 1.1 * Math.exp(-(t - last) * 3);
}
