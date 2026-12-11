// Figure builder: body, limb, clothing, armor and gear parts on top of the primitives; figureGeo merges one figure.

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type * as THREE from 'three/webgpu';
import { bakeAO } from './ao.ts';
import * as armor from './armor.ts';
import * as body from './body.ts';
import * as plate from './body-armor.ts';
import * as cl from './clothing.ts';
import * as gear from './gear.ts';
import * as legs from './legs.ts';
import * as limbs from './limbs.ts';
import { type FigureOpts, Prims } from './prims.ts';
import { blendJoints, buildFigure } from './skin.ts';

/** Humanoid builder passed to figureGeo; facing +z, feet at y = 0, about 1.78 m tall. */
export class Figure extends Prims {
  torso(o: body.TorsoOpts): void {
    body.torso(this, o);
  }
  hips(o: Parameters<typeof body.hips>[1]): void {
    body.hips(this, o);
  }
  neck(o: Parameters<typeof body.neck>[1]): void {
    body.neck(this, o);
  }
  head(o: body.HeadOpts): void {
    body.head(this, o);
  }
  hair(o: body.HairOpts): void {
    body.hair(this, o);
  }
  arm(sx: number, o: limbs.ArmOpts): void {
    limbs.arm(this, sx, o);
  }
  hand(sx: number, o: limbs.HandOpts): void {
    limbs.hand(this, sx, o);
  }
  leg(sx: number, o: legs.LegOpts): void {
    legs.leg(this, sx, o);
  }
  skirt(o: cl.SkirtOpts): void {
    cl.skirt(this, o);
  }
  belt(o: cl.BeltOpts = {}): void {
    cl.belt(this, o);
  }
  strap(o: Parameters<typeof cl.strap>[1] = {}): void {
    cl.strap(this, o);
  }
  pouch(o: Parameters<typeof cl.pouch>[1]): void {
    cl.pouch(this, o);
  }
  collar(o: Parameters<typeof cl.collar>[1]): void {
    cl.collar(this, o);
  }
  scarf(o: Parameters<typeof cl.scarf>[1]): void {
    cl.scarf(this, o);
  }
  hat(type: cl.HatType, o: cl.HatOpts): void {
    cl.hat(this, type, o);
  }
  wound(o: Parameters<typeof cl.wound>[1]): void {
    cl.wound(this, o);
  }
  cuirass(o: plate.CuirassOpts): void {
    plate.cuirass(this, o);
  }
  tassets(o: plate.TassetsOpts): void {
    plate.tassets(this, o);
  }
  coat(o: plate.CoatOpts): void {
    plate.coat(this, o);
  }
  quiver(o: Parameters<typeof gear.quiver>[1] = {}): void {
    gear.quiver(this, o);
  }
  pack(o: Parameters<typeof gear.pack>[1] = {}): void {
    gear.pack(this, o);
  }
  weapon(type: gear.WeaponType, o: gear.WeaponOpts = {}): void {
    gear.weapon(this, type, o);
  }
  cape(o: armor.CapeOpts): void {
    armor.cape(this, o);
  }
  pauldron(sx: number, o: armor.PauldronOpts): void {
    armor.pauldron(this, sx, o);
  }
  bracer(sx: number, o: armor.BracerOpts): void {
    armor.bracer(this, sx, o);
  }
  knee(sx: number, o: Parameters<typeof armor.knee>[2]): void {
    armor.knee(this, sx, o);
  }
  gorget(o: Parameters<typeof armor.gorget>[1]): void {
    armor.gorget(this, o);
  }
}

/**
 * One merged indexed geometry with position, normal, color, aPart (rig part) and aSkin (+ aPart2 when blended); a
 * vertex shader poses it per instance by part. With `opt.rig` the rest pose takes that build's proportions.
 */
export function figureGeo(build: (F: Figure) => void, opt: FigureOpts = {}): THREE.BufferGeometry {
  const F = new Figure(opt);
  build(F);
  const geo = mergeGeometries(F.parts);
  if (opt.ao) bakeAO(geo, opt.ao === true ? {} : opt.ao);
  if (!opt.blend && !opt.rig) return geo;
  blendJoints(geo, typeof opt.blend === 'object' ? opt.blend : {});
  return opt.rig ? buildFigure(geo, opt.rig) : geo;
}
