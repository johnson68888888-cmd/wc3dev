// Runs the heroes' great casts each frame (hero-stage.ts holds the pools): which rite a skill starts, what follows the
// hero while a skill lasts, and the fire rain's burning ground.
import { type RiteKind, STORM_RITE } from '../data/hero-rites.ts';
import { SKILL } from '../data/skills.ts';
import { onFxStep } from '../fx/fx.ts';
import { camShake } from '../render/camera.ts';
import { inView } from '../render/in-view.ts';
import { scene } from '../render/render.ts';
import { G } from '../sim/game-state.ts';
import type { Soldier } from '../units/units.ts';
import { stormRadius } from './blade-skills.ts';
import './guard-fx.ts';
import { AWAKE } from './awaken-state.ts';
import { heroUnit } from './hero.ts';
import { HeroStage, type Rite } from './hero-stage.ts';
import { openRites, startRite } from './rite-calls.ts';
import {
  drawAwakenForge,
  drawAwakenFrost,
  drawAwakenMoon,
  drawAwakenSun,
  followsHero,
  isAwakening,
} from './rites-awaken.ts';
import { drawDash, drawGale, drawGust, drawStormEnd } from './rites-blade.ts';
import { drawFrost, drawGrave } from './rites-frost.ts';
import { drawStomp } from './rites-iron.ts';
import { drawAbyss, drawMoonCut, drawRift, drawSunbolt } from './rites-strike.ts';
import { drawSlam, drawWall, shields, strikeShield } from './rites-wall.ts';
import { drawComet, drawDawn, drawPierce } from './rites-watcher.ts';

const stage = new HeroStage();
stage.group.add(shields.mesh);
stage.group.visible = false;
scene.add(stage.group);

const DRAW: Record<RiteKind, (s: HeroStage, c: Rite) => void> = {
  stomp: drawStomp,
  pierce: drawPierce,
  comet: drawComet,
  dawn: drawDawn,
  wall: drawSlam,
  bastion: drawSlam,
  dash: drawDash,
  gale: drawGale,
  gust: drawGust,
  stormEnd: drawStormEnd,
  frost: drawFrost,
  breath: drawFrost,
  grave: drawGrave,
  awakenSun: drawAwakenSun,
  awakenForge: drawAwakenForge,
  awakenMoon: drawAwakenMoon,
  awakenFrost: drawAwakenFrost,
  rift: drawRift,
  abyss: drawAbyss,
  moonCut: drawMoonCut,
  sunbolt: drawSunbolt,
};

const watch = (x: number, z: number): void => stage.watch((x + G.hero.x) / 2, (z + G.hero.z) / 2);
openRites({
  start(kind, x, z, r, yaw, high, power) {
    if (!inView(x, z, r + 8)) return;
    watch(x, z);
    stage.start(kind, x, z, r, yaw, high, power);
  },
  scorch: (x, z, r) => stage.field.ring(x, z, 0, r, 1, 0),
  freeze(x, z, r) {
    watch(x, z);
    stage.field.ring(x, z, 0, r, 0, 0.9);
  },
  clang: strikeShield,
  clear() {
    stage.live.length = 0;
    stage.field.clear();
    awaken(undefined);
    was.storm = was.wind = was.next = 0;
  },
});

/** The hero's running skills at the last frame. */
const was = { storm: 0, wind: 0, next: 0 };

/** Bladestorm sets the ground alight where it passes, and lets go at its end; a blow out of windwalk is a rite too. */
function blade(dt: number, x: number, z: number, yaw: number): void {
  const { bladestorm: storm, windwalk: wind } = G.hero.st;
  const r = stormRadius();
  if (storm > 0) {
    stage.watch(x, z);
    const [r0, r1] = STORM_RITE.fire;
    stage.field.ring(x, z, r * r0, r * r1, 0.86, 0, 1 - Math.exp(-dt * 9));
    stage.stand(x, z, 0);
    const u = (G.hero.stFull.bladestorm - storm) * 1.6;
    for (let i = 0; i < 14; i++) {
      const w = (u + i * 0.137) % 1;
      const a = i * 2.4 + u * 3.2;
      const p = stage.at(Math.sin(a) * r * (0.75 + 0.35 * w), Math.cos(a) * r * (0.75 + 0.35 * w));
      stage.dust(p.x, p.y + 0.4 + w * 1.5, p.z, 1 + w * 1.5, i, w, [0.24, 0.17, 0.11]);
    }
    if (G.hero.stormNext > was.next && inView(x, z, 4)) camShake(STORM_RITE.shake);
  } else if (was.storm > 0 && was.storm < 0.25) startRite('stormEnd', x, z, r, yaw);
  // it runs out by itself at 0; a blow ends it early
  if (was.wind > 0.12 && wind <= 0)
    startRite('gust', x + Math.sin(yaw) * 1.4, z + Math.cos(yaw) * 1.4, SKILL.windwalk.r, yaw);
  was.storm = storm;
  was.wind = wind;
  was.next = G.hero.stormNext;
}

/** The patches of fire rain smoulder all over and burn along their edge, so the danger reads at a glance. */
function patches(dt: number): void {
  for (const { x, z, r, left } of G.hero.zones) {
    const gain = (1 - Math.exp(-dt * 4)) * Math.min(1, left);
    stage.field.ring(x, z, 0, r, 0.52, 0, gain);
    stage.field.ring(x, z, r - 0.7, r - 0.1, 0.82, 0, gain);
  }
}

/** The awakening goes with the hero until its blow; the worn light and the darkened day follow its clock. */
function awaken(s: Soldier | undefined): void {
  const c = stage.live.find((r) => isAwakening(r.kind));
  if (!c) {
    AWAKE.t = -1;
    return;
  }
  AWAKE.t = c.t;
  AWAKE.x = c.x;
  AWAKE.z = c.z;
  AWAKE.cold = c.kind === 'awakenFrost';
  if (!s || !followsHero(c)) return;
  c.x = s.x;
  c.z = s.z;
  c.yaw = s.yaw;
}

onFxStep((dt) => {
  const s = heroUnit();
  const st = G.hero.st;
  const wall = !!s && (st.bulwark > 0 || st.unbowed > 0);
  const lasting =
    wall || st.bladestorm > 0 || was.storm > 0 || was.wind > 0 || st.windwalk > 0 || G.hero.zones.length > 0;
  if (!lasting && !stage.busy) {
    stage.group.visible = false;
    return;
  }
  stage.group.visible = true;
  stage.age(dt);
  awaken(s);
  if (s) blade(dt, s.x, s.z, s.yaw);
  patches(dt);
  if (s && wall) drawWall(stage, s, dt);
  for (const c of stage.live) {
    stage.stand(c.x, c.z, c.yaw);
    DRAW[c.kind](stage, c);
  }
  stage.finish();
  shields.end();
});
