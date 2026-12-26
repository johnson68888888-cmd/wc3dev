// Dynamic beds for the additional forms. Dry mechanical, wing and heart sounds enter through cast-material.ts.
import { Mix } from './cast-mix.ts';

function bed(duration: number, seed: number, frequency: number, swell: boolean): Mix {
  const m = new Mix(duration, seed);
  if (swell)
    return m
      .rush(1, 85, 1350, 0.86)
      .shape((u) => 0.012 + 0.98 * u * u)
      .done(1.06, 0.53);
  if (frequency) return m.weight(0, frequency, 0.68, 0.11).rush(2, 920, 150, 0.69).settle(0.04, 0.23).done(1.15, 0.73);
  return m.rush(3, 1240, 220, 0.46).settle(0.018, 0.122).done(1.08, 0.48);
}
export const FORM_MIXES: Readonly<Record<string, () => Mix>> = {
  solarEdge: () => bed(0.5, 661, 0, true),
  brand: () => bed(1.21, 662, 167, false),
  kindling: () => bed(0.5, 663, 0, true),
  torrent: () => bed(2.13, 664, 125, false),
  spurt: () => bed(1.05, 665, 193, false),
  quiver: () => bed(0.62, 666, 0, true),
  rainsteel: () => bed(0.64, 667, 180, false),
  stormsteel: () => bed(2.43, 668, 133, false),
  mirage: () => bed(0.45, 669, 0, true),
  blinkcut: () => bed(0.47, 670, 0, false),
  seventh: () => bed(2.67, 671, 114, false),
  veil: () => bed(0.3, 672, 0, true),
  unfan: () => bed(0.45, 673, 0, true),
  liftStone: () => bed(0.45, 674, 0, true),
  signal: () => bed(0.6, 675, 0, false),
  carmine: () => bed(0.71, 676, 156, false),
  ruby: () => bed(1.32, 677, 194, false),
  redrain: () => bed(0.78, 678, 0, false),
  casket: () => bed(1.07, 679, 137, false),
  lids: () => bed(1.48, 680, 108, false),
  bats: () => bed(0.84, 681, 0, false),
  spires: () => bed(1.3, 682, 0, true),
  snap: () => bed(0.43, 683, 0, false),
  banquet: () => bed(3.1, 684, 115, false),
  wing: () => bed(0.3, 685, 0, true),
  skewer: () => bed(0.5, 686, 0, true),
  impale: () => bed(1.09, 687, 179, false),
  flock: () => bed(1.23, 688, 0, false),
  tether: () => bed(1.12, 689, 0, true),
  puppets: () => bed(1.5, 690, 136, false),
  bloodsword: () => bed(0.39, 691, 0, true),
  freeze: () => bed(0.63, 692, 0, false),
  dance: () => bed(0.828, 693, 0, false),
  decree: () => bed(0.34, 694, 0, false),
  finale: () => bed(2.08, 695, 127, false),
  prime: () => bed(0.5, 696, 0, true),
  ratchet: () => bed(0.45, 697, 0, true),
  exhaust: () => bed(0.45, 698, 0, true),
  boiler: () => bed(0.5, 699, 0, true),
  brace: () => bed(0.6, 700, 0, true),
  prise: () => bed(0.6, 701, 0, false),
  piston: () => bed(0.81, 702, 156, false),
  ripclaw: () => bed(1.05, 703, 191, false),
  twin: () => bed(2.33, 704, 106, false),
  spikes: () => bed(0.46, 705, 0, false),
  rivet: () => bed(0.64, 706, 194, false),
  cinch: () => bed(0.86, 707, 146, false),
  sprint: () => bed(0.72, 708, 146, false),
  skid: () => bed(0.78, 709, 0, false),
  shed: () => bed(1.17, 710, 152, false),
  reseat: () => bed(1.28, 711, 161, false),
  heart: () => bed(0.64, 712, 0, false),
  quakebeat: () => bed(0.72, 713, 0, false),
  discharge: () => bed(1.65, 714, 0, false),
  recoil: () => bed(2.92, 715, 112, false),
};
