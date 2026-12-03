// mouse / keyboard: selection, box select, orders, building placement with ghost preview.
import './ui.js'; // legacy: keeps the old file evaluation order until sim / render are split (migration step 3)
import * as THREE from 'three';
import { V3 } from '@wc3dev/procgeo';
import { PlacementGhost } from '@wc3dev/rts';
import { GU } from './util.js';
import { CAM, camFocus, canvas, groundAt, KEYS, MOUSE, scene, toScreen } from './render.js';
import { cellIdx, gBld, gBlock, HALF, N, terrData } from './world.js';
import { Snd } from './fx.js';
import {
  BDEF,
  BLD,
  BUILD_ORDER,
  footprint,
  modelFor,
  placeBuilding,
  placeCheck,
  sawPreview,
  WALL_MAT,
  wallGeos,
  wallLine,
} from './buildings.js';
import { fxMarker, sel, SOL, trainUnit, uOrder } from './units.js';
import { callWaveNow, G } from './game.js';
import {
  $,
  costText,
  demolishSelected,
  hideTip,
  invalidateSel,
  msg,
  repairSelected,
  setSpeed,
  upgradeSelected,
} from './ui.js';
import { TOUCH } from './touch.js';
export const place = { key: null, drag: null, ok: false, reason: '' };
const ghost = PlacementGhost(scene, { time: GU.uTime });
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
  if (TOUCH.on) {
    MOUSE.x = innerWidth / 2;
    MOUSE.y = innerHeight * 0.45;
  } // touch: preview starts mid-screen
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
  if (!groundAt(MOUSE.x, MOUSE.y, _gp)) return [];
  if (def.wall && place.drag) {
    const [ax, az] = place.drag,
      bx = Math.floor(_gp.x + HALF),
      bz = Math.floor(_gp.z + HALF);
    return wallLine(ax, az, bx, bz).map(([ix, iz]) => footprint(def, ix - HALF + 0.5, iz - HALF + 0.5));
  }
  return [footprint(def, _gp.x, _gp.z)];
}
export function placeUpdate() {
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
  t.style.left = Math.min(innerWidth - 270, MOUSE.x + 18) + 'px';
  t.style.top = MOUSE.y + 18 + 'px';
}
export function placeCommit() {
  const def = BDEF[place.key],
    fps = place.fps || [];
  let built = 0,
    why = '';
  for (const fp of fps) {
    const r = placeCheck(def, fp);
    if (r) {
      why = why || r;
      continue;
    }
    G.gold -= def.gold;
    G.wood -= def.wood;
    placeBuilding(def.key, fp.cx, fp.cz);
    built++;
  }
  if (!built && why) msg(why);
  else if (built) Snd.thump(0.2);
  if (built && !def.wall && !KEYS.has('ShiftLeft') && !KEYS.has('ShiftRight')) cancelPlace();
}

// ---------------------------------------------------------------- mouse
let down = null; // {x, y, button}
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('mousemove', (e) => {
  MOUSE.x = e.clientX;
  MOUSE.y = e.clientY;
  MOUSE.inside = true;
  if (MOUSE.mid) {
    CAM.tyaw -= (e.clientX - MOUSE.lx) * 0.006;
    MOUSE.lx = e.clientX;
  }
});
addEventListener('mousemove', (e) => {
  MOUSE.x = e.clientX;
  MOUSE.y = e.clientY;
  MOUSE.inside = true;
});
canvas.addEventListener('mousedown', (e) => {
  canvas.focus();
  if (!G.started) return;
  if (e.button === 1) {
    MOUSE.mid = true;
    MOUSE.lx = e.clientX;
    e.preventDefault();
    return;
  }
  if (e.button === 2) {
    if (place.key) {
      cancelPlace();
      return;
    }
    if (!groundAt(e.clientX, e.clientY, _gp)) return;
    if (sel.units.size) uOrder(sel.units, _gp.x, _gp.z);
    else if (sel.b && sel.b.def.key === 'barracks') {
      sel.b.rally = [_gp.x, _gp.z];
      fxMarker(_gp.x, _gp.z);
    }
    return;
  }
  if (e.button !== 0) return;
  if (place.key) {
    const def = BDEF[place.key];
    if (def.wall) {
      if (groundAt(e.clientX, e.clientY, _gp)) place.drag = [Math.floor(_gp.x + HALF), Math.floor(_gp.z + HALF)];
    } else {
      placeUpdate();
      placeCommit();
    }
    return;
  }
  down = { x: e.clientX, y: e.clientY };
});
addEventListener('mouseup', (e) => {
  if (e.button === 1) {
    MOUSE.mid = false;
    return;
  }
  if (e.button !== 0) return;
  if (place.key && place.drag) {
    placeUpdate();
    placeCommit();
    place.drag = null;
    return;
  }
  if (!down) return;
  const box = $('box');
  box.hidden = true;
  const add = e.shiftKey,
    dx = Math.abs(e.clientX - down.x),
    dy = Math.abs(e.clientY - down.y);
  if (dx > 6 || dy > 6) {
    const x0 = Math.min(down.x, e.clientX),
      x1 = Math.max(down.x, e.clientX),
      y0 = Math.min(down.y, e.clientY),
      y1 = Math.max(down.y, e.clientY);
    if (!add) selectNone();
    for (const s of SOL) {
      if (!s.alive) continue;
      const [sx, sy] = toScreen(s.x, 1, s.z);
      if (sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1) sel.units.add(s);
    }
    sel.b = null;
  } else clickSelect(e.clientX, e.clientY, add);
  invalidateSel();
  down = null;
});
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
canvas.addEventListener('mousemove', (e) => {
  if (!down || place.key) return;
  const box = $('box');
  const x0 = Math.min(down.x, e.clientX),
    y0 = Math.min(down.y, e.clientY),
    w = Math.abs(e.clientX - down.x),
    h = Math.abs(e.clientY - down.y);
  if (w > 6 || h > 6) {
    box.hidden = false;
    Object.assign(box.style, { left: x0 + 'px', top: y0 + 'px', width: w + 'px', height: h + 'px' });
  }
});

// ---------------------------------------------------------------- keyboard
addEventListener('keydown', (e) => {
  if (!G.started) return;
  const k = e.code;
  const bi = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7'].indexOf(k);
  if (bi >= 0) {
    startPlace(BUILD_ORDER[bi]);
    return;
  }
  if (k === 'Escape') {
    if (place.key) cancelPlace();
    else selectNone();
  } else if (k === 'Delete' || k === 'Backspace') demolishSelected();
  else if (k === 'KeyZ' || k === 'KeyX') {
    if (sel.b && sel.b.def.key === 'barracks') {
      const r = trainUnit(sel.b, k === 'KeyZ' ? 'ranger' : 'sniper');
      if (r) msg(r);
      invalidateSel();
    }
  } else if (k === 'KeyR') repairSelected();
  else if (k === 'KeyU') upgradeSelected();
  else if (k === 'KeyN') callWaveNow();
  else if (k === 'KeyP') {
    if (G.speed !== 0) G.lastSpeed = G.speed;
    setSpeed(G.speed === 0 ? G.lastSpeed || 1 : 0);
  } else if (k === 'Space') {
    const cc = BLD.find((b) => b.alive && b.def.key === 'cc');
    if (cc) camFocus(cc.x, cc.z);
    e.preventDefault();
  } else if (k === 'KeyF' && sel.units.size) {
    let x = 0,
      z = 0;
    for (const s of sel.units) {
      x += s.x;
      z += s.z;
    }
    camFocus(x / sel.units.size, z / sel.units.size);
  }
});
