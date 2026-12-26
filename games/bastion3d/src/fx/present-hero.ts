// Prime hero effects on the combat event and release the airborne effects from the hero pose.
import { heroLine, heroRelease } from '../audio/weapons.ts';
import { FORGESHIELD } from '../data/artifact.ts';
import { EVENT_FX } from '../data/event-fx.ts';
import { LEGEND } from '../data/legend.ts';
import { SKILL, SKILL_KEYS } from '../data/skills.ts';
import { UDEF } from '../data/units.ts';
import { artOn, legendOn } from '../gear/legend.ts';
import { heroUnit } from '../heroes/hero.ts';
import { heroCastStart } from '../heroes/hero-view.ts';
import { shieldClang, startRite } from '../heroes/rite-calls.ts';
import { fxDawn, fxFlare, fxPierce } from '../heroes/skill-fx.ts';
import { startSunDash } from '../heroes/sun-sweep.ts';
import { msg } from '../hud/state.ts';
import { t, tr } from '../i18n/t.ts';
import { watchAt } from '../render/spectator.ts';
import { G, heroKindDef } from '../sim/game-state.ts';
import { releaseAt } from '../units/release.ts';
import { groundY } from '../world/heights.ts';
import { type OnEvent, play } from './fx-play.ts';
import { hitstopTrigger } from './hitstop.ts';
import { turned } from './present-gear.ts';
import { lichCastFx, lichChargeFx } from './present-wc3.ts';
import { startDawn } from './ritual-heroes.ts';

export const heroCast: OnEvent = (x, _y, z, lv, k) => {
  const key = SKILL_KEYS[k];
  if ('ult' in SKILL[key]) watchAt('ultimate', x, z);
  const hu = heroUnit();
  const hx = key === 'dash' && hu ? hu.px : G.hero.x;
  const hz = key === 'dash' && hu ? hu.pz : G.hero.z;
  const r = G.hero.zones.at(-1)?.r ?? SKILL.flare.r[0];
  const split = legendOn('split');
  const art = artOn();
  if (key === 'dash') startSunDash(hx, hz, x, z);
  if (key === 'dawn') startDawn(x, z);
  if (key === 'stomp') startRite('stomp', x, z, impactRadius(lv, art), hu?.yaw);
  if (key === 'bulwark') startRite('wall', x, z, SKILL.bulwark.r * 0.7);
  if (key === 'unbowed') startRite('bastion', x, z, SKILL.unbowed.r * 0.7);
  lichChargeFx(key, x, z);
  heroLine(key, hx, hz);
  heroCastStart(key, () => {
    if (key === 'frostnova' || key === 'flare') heroRelease(key, x, z);
    else heroRelease(key, hx, hz);
    if (key === 'pierce') {
      const p = releaseAt('hero', hx, groundY(hx, hz), hz, Math.atan2(x - hx, z - hz), UDEF.hero.sc);
      play(EVENT_FX.pierceCast, p.x, p.y, p.z);
      fxPierce(p.x, p.y, p.z, x, z);
      if (split) for (const s of [-1, 1]) fxPierce(p.x, p.y, p.z, ...turned(hx, hz, x, z, s * LEGEND.split.angle));
    } else if (key === 'flare') {
      play(EVENT_FX.flareCast, x, 0, z, r);
      fxFlare(x, z, r);
    } else if (key === 'dawn') {
      hitstopTrigger(0.045);
      play(EVENT_FX.dawnCast, x, 0, z, SKILL.dawn.r);
      fxDawn(x, z);
    } else ironCastFx(key, hx, hz, x, z, lv, art);
  });
};
export const shieldHit: OnEvent = (x, _y, z) => {
  shieldClang(x, z);
  play(EVENT_FX.shieldHit, x, 0, z);
};
function impactRadius(lv: number, art: boolean): number {
  return SKILL.stomp.r[lv - 1] + (art ? FORGESHIELD.stompR : 0);
}
function ironCastFx(key: string, hx: number, hz: number, x: number, z: number, lv: number, art: boolean): void {
  if (key === 'stomp') play(EVENT_FX.stompCast, x, 0, z, impactRadius(lv, art));
  else if (key === 'bulwark') play(EVENT_FX.bulwarkCast, x, 0, z);
  else if (key === 'windwalk') {
    startRite('gale', x, z, 2.7);
    play(EVENT_FX.windwalkCast, x, 0, z);
  } else if (key === 'dash') {
    startRite('dash', hx, hz, Math.hypot(x - hx, z - hz), Math.atan2(x - hx, z - hz));
    play(EVENT_FX.dashCast, x, 0, z);
  } else if (key === 'unbowed') play(EVENT_FX.unbowedCast, x, 0, z);
  else if (key === 'bladestorm') {
    hitstopTrigger(0.045);
    play(EVENT_FX.bladestormCast, x, 0, z);
  } else lichCastFx(key, x, z, lv, art);
}

export const talentPick: OnEvent = (x, ai, z, pick, tier) => {
  play(EVENT_FX.heroLearn, x, 0, z);
  const name = tr(heroKindDef().talents[tier]?.picks[pick]?.name ?? '');
  msg(ai ? t`托管选择天赋「${name}」` : t`获得天赋「${name}」`, 'good');
};
