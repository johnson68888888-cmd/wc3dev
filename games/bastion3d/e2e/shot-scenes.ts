// The fixed scenes of `npm run shots` (tools/shots.ts): launcher, loading screen, ops console, unit and building
// panels, tech pages, a battlefield view per graphics preset and the 3000 horde. Everything runs on the held page
// clock (scripts/page-clock.ts), so a scene must not depend on how long a load or a click took.
import type { Page } from '@playwright/test';
import { matchStarted, openGame } from '../../../e2e-utils.ts';
import { holdClock, stepFrames } from '../../../scripts/page-clock.ts';
import { siege } from '../../../scripts/siege.ts';
import { HINTS } from '../src/data/hints.ts';
import { MELEE_WEAPON } from '../src/data/items.ts';
import { DEFAULT_MAP, type MapSpec } from '../src/data/map.ts';
import { DEFAULT_RULES } from '../src/data/rules.ts';
import { awakenedStrike, everyBuilding, sitesAndCamps, warmColony, wornBuildings } from './shot-stages.ts';
import { camp, pickOnly } from './ui-scenes.ts';
import { ev } from './view.ts';

/** Every shot: file name -> what it shows (printed in the report). */
export const SCENE_SHOTS = {
  menu: '主菜单',
  settings: '设置（画面页）',
  'hell-endless': '地狱无尽试炼',
  'scout-log': '消息记录中的侦察与敌情',
  'sandbox-clock': '世界规则：沙盒昼夜',
  loading: '加载画面',
  console: '对局操作面板（选中一队人）',
  'panel-soldier': '士兵面板',
  'panel-hero': '英雄面板',
  'panel-building': '建筑面板（箭塔）',
  'panel-shop': '建筑面板（商店）',
  'tech-army': '科技页：军队',
  'tech-city': '科技页：城市',
  buildings: '全部建筑的每个等级',
  sites: '工地和野外营地',
  worn: '残血建筑',
  'awakened-hero': '觉醒一击：游侠',
  'awakened-iron': '觉醒一击：铁卫',
  'awakened-blademaster': '觉醒一击：剑圣',
  'awakened-lichking': '觉醒一击：霜誓骑士',
  'view-low': '战场远景：低画质',
  'view-mid': '战场远景：中画质',
  'view-high': '战场远景：高画质',
  'view-ultra': '战场远景：极致画质',
  'horde-3000': '3000 尸潮：极致画质',
} as const satisfies Record<string, string>;
export type ShotName = keyof typeof SCENE_SHOTS;

export interface Scene {
  shots: readonly ShotName[];
  /** Takes the scene's shots in order on a fresh page. */
  run(page: Page, take: (name: ShotName) => Promise<void>): Promise<void>;
}

/** Frames for the camera, HUD refresh, shadows and fades to settle after a change with the match paused. */
const SETTLE = 90;
/** Match seconds a battle runs before its shot: the horde has reached the walls, shots and fire are in the air. */
const BATTLE_S = 5;

/** The awakened heroes and the weapon each strikes with. */
const HERO_WEAPONS = { hero: 'bow', ...MELEE_WEAPON } as const;
/** Frames until the first awakened strikes are in the picture. */
const STRIKE_FRAMES = 100;

/** The battles' map: no fog of war, so the whole horde is in the picture. */
const FIELD: MapSpec = { ...DEFAULT_MAP, fog: 'off' };
/** The close-ups': few trees in front of what is judged. */
const CLEARING: MapSpec = { ...FIELD, trees: 'sparse' };

/** Opens the launcher with preset `gfx` on `map`, its preview and pictures loaded. */
async function launcher(page: Page, gfx: string, map = DEFAULT_MAP, hash = ''): Promise<void> {
  await page.addInitScript((prefs) => localStorage.setItem('bastion3d.prefs', JSON.stringify(prefs)), {
    lobbyMap: map,
    gfx,
  });
  await openGame(page, 'bastion3d', hash);
  await page.locator('#map-preview[data-n]').waitFor();
  await page.waitForLoadState('networkidle');
}

/** Starts a match, then holds the clock and restarts what ran on during the load: the animation time, the wind and the
 *  HUD's refresh timers (a panel that opens two frames later shows its portrait's animation two frames behind). */
async function match(page: Page, gfx: string, map?: MapSpec): Promise<void> {
  await launcher(page, gfx, map);
  await page.click('#b-start');
  await matchStarted(page);
  // rest the pointer on the minimap: no hover tip, no edge scroll
  const mini = await page.locator('#mini').boundingBox();
  if (mini) await page.mouse.move(mini.x + mini.width / 2, mini.y + mini.height / 2);
  await holdClock(page);
  await ev(page, '__dbg.GU.uTime.value = 0; __dbg.wind.reset(1, "clear"); __dbg.hudUpdate(1)');
}

/** Runs `start`, which starts a new game, and waits until it has begun. Rebuilding the map's view waits for the GPU;
 *  no frame runs meanwhile, so how long that takes leaves no trace. The random numbers start over: each mesh built took
 *  some for its id, so a map drawn with more meshes would move every later spark. The camera starts at rest: a glide
 *  left over from
 *  the load changes which fires are in view and so how many random numbers their sparks take. */
async function newGame(page: Page, start: () => Promise<unknown>): Promise<void> {
  await ev(
    page,
    `{ const D = __dbg, start = D.startGame;
      D.startGame = (...a) => { D.startGame = start; return (window.__begun = start(...a)); }; }`,
  );
  await start();
  await page.evaluate('window.__begun');
  await page.evaluate('window.__reseed()');
  await ev(page, '{ const C = __dbg.CAM; C.dist = C.tdist; C.yaw = C.tyaw; }');
}

/** Pauses, puts the camera `dist` m from (x, z) and lets the picture settle. */
async function frameOn(page: Page, x: number, z: number, dist: number, yaw = 'C.yaw'): Promise<void> {
  await ev(
    page,
    `{ const C = __dbg.CAM; __dbg.setSpeed(0); __dbg.camFocus(${x}, ${z});
      C.tyaw = C.yaw = ${yaw}; C.tdist = C.dist = ${dist}; }`,
  );
  await stepFrames(page, SETTLE);
}

async function dismissHint(page: Page): Promise<void> {
  const hint = page.locator('#hint button');
  // Closing a tip can show another one queued while the first match loaded.
  for (let i = 0; i < HINTS.length && (await hint.isVisible()); i++) await hint.dispatchEvent('click');
}

async function panels(page: Page, take: (name: ShotName) => Promise<void>): Promise<void> {
  await match(page, 'ultra');
  // Gallery work and GPU texture allocation can consume random numbers before this fixture chooses its landmarks.
  await newGame(page, () => ev(page, 'window.__reseed(); __dbg.startGame(1)'));
  await camp(page);
  await stepFrames(page, 240);
  await frameOn(page, 0, 6, 34);
  const panel = async (name: ShotName, pick: string, buildings = false): Promise<void> => {
    await pickOnly(page, pick, buildings);
    await stepFrames(page, SETTLE);
    await dismissHint(page);
    await stepFrames(page, SETTLE);
    await take(name);
  };
  await panel('console', '__dbg.SOL.filter((s) => s.alive && !s.def.hero && !s.inside).slice(-12)');
  await panel('panel-soldier', "__dbg.SOL.filter((s) => s.alive && s.def.key === 'sniper').slice(0, 1)");
  await panel('panel-hero', '[__dbg.heroUnit()]');
  await panel('panel-shop', "__dbg.BLD.filter((b) => b.alive && b.def.key === 'shop')", true);
  await panel('panel-building', "__dbg.BLD.filter((b) => b.alive && b.def.key === 'tower')", true);
  await page.locator('#technology').dispatchEvent('click');
  for (const tab of ['army', 'city'] as const) {
    await page.locator(`#${tab}-tab`).dispatchEvent('click');
    await stepFrames(page, SETTLE);
    await take(`tech-${tab}`);
  }
}

/** New game with `n` zombies around the base, fought for BATTLE_S. The match seed is drawn from the page's random
 *  numbers: they start over first, or the effects of the battle before would decide which match this one is. */
async function battle(page: Page, n: number): Promise<void> {
  await ev(page, 'window.__reseed()');
  await newGame(page, () => page.evaluate(siege, [n, [], FIELD] as [number, string[], MapSpec]));
  await ev(page, '__dbg.setSpeed(1)');
  await stepFrames(page, BATTLE_S * 60);
  await dismissHint(page);
}

/** Buildings, sites and heroes from near enough to judge their materials. */
async function closeUps(page: Page, take: (name: ShotName) => Promise<void>): Promise<void> {
  await match(page, 'ultra', CLEARING);
  // Each match draws its simulation seed before the view resets. A different landmark in the previous
  // picture must not change the next hero's attack timing.
  const reset = () =>
    newGame(page, () => ev(page, `window.__reseed(); __dbg.startGame(1, ${JSON.stringify(CLEARING)})`));
  const still = async (name: ShotName, stage: (page: Page) => Promise<void>): Promise<void> => {
    await reset();
    await ev(page, '__dbg.setSpeed(0)');
    await stage(page);
    await frameOn(page, 0, 18, 44, '0');
    await dismissHint(page);
    await take(name);
  };
  await warmColony(page);
  await still('buildings', everyBuilding);
  await still('sites', sitesAndCamps);
  await still('worn', wornBuildings);
  for (const [kind, weapon] of Object.entries(HERO_WEAPONS)) {
    await reset();
    await awakenedStrike(page, kind, weapon);
    await stepFrames(page, STRIKE_FRAMES);
    await frameOn(page, 0, 9, 22, '0');
    await dismissHint(page);
    await take(`awakened-${kind as keyof typeof HERO_WEAPONS}`);
  }
}

const view = (gfx: 'low' | 'mid' | 'high'): Scene => ({
  shots: [`view-${gfx}`],
  async run(page, take) {
    await match(page, gfx, FIELD);
    await battle(page, 800);
    await frameOn(page, 0, 6, 70);
    await take(`view-${gfx}`);
  },
});

export const SCENES: readonly Scene[] = [
  {
    shots: ['menu', 'settings'],
    async run(page, take) {
      await launcher(page, 'ultra');
      await page.locator('.battle-gallery[data-ready]').waitFor();
      await take('menu');
      await page.click('#b-launcher-settings');
      await take('settings');
    },
  },
  {
    shots: ['hell-endless'],
    async run(page, take) {
      await launcher(page, 'ultra');
      await page.click('[data-diff="2.5"]');
      await page.click('#menu [data-tab="rules"]');
      await page.click('[data-rule="endless:true"]');
      await take('hell-endless');
    },
  },
  {
    shots: ['scout-log'],
    async run(page, take) {
      await match(page, 'ultra', DEFAULT_MAP);
      await newGame(page, () => ev(page, 'window.__reseed(); __dbg.startGame(1)'));
      await frameOn(page, 0, 6, 34);
      await dismissHint(page);
      await page.locator('[aria-label="消息记录"]').dispatchEvent('click');
      await stepFrames(page, SETTLE);
      await page.getByText('侦察与敌情', { exact: true }).dispatchEvent('click');
      await stepFrames(page, SETTLE);
      await take('scout-log');
    },
  },
  {
    shots: ['sandbox-clock'],
    async run(page, take) {
      await launcher(page, 'ultra');
      await page.click('#menu [data-tab="rules"]');
      await page.click('[data-rule="dayCycle"]');
      await take('sandbox-clock');
    },
  },
  {
    // #nodraw is the only page that can hold the loading screen still; it draws no 3D anyway
    shots: ['loading'],
    async run(page, take) {
      await launcher(page, 'ultra', DEFAULT_MAP, '#nodraw');
      const state = {
        mode: 'new' as const,
        progress: 56,
        stage: '正在构建地形',
        tipSeed: 3,
        map: DEFAULT_MAP,
        diff: 1,
      };
      await page.evaluate((s) => window.__showLoad?.(s), { ...state, rules: DEFAULT_RULES });
      await page.locator('.wload-preview[data-n]').waitFor();
      await take('loading');
    },
  },
  {
    shots: ['console', 'panel-soldier', 'panel-hero', 'panel-shop', 'panel-building', 'tech-army', 'tech-city'],
    run: panels,
  },
  {
    shots: [
      'buildings',
      'sites',
      'worn',
      'awakened-hero',
      'awakened-iron',
      'awakened-blademaster',
      'awakened-lichking',
    ],
    run: closeUps,
  },
  view('low'),
  view('mid'),
  view('high'),
  {
    shots: ['view-ultra', 'horde-3000'],
    async run(page, take) {
      await match(page, 'ultra', FIELD);
      await battle(page, 800);
      await frameOn(page, 0, 6, 70);
      await take('view-ultra');
      await battle(page, 3000);
      await frameOn(page, 0, 6, 90);
      await take('horde-3000');
    },
  },
];
