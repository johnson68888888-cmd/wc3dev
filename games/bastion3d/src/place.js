// building placement (ghost preview, wall lines, commit) and click selection; driven by controls.js.
import './ui.js'; // legacy: keeps the old file evaluation order until sim / render are split (migration step 3)
import * as THREE from 'three';
import { V3 } from '@wc3dev/procgeo';
import { PlacementGhost } from '@wc3dev/rts';
import { GU } from './util.js';
import { groundAt, input, scene, toScreen } from './render.js';
import { cellIdx, gBld, gBlock, HALF, N, terrData } from './grid.ts';
import { Snd } from './fx.js';
import { BLD, footprint, placeCheck, sawPreview, wallLine } from './buildings.ts';
import { BDEF } from './data/buildings.ts';
import { modelFor } from './building-models.js';
import { WALL_MAT, wallGeos } from './wall-models.js';
import { SOL } from './units.ts';
import { sel, selPrune } from './selection.ts';
import { G } from './game.ts';
import { $, hideTip, invalidateSel, msg } from './ui.js';
import { costText } from './cost-text.ts';
import { command } from './commands.ts';
export const place = { key: null, drag: null, ok: false, reason: '' };
const ghost = new PlacementGhost(scene, { time: GU.uTime });
const ghostModel = (key) => {
  const g = modelFor(key);
  if (key === 'ballista') {
    const t = modelFor('ballistaTop');
    t.position.y = 1.1;
    g.add(t);
  }
  return g;
};
const rangeRing = new THREE.Mesh(
  new THREE.RingGeometry(0.985, 1, 128).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.6, 0.9, 0.3),
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
  }),
);
rangeRing.visible = false;
rangeRing.renderOrder = 4;
scene.add(rangeRing);
export const _gp = new V3();

export function startPlace(key) {
  if (!G.started || G.over) return;
  if (place.key === key) {
    cancelPlace();
    return;
  }
  place.key = key;
  place.drag = null;
  selectNone();
  if (input.pointer.touch) {
    // touch: preview starts mid-screen
    input.pointer.x = innerWidth / 2;
    input.pointer.y = innerHeight * 0.45;
  }
}
export function cancelPlace() {
  place.key = null;
  place.drag = null;
  ghost.hide();
  rangeRing.visible = false;
  hideTip();
}
export function selectNone() {
  sel.units.clear();
  sel.b = null;
  invalidateSel();
}

function placeCells() {
  // list of {fp, def} under the cursor (or along the drag line for walls)
  const def = BDEF[place.key];
  if (!groundAt(input.pointer.x, input.pointer.y, _gp)) return [];
  if (def.wall && place.drag) {
    const [ax, az] = place.drag,
      bx = Math.floor(_gp.x + HALF),
      bz = Math.floor(_gp.z + HALF);
    return wallLine(ax, az, bx, bz).map(([ix, iz]) => footprint(def, ix - HALF + 0.5, iz - HALF + 0.5));
  }
  return [footprint(def, _gp.x, _gp.z)];
}
export function placeUpdate() {
  if (selPrune(SOL, BLD)) invalidateSel(); // the sim killed or destroyed something selected
  if (!place.key) {
    // selected tower / ballista: show its current range
    const b = sel.b,
      r = b && b.alive && b.done && b.st.range;
    rangeRing.visible = !!r;
    if (r) {
      rangeRing.position.set(b.x, 0.07, b.z);
      rangeRing.scale.setScalar(r);
    }
    return;
  }
  const def = BDEF[place.key],
    fps = placeCells();
  let n = 0,
    okAll = true,
    reason = '';
  let gold = G.gold,
    wood = G.wood;
  ghost.begin();
  for (const fp of fps) {
    let r = placeCheck(def, fp, true);
    if (!r) {
      if (gold < def.gold || wood < def.wood) r = '资源不足';
      else {
        gold -= def.gold;
        wood -= def.wood;
      }
    }
    if (r) {
      okAll = false;
      reason = reason || r;
    }
    fp.ok = !r;
    if (n++ < 220) {
      if (def.wall) ghost.inst(def.key, wallGeos[def.key], WALL_MAT[def.key], fp.cx, fp.cz, fp.ok);
      else ghost.model(def.key, () => ghostModel(def.key), fp.cx, fp.cz, fp.ok);
      // per-cell footprint: red where this cell itself is blocked, else the verdict of the whole placement
      for (const c of fp.cells) {
        const cellOk = c >= 0 && gBlock[c] === 0 && (def.key === 'cc' || terrData[c]);
        const cx = c >= 0 ? (c % N) - HALF + 0.5 : 0,
          cz = c >= 0 ? Math.floor(c / N) - HALF + 0.5 : 0;
        if (c >= 0) ghost.cell(cx, cz, 1, cellOk && fp.ok);
      }
    }
  }
  ghost.end();
  place.ok = okAll;
  place.reason = reason;
  place.fps = fps;
  const fp = fps[0];
  if (fp && (def.range || def.key === 'saw')) {
    rangeRing.visible = true;
    rangeRing.position.set(fp.cx, 0.07, fp.cz);
    rangeRing.scale.setScalar(def.range || 9);
  } else rangeRing.visible = false;
  // tooltip next to the cursor
  let tip = `<b>${def.name}</b>　${costText(def, true)}${fps.length > 1 ? ` ×${fps.filter((f) => f.ok).length}` : ''}`;
  if (def.key === 'saw' && fp) {
    const t = sawPreview(fp.cx, fp.cz);
    tip += `<br>可用树木 ${t} 棵 → 每 5 秒 +${Math.min(8, Math.floor(Math.min(32, t) / 4))} 木`;
  }
  if (reason) tip += `<br><span style="color:var(--blood)">${reason}</span>`;
  else tip += `<br>${def.wall ? '左键拖动成排建造' : '左键放置'}，右键取消`;
  const t = $('tip');
  t.innerHTML = tip;
  t.hidden = false;
  t.style.left = Math.min(innerWidth - 270, input.pointer.x + 18) + 'px';
  t.style.top = input.pointer.y + 18 + 'px';
}
export function placeCommit() {
  const def = BDEF[place.key],
    fps = place.fps || [];
  let built = 0,
    why = '';
  for (const fp of fps) {
    const r = command({ t: 'build', key: def.key, x: fp.cx, z: fp.cz });
    if (r) {
      why = why || r;
      continue;
    }
    built++;
  }
  if (!built && why) msg(why);
  else if (built) Snd.thump(0.2);
  if (built && !def.wall && !input.held('multi')) cancelPlace();
}

export function clickSelect(x, y, add) {
  // nearest soldier on screen
  let best = null,
    bd = 26 * 26;
  for (const s of SOL) {
    if (!s.alive) continue;
    const [sx, sy, sz] = toScreen(s.x, 1, s.z);
    if (sz > 1) continue;
    const d = (sx - x) ** 2 + (sy - y) ** 2;
    if (d < bd) {
      bd = d;
      best = s;
    }
  }
  if (best) {
    if (!add) selectNone();
    if (add && sel.units.has(best)) sel.units.delete(best);
    else sel.units.add(best);
    sel.b = null;
    return;
  }
  if (!groundAt(x, y, _gp)) {
    selectNone();
    return;
  }
  const c = cellIdx(_gp.x, _gp.z);
  if (c >= 0 && gBlock[c] === 2) {
    selectNone();
    sel.b = BLD[gBld[c]];
    return;
  }
  if (!add) selectNone();
}
