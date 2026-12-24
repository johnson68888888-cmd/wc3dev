// The five nests that break out of the ground once the seal is off: whose each is, how great it stands on a map and
// the ground it takes. Models face along +z. As low in the import graph as horde-sites.ts.
import { t } from '../i18n/t.ts';
import type { CalamityId } from './calamity.ts';

/** The five calamities by the form each is born in. Both forms of one are one calamity. */
export const KINDS = ['K24', 'N01', 'V12', 'M33', 'R01'] as const satisfies readonly CalamityId[];
export type CalamityKind = (typeof KINDS)[number];
export const kindOf = (id: CalamityId): CalamityKind => (id === 'N02' ? 'N01' : id === 'V13' ? 'V12' : id);

/** `k`: world metres to one of the model's. `front`: metres of the model ahead of its middle at which its walls or
 *  stairs end. `apron`: world metres before that which its creature needs to come out. */
export const CRADLES = {
  K24: { key: 'calamityCitadel', k: 0.42, front: 21.6, apron: 6 },
  N01: { key: 'calamityAbyss', k: 0.32, front: 22, apron: 7 },
  V12: { key: 'calamityCourt', k: 0.32, front: 28.5, apron: 7 },
  M33: { key: 'calamityWarren', k: 0.6, front: 17.6, apron: 17 },
  R01: { key: 'calamityFurnace', k: 0.42, front: 31.4, apron: 7 },
} as const satisfies Record<CalamityKind, object>;
export const NEST_KEYS = KINDS.map((k) => CRADLES[k].key);
export type NestKey = (typeof CRADLES)[CalamityKind]['key'];

const row = (name: string, w: number, depth: number, h: number, note: string) =>
  ({
    name,
    w,
    depth,
    h,
    note,
    hp: 12000,
    gold: 0,
    wood: 0,
    bt: 0,
    terr: 0,
    sight: 16,
    armorType: 'heavy',
    armor: 6,
    seed: true,
    cradle: true,
  }) as const;
/** Building rows, merged into data/buildings.ts TABLE. */
export const CALAMITY_TABLE = {
  calamityCitadel: row(t`万尸铸城`, 22, 20, 17, t`垂骨帝君的巢穴。摧毁它，正在培育的帝君就不会出世。`),
  calamityAbyss: row(t`蚀星深渊`, 14, 13, 11, t`堕落神皇的巢穴。摧毁它，正在培育的神皇就不会出世。`),
  calamityCourt: row(t`永夜王庭`, 23, 18, 19, t`白夜遗后的巢穴。摧毁它，正在培育的遗后就不会出世。`),
  calamityWarren: row(t`地渊母巢`, 17, 21, 10, t`裂冕渊母的巢穴。摧毁它，正在培育的渊母就不会出世。`),
  calamityFurnace: row(t`腐化熔炉`, 24, 26, 21, t`失控神躯的巢穴。摧毁它，正在培育的神躯就不会出世。`),
} as const;
export const nestKindOf = (key: string): CalamityKind | undefined => KINDS.find((k) => CRADLES[k].key === key);
