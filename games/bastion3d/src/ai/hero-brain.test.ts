// Hero priorities, command validation, control boundaries and choice timing.
import { expect, test } from 'vitest';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { trainCost } from '../buildings/train.ts';
import { BOON_KEYS } from '../data/boons.ts';
import { HERO_KINDS, HEROES } from '../data/hero.ts';
import { BOON_SCORE, HERO_AI, HERO_PLAN, SUMMON_STYLE } from '../data/hero-ai.ts';
import { UDEF } from '../data/units.ts';
import { findSpot, freshGame, runSim, toLevel, withHero } from '../dev/test-fixtures.ts';
import { heroUnit } from '../heroes/hero.ts';
import { skillPoints } from '../heroes/hero-skills.ts';
import { CMD, command } from '../sim/commands.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { SOL } from '../units/units.ts';
import { think } from './brain.ts';
import { heroPilot, playerDeputy } from './control-state.ts';
import { HERO_BRAIN as brain } from './hero-brain.ts';
import { issue } from './issue.ts';

const on = { t: 'heroPilot', on: true } as const;
function act(): void {
  brain.yieldStep();
  if (brain.sense()) think(brain);
}
function event(kind: number): number {
  return EV.kind.subarray(0, EV.n).indexOf(kind);
}

test('each altar hero covers all learnable skills and talent tiers, each style scores every decree', () => {
  for (const k of HERO_KINDS) {
    const def = HEROES[k];
    expect(HERO_PLAN[k]).toBeDefined();
    expect(new Set(HERO_PLAN[k].skills)).toEqual(new Set(def.skills.filter((x) => x !== def.ult)));
    expect(HERO_PLAN[k].talents).toHaveLength(def.talents.length);
  }
  for (const k of BOON_KEYS) expect(Object.keys(BOON_SCORE[k])).toEqual(Object.keys(SUMMON_STYLE));
  expect(SUMMON_STYLE).toMatchObject({ turtle: 'iron', army: 'blademaster' });
});

test('altar waits for choice, control and money, then trains once and announces the style pick', () => {
  freshGame();
  const b = placeBuilding('altar', ...findSpot('altar'), true);
  const kind = SUMMON_STYLE[playerDeputy().style];
  const unit = HEROES[kind].unit;
  expect(command({ ...on, choose: false })).toBe('');
  act();
  expect(b.queue).toEqual([]);
  command({ t: 'ctl', ids: { buildings: [b.id] }, ai: false });
  command({ t: 'heroPilot', choose: true });
  act();
  expect(b.queue).toEqual([]);
  command({ t: 'ctl', ids: 'all', ai: true });
  wallet(HUMAN).gold = UDEF[unit].gold - 1;
  act();
  expect(b.queue).toEqual([]);
  wallet(HUMAN).gold++;
  act();
  act();
  expect(b.queue).toEqual([unit]);
  expect(EV.id[event(E.heroChoice)]).toBe(HERO_KINDS.indexOf(kind));
  expect(CMD.log.some((r) => r.cmd.t === 'train')).toBe(false);
  runSim(UDEF[unit].bt + HERO_AI.think);
  expect(heroUnit()?.ai).toBe(true);
});

test('revival respects cost and the locked hero kind even with manual choices', () => {
  const { hero, altar } = withHero('iron');
  command({ ...on, choose: false });
  act();
  expect(altar.queue).toHaveLength(0);
  hero.alive = false;
  const cost = trainCost(UDEF.iron);
  wallet(HUMAN).gold = cost.gold - 1;
  act();
  expect(altar.queue).toHaveLength(0);
  wallet(HUMAN).gold++;
  act();
  expect(altar.queue).toEqual(['iron']);
  expect(wallet(HUMAN).gold).toBe(0);
  expect(event(E.heroChoice)).toBe(-1);
});

test.each(HERO_KINDS)('%s learns in priority order and waits for talent permission', (kind) => {
  withHero(HEROES[kind].unit);
  const plan = HERO_PLAN[kind];
  command({ ...on, choose: false });
  act();
  act();
  expect(G.hero.skills[plan.skills[0]]).toBe(1);
  expect(skillPoints()).toBe(0);
  expect(G.hero.talents[0]).toBe(-1);
  toLevel(HEROES[kind].talents[0].at);
  act();
  expect(G.hero.talents[0]).toBe(-1);
  command({ t: 'heroPilot', choose: true });
  act();
  expect(G.hero.talents[0]).toBe(plan.talents[0]);
  expect(EV.y[event(E.talentPick)]).toBe(1);
  expect(G.hero.skills[plan.skills[0]]).toBe(2);
  expect(G.hero.skills[plan.skills[1]]).toBe(1);
});

test('dawn resolves before a pause even off slot, unless the player keeps choices', () => {
  freshGame();
  command({ ...on, choose: false });
  G.night = true;
  G.dawnAt = 1 / SIM_HZ;
  runSim(1 / SIM_HZ);
  expect(G.boonOffer.length).toBeGreaterThan(0);
  const score = (k: keyof typeof BOON_SCORE) => BOON_SCORE[k][playerDeputy().style];
  const pick = G.boonOffer.reduce((best, k) => (score(k) > score(best) ? k : best));
  command({ t: 'heroPilot', choose: true });
  brain.yieldStep();
  expect(heroPilot().thinks).toBe(0);
  expect(G.boonOffer).toEqual([]);
  expect(G.boons[pick]).toBe(1);
  expect(EV.id[event(E.boonPick)]).toBe(BOON_KEYS.indexOf(pick));
  expect(EV.y[event(E.boonPick)]).toBe(1);
  expect(CMD.log.at(-1)?.cmd).toEqual({ t: 'heroPilot', choose: true });
});

test('only the hero and altar enter scope, switches preserve unrelated takeovers', () => {
  const { hero, altar, shop } = withHero();
  expect(command({ t: 'heroPilot' })).toBe('noChoice');
  expect(command({ t: 'heroPilot', on: 1 as unknown as boolean })).toBe('noChoice');
  expect(command({ t: 'heroPilot', choose: 'yes' as unknown as boolean })).toBe('noChoice');
  expect(heroPilot()).toMatchObject({ on: false, choose: true });
  expect(issue(on)).toBe('playerControl');
  command(on);
  expect([hero.ai, altar.ai, shop.ai, SOL[0].ai]).toEqual([true, true, false, false]);
  expect(command({ t: 'learn', skill: 'stomp' })).toBe('noSkill');
  expect(hero.ai).toBe(true);
  command({ t: 'halt', kind: 'hold', ids: [hero.id] });
  command({ t: 'deputy', on: true });
  expect(hero.ai).toBe(false);
  expect(issue({ t: 'learn', skill: 'pierce' })).toBe('playerControl');
  expect(issue({ t: 'order', kind: 'move', x: 0, z: 0, ids: [hero.id] })).toBe('playerControl');
  act();
  expect(skillPoints()).toBe(1);
  command({ t: 'ctl', ids: { buildings: [shop.id] }, ai: false });
  command({ ...on, on: false });
  expect([shop.ai, hero.ai, BLD[0].ai]).toEqual([false, false, true]);
  expect(playerDeputy().held.map((r) => r.id)).toEqual([shop.id]);
  command(on);
  expect(hero.ai).toBe(true);
  expect(shop.ai).toBe(false);
});

test('return only changes ownership until the next half-second thought', () => {
  const { hero } = withHero();
  command(on);
  command({ t: 'deputy', delay: 0 });
  command({ t: 'halt', kind: 'stop', ids: [hero.id] });
  expect(hero.ai).toBe(false);
  runSim(1 / SIM_HZ);
  expect(hero.ai).toBe(true);
  expect(hero.order.kind).toBe('stop');
  expect(skillPoints()).toBe(1);
  expect(runSim(HERO_AI.think, () => heroPilot().thinks === 1)).toBe(true);
  expect(skillPoints()).toBe(0);
  const step = G.step;
  runSim(1, () => heroPilot().thinks === 2);
  expect(G.step - step).toBe(SIM_HZ * HERO_AI.think);
  command({ t: 'order', ids: [hero.id], kind: 'patrol', x: 10, z: 10 });
  runSim(1);
  expect(hero.ai).toBe(false);
  command({ t: 'ctl', ids: 'all', ai: true });
  expect(hero.order.kind).toBe('patrol');
  runSim(HERO_AI.think);
  expect(hero.order.kind).not.toBe('patrol');
});

test('a player-controlled hero keeps manual choices and toggles, even over a scheduled thought', () => {
  const { hero } = withHero();
  command(on);
  command({ t: 'learn', skill: 'pierce' });
  command({ t: 'autocast', skill: 'pierce' });
  expect(hero.ai).toBe(false);
  G.boonOffer = ['heroPower'];
  act();
  expect(G.boonOffer).toEqual(['heroPower']);
  expect(heroPilot().thinks).toBe(0);
  expect(G.hero.auto.pierce).toBe(true);
  command({ t: 'ctl', ids: 'all', ai: true });
  act();
  expect(G.boonOffer).toHaveLength(0);
  expect(G.hero.auto.pierce).toBe(true);
});
