// Which recordings every unit moves, strikes and falls with.
import { UNIT_SOUNDS } from '../../../games/bastion3d/src/data/unit-sound.ts';

// Fighters whose key here differs from the web's.
const ALIAS = {
  'walker-a': 'walker',
  'walker-b': 'walker',
  fatty: 'fat',
  'plague-king': 'king',
  'ranger-unit': 'ranger',
  ranger: 'hero',
  'iron-guard': 'iron',
  'frost-knight': 'lichking',
  K24: 'bone-emperor',
  N01: 'fallen-emperor',
  V12: 'pale-widow',
  M33: 'abyss-mother',
  R01: 'runaway-god',
  N02: 'eclipsed-god',
  V13: 'blood-ancestor',
  'visitor-chief0': 'C02',
  'visitor-chief1': 'C02',
  'visitor-chief2': 'C02',
  'visitor-J3': 'sky-ascended',
  'visitor-arc-S03A': 'arcane-goddess',
  'visitor-arc-S07': 'arcane-empress',
};
/** Those the web never had: what the body is made of, its blow and what the blow does. */
const OWN = {
  'sky-sentry': ['metal', 'atk-hammer', 'atk-steel'],
  'sky-marksman': ['metal', 'atk-beam', 'atk-burst'],
  'arcane-apprentice': ['robe', 'atk-arcane', 'atk-burst'],
  'arcane-sentinel': ['stone', 'atk-fist', 'atk-rock'],
  'calamity-bonebearer': ['flesh', 'atk-smash', 'atk-rock'],
  'calamity-fallen': ['flesh', 'atk-claw2', 'atk-bloodhit2'],
  'calamity-broodling': ['bug', 'atk-pincer', 'atk-bloodhit'],
  'calamity-husk': ['metal', 'atk-smash', 'atk-rock'],
};
function made([body, attack, impact]) {
  const [step, wound, die] = ['step', 'wound', 'die'].map((s) => `body-${body}-${s}`);
  return { step, wound, die, attack, impact };
}
/** The sounds of every row of units.jsonl. */
export function voices(units) {
  const models = new Map(units.filter((u) => u.model).map((u) => [u.model, u.role]));
  return units.map((u) => {
    const key = u.key.slice(5);
    if (OWN[key]) return { uid: u.key, name: key, ...made(OWN[key]) };
    const name = [ALIAS[key], u.role, models.get(key), key.replace('visitor-', '')].find((k) => k && UNIT_SOUNDS[k]);
    if (!name) throw Error(`No voice for ${key}`);
    return { uid: u.key, name, ...UNIT_SOUNDS[name] };
  });
}
