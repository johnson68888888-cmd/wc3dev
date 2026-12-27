// Bake just the first formation, not a stream or a combat trace. The extension owns every subsequent position.
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import { pathToFileURL } from 'node:url';

const base = 'shots/duel/';
const dst = 'native/bastion/out/data/';
const types = ['guardsman', 'hammer-guard', 'ranger', 'sniper'];

function troops(units, sol) {
  return types.map((key, i) => {
    const a = sol[i].def;
    if (a.key !== key) throw Error(`New infantry order ${key}`);
    const d = units[[1, 1, 0, 2][i]];
    return {
      ...d,
      key: i === 1 ? 'hammer-guard' : d.key,
      name: a.name,
      role: key,
      hp: a.hp,
      armor: a.armor,
      damage: a.dmg,
      range: a.range,
      rate: a.rate,
      crit: a.crit ?? 0,
      speed: a.spd,
      scale: [a.sc, a.sc],
      sight: a.sight,
      mul: a.critMul ?? d.mul,
      taunt: a.taunt ?? 0,
      gear: i === 1 ? ['hammer'] : [],
    };
  });
}
export async function assembly(rules) {
  const game = await import(pathToFileURL(`${base}fight.mjs`));
  const init = JSON.parse(read(`${base}data/scenario.json`));
  if (game.reset(read(`${base}battle.bin`)) !== init.hash) throw Error('Rebuild siege inputs');
  const { Z, SOL } = game;
  const data = new Float32Array(14000 * 8);
  if (Z.n !== 10000 || SOL.length !== 4000) throw Error('Expected 10000 + 4000');
  for (let j = 0; j < Z.n; j++) {
    const k = Z.type[j] ? 11 + Z.type[j] : 10 + Number(Z.vr[j] > 0.5);
    data.set([k, Z.x[j], Z.z[j], Z.hp[j], Z.sc[j], Z.yaw[j], Z.vr[j], 0], 8 * j);
  }
  for (let j = 0; j < SOL.length; j++) {
    const u = SOL[j];
    if (u.def.key !== types[j % 4]) throw Error('Uneven infantry');
    data.set([[1, 24, 0, 2][j % 4], u.x, u.z, u.hp, u.def.sc, u.yaw, u.vr, u.cd], 8 * (j + Z.n));
  }
  if (!data.every(Number.isFinite)) throw Error('Formation has gaps');
  write(`${dst}formation.bin`, Buffer.from(data.buffer));
  const troopsAtStart = troops(rules.units, SOL);
  rules.units.push(troopsAtStart[1]);
  rules.war.guards = troopsAtStart;
  rules.war.drill = game.kindred().map((m, i) => {
    const row = init.casts[i];
    if (m.form !== row.id || rules.war.forms[i].id !== row.id) throw Error('Order mismatch');
    return {
      x: row.x,
      z: row.z,
      hp: m.full,
      yaw: row.yaw,
      target: SOL.findIndex((u) => u.id === Math.abs(row.target)) + 1,
    };
  });
}
