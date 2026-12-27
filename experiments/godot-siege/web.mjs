// Measure the full current renderer. Every run starts from exactly the same binary save.
import { mkdirSync, readFileSync as read, writeFileSync as write } from 'node:fs';
import { expectRealGPU, matchStarted } from '../../e2e-utils.ts';
import { launchRealGPU } from '../../scripts/browser.ts';
import { pageUrl } from '../../scripts/serve.ts';
import { observe } from './cpu.mjs';

const root = 'shots/duel/';
const meta = JSON.parse(read(`${root}data/scenario.json`));
const name = process.argv[2] || 'smoke';
const film = name === 'film' || name === 'reel';
const plain = name.startsWith('stock');
const browser = await launchRealGPU({ args: ['--disable-frame-rate-limit', '--disable-gpu-vsync'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
page.on('pageerror', (e) => {
  console.log(e.message);
  errors.push(e.message);
});
page.on('console', (m) => {
  if (m.type() === 'error') {
    console.log(m.text().slice(0, 250));
    errors.push(m.text().slice(0, 250));
  }
});
const file = plain ? 'dist/' : `${root}web/`;
await page.addInitScript(() =>
  localStorage.setItem('bastion3d.prefs', JSON.stringify({ hpBars: 'hero', camMax: 180 })),
);
try {
  await page.goto(`${await pageUrl(`${file}bastion3d.html`)}#perf`);
  await page.waitForFunction(() => window.__ready, null, { timeout: 120000 });
  const gpu = await expectRealGPU(page);
  console.log('Adapter', gpu);
  await page.locator('#b-start').dispatchEvent('click');
  await matchStarted(page);
  const cfg = { map: meta.map, rules: meta.rules, bytes: read(`${root}battle.bin`).toString('base64') };
  await page.evaluate(async ({ map, rules, bytes }) => {
    const d = window.__dbg;
    await d.startGame(1.5, map, rules);
    d.setSpeed(0);
    window.firstGame = () => d.startGame(1.5, map, rules);
    window.duelBytes = Uint8Array.fromBase64(bytes);
    window.duelReset = (local, effects, cam = 0) => {
      d.setSpeed(0);
      window.duelManual = false;
      d.loadGame(d.unpackBinary(window.duelBytes), { owned: true });
      d.battle.configure(local ? 'main' : 'worker');
      d.culling.configure('gpu');
      d.setSpeed(0);
      d.scale.pin(0);
      d.sel.units.clear();
      d.sel.bs.clear();
      d.camFocus(0, 0);
      const { CAM: c } = d;
      c.yaw = c.tyaw = 0;
      c.steady = true;
      c.dist = c.tdist = 180;
      const views = [
        [0, 0, 180, 1.08],
        [0, 0, 110, 1.02],
        [0, 24, 41, 0.74],
        [-16, -21, 37, 0.78],
        [15, -21, 33, 0.7],
        [27, 9, 33, 0.75],
        [-23, 5, 43, 0.77],
      ];
      const [x, z, r, p] = views[cam];
      c.dist = c.tdist = r;
      c.fix = cam === 0 ? null : { pos: [x, Math.sin(p) * r, z + Math.cos(p) * r], at: [x, 0.5, z] };
      if (window.duelKit?.view) window.duelKit.view.effects = effects;
      return d.stateHash();
    };
    window.duelReset(true, true);
    await d.allTextures();
    const can = d.renderer.domElement;
    let n = can;
    while (n.parentElement) {
      for (const other of n.parentElement.children) if (other !== n && other.style) other.style.visibility = 'hidden';
      n = n.parentElement;
      if (n === document.body) break;
    }
    can.style.visibility = 'visible';
  }, cfg);
  if (!plain) await page.waitForFunction(() => window.duelKit.view && !window.duelKit.ready, null, { timeout: 120000 });
  await page.waitForTimeout(plain ? 11500 : 1800);
  const initial = await page.evaluate(() => {
    const d = window.__dbg;
    const cam = d.camera;
    const inFrame = (x, z) => {
      const v = cam.position.clone().set(x, 1, z).project(cam);
      return Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && Math.abs(v.z) < 1;
    };
    let n = 0;
    for (let j = 0; j < d.Z.n; j++) if (inFrame(d.Z.x[j], d.Z.z[j])) n++;
    return {
      position: cam.position.toArray(),
      fov: cam.fov,
      step: d.G.step,
      hash: d.stateHash(),
      z: d.ZS.active,
      visible: n,
      s: d.SOL.filter((s) => s.alive && inFrame(s.x, s.z)).length,
      clips: window.duelActors?.map((m) => [m.form, m.clip, m.t]),
      framebuffer: [d.renderer.domElement.width, d.renderer.domElement.height],
      culling: d.culling.info(),
      hud: document.querySelector('#perf-hud')?.textContent,
    };
  });
  console.log(initial);
  if (
    initial.hash !== meta.hash ||
    initial.s !== 4000 ||
    initial.visible !== 10000 ||
    initial.framebuffer.join() !== '1920,1080'
  )
    throw Error('Snapshot or camera failed');
  async function reset(local, fx, cam = 0) {
    const hash = await page.evaluate(
      async (a) => {
        window.duelManual = false;
        window.__dbg.setSpeed(0);
        await window.firstGame();
        return window.duelReset(...a);
      },
      [local, fx, cam],
    );
    if (hash !== meta.hash) throw Error(hash);
    await page.waitForTimeout(1150);
  }
  async function capture(cam, frames) {
    await reset(true, true, cam);
    const folder = `${root}web${cam}/`;
    mkdirSync(folder, { recursive: true });
    await page.evaluate(() => {
      window.duelManual = true;
      window.__dbg.setSpeed(1);
    });
    for (let i = 0; i <= 120; i++) {
      if (i)
        await page.evaluate(async () => {
          window.duelNext = true;
          do {
            await new Promise((r) => requestAnimationFrame(r));
          } while (window.duelNext);
        });
      if (frames === 'all' || frames.includes(i)) {
        await page.screenshot({ path: `${folder + String(i).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 96 });
        if (i % 40 === 0)
          console.log(
            cam,
            i,
            await page.evaluate(() => [
              window.__dbg.G.step,
              window.duelActors.map((m) => m.clip),
              [...new Set(window.duelEvents.omens.map((o) => o.kind))],
            ]),
          );
      }
    }
  }
  async function timedFrames() {
    const d = window.__dbg;
    const rows = [];
    const phases = [];
    const step = d.G.step;
    const begin = performance.now();
    let last = begin;
    d.setSpeed(1);
    while (d.G.step - step < 120) {
      await new Promise((r) => requestAnimationFrame(r));
      const t = performance.now();
      const ms = t - last;
      const i = d.G.step - step;
      rows.push([t - begin, ms, i]);
      if (!phases.length || phases.at(-1).i + 10 <= i)
        phases.push({
          i,
          z: d.ZS.active,
          s: d.SOL.filter((s) => s.alive).length,
          actors: window.duelActors?.map((m) => m.clip),
          marks: [...new Set(window.duelEvents?.omens.map((o) => o.kind))],
          calls: Number(document.querySelector('#perf-hud')?.dataset.calls),
          tris: Number(document.querySelector('#perf-hud')?.dataset.tris),
        });
      last = t;
      if (t - begin > 22000) throw Error(`Timeout ${JSON.stringify(d.battle.info())}`);
    }
    d.setSpeed(0);
    const worker = d.battle.info();
    const final = await d.battle.replay();
    let ordinary = 0;
    for (let j = 0; j < d.Z.n; j++) if (d.Z.rank[j] === 0 && d.Z.state[j] === 1) ordinary++;
    const end = {
      ordinary,
      steps: final.steps,
      kills: d.G.kills,
      position: d.camera.position.toArray(),
      log: final.log.length,
      clips: window.duelActors?.map((m) => [m.clip, m.t]),
    };
    return {
      rows,
      phases,
      worker,
      end,
      actualHash: final.hash,
      endStep: d.G.step,
      expectedTriggers: window.duelKit?.view.effects,
    };
  }
  async function sample(fx) {
    await reset(false, fx);
    await page
      .waitForFunction(
        () => window.__dbg.battle.info().phase === 'running' || window.__dbg.battle.info().frames > 0,
        null,
        { timeout: 1400 },
      )
      .catch(() => {});
    const done = observe();
    const result = await page.evaluate(timedFrames);
    console.log(
      fx,
      result.rows.length,
      (1000 * result.rows.length) / result.rows.at(-1)[0],
      result.phases[4],
      result.worker.phase,
    );
    return { fx, load: done(), ...result };
  }
  if (!plain && (film || name === 'surface')) {
    const [trees, splat] = await page.evaluate(() => {
      const a = new Uint8Array(768 * 768 * 4);
      for (let i = 0; i < 768 * 768; i++)
        for (let j = 0; j < 4; j++)
          a[i * 4 + j] = Math.round(
            window.duelSplat(((i % 768) + 0.5 - 384) / 3, (((i / 768) | 0) + 0.5 - 384) / 3, j) * 255,
          );
      return [window.duelTrees(), a.toBase64()];
    });
    write(`${root}data/forest.json`, JSON.stringify(trees));
    write(`${root}data/splat.bin`, Buffer.from(splat, 'base64'));
    console.log('Fir', trees[0], trees[1].length);
  }
  if (name === 'hashprobe') {
    const snap = await page.evaluate(() => {
      const d = window.__dbg;
      const logs = [];
      for (let i = 1; i <= 122; i++) {
        d.EV.clear();
        d.simStep(0.05);
        if (i <= 3 || i % 20 === 0 || i > 118)
          logs.push([i, d.stateHash(), d.G.time, d.G.kills, d.ZS.active, d.SOL[0].hp]);
        if (i === 120) window.tempSave = d.saveGame();
      }
      return logs;
    });
    console.log(snap);
    write(`${root}browser-hashes.json`, JSON.stringify(Object.fromEntries(snap.map(([i, h]) => [i, h]))));
    write(
      `${root}page-end.json`,
      await page.evaluate(() =>
        JSON.stringify(window.tempSave, (_k, v) => (ArrayBuffer.isView(v) ? Array.from(v) : v)),
      ),
    );
  } else if (name === 'surface') {
    await (await import('./surface.mjs')).saveSurface(page, `${root}data/`);
  } else if (film || name === 'smoke') {
    await page.screenshot({ path: `${root}web-open.png` });
    for (const cam of name === 'reel' ? [0, 2, 3, 4, 5, 6] : film ? [0, 1, 2, 3, 4, 5, 6] : [0, 1])
      await capture(cam, film && cam < 2 ? 'all' : [0, ...Array.from({ length: 65 }, (_, i) => i + 16), 120]);
  } else {
    await sample(true);
    const trials = [];
    for (const x of (process.argv[3] || '101').split('')) {
      trials.push(await sample(x === '1'));
      write(`${root + name}.json`, JSON.stringify({ gpu, initial, trials, errors }));
    }
  }
  if (errors.length) throw Error(`Browser errors ${errors.length}`);
} finally {
  await browser.close();
}
