// Rebuild the same actor families on an existing pack as in art.mjs. A changed tool also invalidates its carrier.
// Always start with the original animation tracks when a fitting rule changes, never the last fitted pose.
import { readFileSync as read, readdirSync, statSync, writeFileSync as write } from 'node:fs';
import { destination, geom } from '../../../experiments/godot-siege/baker.mjs';
import { horde } from './barracks.mjs';
import { basic } from './basic.mjs';
import { binding } from './bind.mjs';
import { hammer, lord } from './colossi.mjs';
import { visitors } from './guards.mjs';
import { masters } from './pigment.mjs';
import { SERVANTS, servant } from './retinue.mjs';
import { artillery, barrelFile, dressed } from './wardrobe.mjs';

const dst = 'native/bastion/out/data/';
const root = 'native/bastion/';
const time = (file) => statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? 0;
const inputs = (...files) => Math.max(...files.map((name) => time(root + 'tools/' + name + '.mjs')));
const skins = (...groups) =>
  Math.max(0, ...groups.flatMap((group) => readdirSync('art/' + group).map((id) => time(binding(group + '/' + id)))));
const recipe = (name) => time(root + 'data/bake/' + name + '.json');
const rows = (name) =>
  read(root + 'data/core/' + name + '.jsonl', 'utf8')
    .trim()
    .split('\n')
    .map(JSON.parse);

export function seams() {
  return Math.max(inputs('sew', 'footing', 'balance', 'tailor', 'landing'), recipe('drops'));
}
function stale(...files) {
  const shared = Math.max(seams(), inputs('refit', 'mend', 'bind', 'skins', 'fall', 'rest', 'limbs'), recipe('limbs'));
  const changed = Math.max(shared, ...files);
  return (key) => {
    if (time(dst + key + '.vat') < changed || time(dst + key + '.meshbin') < changed) return true;
    // Master paint is packed independently. A new wrist pose leaves that texture's timestamp unchanged.
    const paint = time(dst + key + '.bc7');
    return !paint || (!masters.has(key) && paint < changed);
  };
}

function visitorChanges(swing, brace) {
  return stale(
    inputs(
      'guards',
      'gesture',
      'gloves',
      'fingers',
      'palm',
      'sockets',
      'stag',
      'wardrobe',
      'detail-paint',
      'tide-motion',
    ),
    recipe('maul'),
    brace,
    skins('units', 'props', 'tide'),
    ...Object.values(artillery).map((id) => time(barrelFile(id))),
    swing,
  );
}

function plan(troops, rules, roster) {
  const swing = Math.max(
    inputs('clearance', 'locks', 'ram-motion', 'legs', 'swings'),
    recipe('clearance'),
    recipe('swings'),
  );
  const brace = Math.max(inputs('brace', 'pauldrons'), recipe('brace'), recipe('pauldrons'));
  const basicAge = stale(inputs('basic', 'blade', 'bow', 'carry', 'trains', 'panels'), recipe('rigs'), swing);
  const plain = roster.basic.filter((k) => !dressed.includes(k) && k !== 'plague-king' && basicAge(k));
  const host = stale(
    inputs('barracks', 'helpers', 'lords', 'shoulders', 'king', 'kneel', 'crowd'),
    inputs('bracer', 'executioner', 'needle', 'knit', 'gloves', 'palm', 'fingers'),
    recipe('banner'),
    skins('legion'),
    time(binding('models/plague-king')),
    swing,
  );
  const kin = rules.legion.kin.filter(
    ({ id }) => id !== 'father' && host(id === 'king' ? 'plague-king' : 'horde-' + id),
  );
  const dead = stale(
    inputs('colossi', 'retinue', 'shroud', 'grasp', 'panels', 'robes'),
    recipe('grasp'),
    brace,
    skins('calamity'),
    swing,
  );
  const lords = [...troops.values()].filter((u) => u.lord && dead(u.art));
  const servants = SERVANTS.filter(dead);
  const visitorsAge = visitorChanges(swing, brace);
  const guests = roster.media.filter((u) => visitorsAge(u.key));
  const guard = stale(inputs('colossi'), skins('units'))('hammer-guard');
  return { plain, kin, lords, servants, guests, guard };
}

export async function refit() {
  const catalog = dst + 'geometry.json';
  const table = JSON.parse(read(catalog));
  const rules = Object.fromEntries(rows('rules').map((r) => [r.key.slice(5), r.value]));
  const troops = new Map(rows('units').map((u) => [u.art, u]));
  const roster = JSON.parse(read(root + 'data/bake/actors.json'));
  const { plain, kin, lords, servants, guests, guard } = plan(troops, rules, roster);
  if (!guard && !plain.length && !kin.length && !lords.length && !servants.length && !guests.length) return;
  destination(dst);
  if (kin.some((k) => k.id === 'king')) plain.push('plague-king');
  await basic(plain, troops, rules, dst);
  if (guard) await hammer(dst);
  await horde(kin, dst, false);
  for (const u of lords) await lord({ id: u.art, clips: u.lord.clips }, dst);
  for (const id of servants) await servant(id, dst);
  await visitors(troops, guests, rules.wild.stag, dst, rules);
  write(catalog, JSON.stringify({ ...table, ...geom }));
}
if (import.meta.main) await refit();
