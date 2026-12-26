// Building feedback follows the live model's material, including plated gates and upgraded stone houses.
import { BLD, type Building } from '../buildings/buildings.ts';
import { MIX } from '../data/battle-sound.ts';
import { materialAt } from '../data/material.ts';
import { CAM } from '../render/camera.ts';
import { HUMAN } from '../sim/faction.ts';
import { notice, soundField } from './battle.ts';

export function siteSelected(b: Building): void {
  if (b.seen) notice(`select-${b.def.key}`, MIX.select);
}

export function movingGate(b: Building, open: boolean): void {
  const key = b.def.key === 'D02' ? 'flesh' : 'gate';
  soundField(b.x, b.z, `job-${key}-${open ? 'up' : 'down'}`, MIX.work);
}

type Work = 'place' | 'built' | 'hit' | 'hit2' | 'up' | 'mend' | 'fall';
export function siteSound(b: Building, action: Work): void {
  if (!b.seen) return;
  const material = materialAt(b.def.key, b.lv);
  const cue = action === 'hit' || action === 'hit2' ? MIX.wound : action === 'fall' ? MIX.heavy : MIX.work;
  soundField(b.x, b.z, `b-${material}-${action}`, cue);
  if (action === 'built' && b.def.key === 'totem') soundField(b.x, b.z, 'cast-totem', MIX.room);
  if (action === 'up' && b.def.key === 'house') soundField(b.x, b.z, 'job-raise', MIX.room);
}

function nearer(a: Building | undefined, b: Building): Building {
  if (!a) return b;
  const x = CAM.tx;
  const z = CAM.tz;
  return (a.x - x) ** 2 + (a.z - z) ** 2 < (b.x - x) ** 2 + (b.z - z) ** 2 ? a : b;
}

/** Only one producing site of each kind is heard per deposit, even with dozens in camera range. */
export function production(_x: number, _z: number, gold: number, wood: number): void {
  let port: Building | undefined;
  let mill: Building | undefined;
  for (const b of BLD) {
    if (!b.alive || !b.done || b.f !== HUMAN) continue;
    if (b.def.key === 'saw' && b.woodRate && wood) mill = nearer(mill, b);
    if (b.def.key === 'dock' && (gold || wood)) port = nearer(port, b);
  }
  if (port) soundField(port.x, port.z, 'job-dock', MIX.tick);
  if (mill) soundField(mill.x, mill.z, 'job-work', MIX.tick);
}
