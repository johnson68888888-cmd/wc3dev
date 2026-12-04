// HUD: resources, wave timer, build bar, selection panel, minimap, messages, end screen.
import './game.js'; // legacy: keeps the old file evaluation order until sim / render are split (migration step 3)
import { clamp } from '@wc3dev/core';
import { createInput } from '@wc3dev/input';
import { V3 } from '@wc3dev/procgeo';
import { TEST } from './util.js';
import { camFocus, canvas, groundAt, input } from './render.js';
import { MINIMAP_BINDINGS } from './data/bindings.ts';
import { gBlock, HALF, N, NN, terrData } from './world.js';
import { fxDust, Snd } from './fx.js';
import { Z, ZS } from './zombies.js';
import { BDEF, bDestroy, BLD, BUILD_ORDER, canAfford } from './buildings.js';
import {
  damagedBuildings,
  investedCost,
  maxLevel,
  repairCmd,
  repairQuote,
  repairTargets,
  statLine,
  upgradeBuilding,
  upgradeInfo,
} from './upgrade.js';
import { fxMarker, popUsed, sel, SOL, trainUnit, UDEF, uOrder } from './units.js';
import { callWaveNow, G, WAVES } from './game.js';
import { place, selectNone, startPlace } from './place.js';
export const $ = (id) => document.getElementById(id);
const fmtT = (s) => {
  s = Math.max(0, Math.ceil(s));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};
export function msg(text, cls = '') {
  const box = $('msgs');
  if (TEST && !cls) return;
  const d = document.createElement('div');
  d.className = 'msg ' + cls;
  d.textContent = text;
  box.appendChild(d);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => {
    d.style.opacity = '0';
    setTimeout(() => d.remove(), 700);
  }, 4500);
}
// build bar
const ICONS = {
  house: '<path d="M4 14 L13 6 L22 14 M7 12 V21 H19 V12" />',
  saw: '<circle cx="13" cy="14" r="6"/><path d="M13 8 V5 M13 23 V20 M7 14 H4 M22 14 H19"/>',
  wall: '<path d="M5 22 V9 L7 6 L9 9 V22 M11 22 V8 L13 5 L15 8 V22 M17 22 V9 L19 6 L21 9 V22 M4 13 H22 M4 18 H22"/>',
  swall: '<path d="M4 22 V9 H7 V12 H11 V9 H15 V12 H19 V9 H22 V22 Z M4 16 H22 M10 16 V22 M16 12 V16"/>',
  tower: '<path d="M8 22 L10 10 M18 22 L16 10 M7 10 H19 V6 H7 Z M9 6 L13 2 L17 6 M9 16 H17"/>',
  ballista: '<path d="M4 21 H22 M8 21 V17 H18 V21 M5 10 Q13 16 21 10 M13 17 V8 M13 5 L13 8 M11 7 L13 4 L15 7"/>',
  barracks: '<path d="M4 21 V12 L13 6 L22 12 V21 Z M10 21 V16 H16 V21 M20 6 V2 L24 4 L20 6"/>',
};
const bbEls = {};
for (const key of BUILD_ORDER) {
  const d = BDEF[key],
    el = document.createElement('button');
  el.type = 'button';
  el.className = 'bb';
  el.setAttribute('aria-pressed', 'false');
  el.innerHTML = `<span class="k">${d.hk}</span><svg class="ic" viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[key]}</svg>${d.name}<span class="cost">${costText(d)}</span>`;
  el.addEventListener('click', () => {
    startPlace(key);
    canvas.focus();
  });
  el.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'mouse') showTip(el, `<b>${d.name}</b>（${d.hk}）<br>${costText(d, true)}<br>${d.desc}`);
  });
  el.addEventListener('pointerleave', hideTip);
  $('build').appendChild(el);
  bbEls[key] = el;
}
export function costText(d, long = false) {
  const p = [];
  if (d.gold) p.push(d.gold + (long ? ' 金' : '金'));
  if (d.wood) p.push(d.wood + (long ? ' 木' : '木'));
  return p.join(long ? ' ' : ' ') || '免费';
}
function showTip(el, html) {
  const t = $('tip');
  t.innerHTML = html;
  t.hidden = false;
  const r = el.getBoundingClientRect();
  t.style.left = Math.max(8, Math.min(innerWidth - 270, r.left)) + 'px';
  t.style.top = r.top - t.offsetHeight - 8 + 'px';
}
export function hideTip() {
  $('tip').hidden = true;
}

// selection panel
let selSig = '';
export function invalidateSel() {
  selSig = '';
} // forces the selection panel to redraw
function selPanel() {
  const el = $('sel');
  let html = '',
    sig = '';
  const units = [...sel.units].filter((s) => s.alive);
  if (sel.b && sel.b.alive) {
    const b = sel.b,
      d = b.def,
      f = b.hp / d.hp;
    sig =
      'b' +
      b.id +
      '|' +
      b.def.key +
      b.lv +
      '|' +
      (b.rep > 0) +
      '|' +
      Math.round(b.hp) +
      '|' +
      b.queue.join() +
      '|' +
      Math.floor(b.qt) +
      '|' +
      b.done +
      '|' +
      Math.floor(b.prog * 20) +
      '|' +
      G.gold +
      '|' +
      G.wood;
    if (sig === selSig) return;
    selSig = sig;
    let extra = d.desc;
    if (!b.done) extra = `建造中 ${Math.floor(b.prog * 100)}%`;
    else if (b.st.range) extra = statLine(b.st) + '。';
    else if (d.key === 'saw') extra = `范围内树木 ${b.trees.length} 棵 → 每 5 秒 +${b.woodRate} 木`;
    else if (d.key === 'barracks')
      extra = b.queue.length
        ? `训练中：${b.queue.map((q) => UDEF[q].name).join('、')}（${Math.floor(b.qt)}/${UDEF[b.queue[0]].bt} 秒）`
        : '右键地面设置集结点';
    if (b.done && b.rep > 0) extra = `修理中… ` + extra;
    const lvTxt = maxLevel(d.key) > 1 ? ` <small class="lv">${b.lv} / ${maxLevel(d.key)} 级</small>` : '';
    html = `<h3>${d.name}${lvTxt}</h3><div class="sub num">${Math.ceil(b.hp)} / ${b.mhp}</div><div class="hp"><i style="width:${(f * 100).toFixed(0)}%;background:${f > 0.5 ? '#58c255' : f > 0.25 ? '#e0a83a' : '#e2452a'}"></i></div><div class="sub">${extra}</div><div class="acts">`;
    if (d.key === 'barracks' && b.done)
      for (const k of ['ranger', 'sniper']) {
        const u = UDEF[k];
        html += `<button type="button" data-train="${k}" ${G.gold < u.gold || G.wood < u.wood ? 'disabled' : ''}>${u.name}<span class="hk">（${u.hk}）</span>${costText(u)}</button>`;
      }
    const rl = b.done ? repairTargets(b) : [];
    if (rl.length) {
      const q = repairQuote(rl);
      html += `<button type="button" data-act="repair" title="${d.wall ? `修理相连的 ${q.n} 段墙` : '修复到满血'}" ${G.gold < q.gold || G.wood < q.wood ? 'class="short"' : ''}>修理${d.wall && q.n > 1 ? ` ${q.n} 段` : ''}<span class="hk">（R）</span>${costText(q)}</button>`;
    }
    const up = upgradeInfo(b);
    if (up)
      html += `<button type="button" data-act="upgrade" title="${up.tip}" ${G.gold < up.gold || G.wood < up.wood ? 'disabled' : ''}>${up.label}<span class="hk">（U）</span>${costText(up)}${up.wall ? '/段' : ''}</button>`;
    if (d.key !== 'cc')
      html += `<button type="button" data-act="demolish">拆除<span class="hk">（Del）</span></button>`;
    html += '</div>';
  } else if (units.length) {
    const cnt = {};
    let hp = 0,
      mhp = 0;
    for (const s of units) {
      cnt[s.def.name] = (cnt[s.def.name] || 0) + 1;
      hp += s.hp;
      mhp += s.def.hp;
    }
    sig = 'u' + units.length + '|' + Math.round(hp) + '|' + input.pointer.touch;
    if (sig === selSig) return;
    selSig = sig;
    const one = units.length === 1 ? units[0] : null;
    html = `<h3>${one ? one.def.name : `已选 ${units.length} 名士兵`}</h3><div class="sub">${Object.entries(cnt)
      .map(([k, v]) => `${k} ×${v}`)
      .join(
        '　',
      )}</div><div class="hp"><i style="width:${((hp / mhp) * 100).toFixed(0)}%"></i></div><div class="sub">${one ? one.def.desc : input.pointer.touch ? '长按地面：攻击移动（遇到僵尸停下射击）' : '右键地面：攻击移动（遇到僵尸停下射击）'}</div>`;
  } else {
    const dmg = damagedBuildings(),
      q = repairQuote(dmg);
    sig = 'none|' + q.n + '|' + q.gold + '|' + q.wood + '|' + input.pointer.touch;
    if (sig === selSig) return;
    selSig = sig;
    html = `<h3>尸潮孤城</h3><div class="sub">${input.pointer.touch ? '点选单位或建筑，单指拖动平移，双指缩放 / 旋转，长按地面下令。' : '左键选择单位或建筑，拖动框选士兵，右键下令。数字键 1–7 建造。'}</div>`;
    html +=
      '<div class="acts">' +
      (input.pointer.touch ? `<button type="button" data-act="allsol">选中全部士兵</button>` : '');
    if (q.n)
      html += `<button type="button" data-act="repairall" ${G.gold < q.gold || G.wood < q.wood ? 'class="short"' : ''}>全部修理 ${q.n} 处<span class="hk">（R）</span>${costText(q)}</button>`;
    html += '</div>';
  }
  el.innerHTML = html;
}
$('sel').addEventListener('click', (e) => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.train) {
    const r = trainUnit(sel.b, t.dataset.train);
    if (r) msg(r);
    selSig = '';
  }
  if (t.dataset.act === 'demolish') demolishSelected();
  if (t.dataset.act === 'repair' || t.dataset.act === 'repairall') repairSelected();
  if (t.dataset.act === 'upgrade') upgradeSelected();
  if (t.dataset.act === 'allsol') selectAllSoldiers();
  selSig = '';
  canvas.focus();
});
export function repairSelected() {
  const list =
    sel.b && sel.b.alive ? (sel.b.done ? repairTargets(sel.b) : []) : sel.units.size ? [] : damagedBuildings();
  const r = repairCmd(list);
  if (r) msg(r);
  selSig = '';
}
export function upgradeSelected() {
  if (!sel.b) return;
  const r = upgradeBuilding(sel.b);
  if (r) msg(r);
  selSig = '';
}
function selectAllSoldiers() {
  selectNone();
  for (const s of SOL) if (s.alive) sel.units.add(s);
  selSig = '';
}
export function demolishSelected() {
  const b = sel.b;
  if (!b || !b.alive || b.def.key === 'cc') return;
  const c = investedCost(b);
  G.gold += Math.floor(c.gold / 2);
  G.wood += Math.floor(c.wood / 2);
  bDestroy(b, true);
  fxDust(b.x, b.z, 14, 1.5, 0.9);
  Snd.crash();
  selectNone();
}

// minimap
const mini = $('mini'),
  mctx = mini.getContext('2d'),
  MS = mini.width / N;
const miniBase = document.createElement('canvas');
miniBase.width = miniBase.height = N;
export function miniBaseDraw() {
  const c = miniBase.getContext('2d'),
    img = c.createImageData(N, N);
  for (let i = 0; i < NN; i++) {
    const t = gBlock[i] === 1,
      k = i * 4;
    img.data[k] = t ? 16 : 34;
    img.data[k + 1] = t ? 40 : 30;
    img.data[k + 2] = t ? 22 : 24;
    img.data[k + 3] = 255;
  }
  c.putImageData(img, 0, 0);
}
let miniT = 0;
const _gc = [new V3(), new V3(), new V3(), new V3()];
function miniDraw() {
  const m = mctx;
  m.imageSmoothingEnabled = false;
  m.drawImage(miniBase, 0, 0, mini.width, mini.height);
  // territory
  m.fillStyle = 'rgba(255,170,80,0.10)';
  for (let iz = 0; iz < N; iz += 2)
    for (let ix = 0; ix < N; ix += 2) if (terrData[iz * N + ix]) m.fillRect(ix * MS, iz * MS, MS * 2, MS * 2);
  for (const b of BLD) {
    if (!b.alive) continue;
    const w = b.def.w * MS;
    m.fillStyle = b.def.wall
      ? b.def.key === 'wall'
        ? '#8a6a44'
        : '#a9a6a0'
      : b.def.key === 'cc'
        ? '#ffb347'
        : '#e6dcc6';
    m.fillRect((b.x + HALF) * MS - w / 2, (b.z + HALF) * MS - w / 2, Math.max(w, 1.5), Math.max(w, 1.5));
  }
  for (let i = 0; i < Z.n; i++) {
    if (Z.state[i] === 2) continue;
    m.fillStyle = Z.type[i] === 3 ? '#ff2a10' : Z.state[i] === 0 ? 'rgba(160,40,30,0.8)' : '#ff4a3a';
    const s = Z.type[i] === 3 ? 5 : 1.6;
    m.fillRect((Z.x[i] + HALF) * MS - s / 2, (Z.z[i] + HALF) * MS - s / 2, s, s);
  }
  m.fillStyle = '#7dff6a';
  for (const s of SOL) if (s.alive) m.fillRect((s.x + HALF) * MS - 1.2, (s.z + HALF) * MS - 1.2, 2.4, 2.4);
  // view
  const pts = [
    [0, 0],
    [innerWidth, 0],
    [innerWidth, innerHeight],
    [0, innerHeight],
  ].map(([x, y], k) => groundAt(x, y, _gc[k]));
  if (pts.every((p) => p)) {
    m.strokeStyle = 'rgba(255,255,255,0.7)';
    m.lineWidth = 1;
    m.beginPath();
    pts.forEach((p, k) => {
      const X = (clamp(p.x, -150, 150) + HALF) * MS,
        Y = (clamp(p.z, -150, 150) + HALF) * MS;
      k ? m.lineTo(X, Y) : m.moveTo(X, Y);
    });
    m.closePath();
    m.stroke();
  }
}
// screen point -> world x / z under that point of the minimap
function miniWorld(g, out) {
  const r = mini.getBoundingClientRect();
  out.x = ((g.x - r.left) / r.width) * N - HALF;
  out.z = ((g.y - r.top) / r.height) * N - HALF;
  return out;
}
const _mw = { x: 0, z: 0 };
createInput(mini, MINIMAP_BINDINGS).on({
  look: (g) => {
    miniWorld(g, _mw);
    camFocus(_mw.x, _mw.z);
  },
  order: (g) => {
    if (!sel.units.size) return;
    miniWorld(g, _mw);
    uOrder(sel.units, _mw.x, _mw.z);
    fxMarker(_mw.x, _mw.z);
  },
});

// top bar
let uiT = 0;
export function uiUpdate(dt) {
  uiT -= dt;
  miniT -= dt;
  if (miniT <= 0) {
    miniT = 0.25;
    miniDraw();
  }
  if (uiT > 0) return;
  uiT = 0.15;
  $('v-gold').textContent = Math.floor(G.gold);
  $('v-gi').textContent = '+' + G.incG;
  $('v-wood').textContent = Math.floor(G.wood);
  $('v-wi').textContent = '+' + G.incW;
  const used = popUsed();
  $('v-pop').textContent = used + '/' + G.popCap;
  const cw = $('c-wave');
  if (G.wave < WAVES) {
    const left = G.nextWave - G.time;
    $('v-wlabel').textContent = G.wave + 1 >= WAVES ? '最终波' : `第 ${G.wave + 1} 波`;
    $('v-wave').textContent = fmtT(left);
    cw.classList.toggle('alarm', left <= 30);
  } else {
    $('v-wlabel').textContent = G.bossDead ? '残余尸潮' : '最终波';
    $('v-wave').textContent = G.bossDead ? String(G.waveLeft || 0) : '尸王';
    cw.classList.toggle('alarm', !G.bossDead);
  }
  $('v-zn').textContent = ZS.live;
  $('v-kills').textContent = G.kills;
  $('b-call').disabled = G.wave >= WAVES;
  for (const key of BUILD_ORDER) {
    const el = bbEls[key];
    el.classList.toggle('poor', !canAfford(BDEF[key]));
    el.setAttribute('aria-pressed', String(place.key === key));
  }
  selPanel();
}
// speed / sound buttons
export function setSpeed(s) {
  G.speed = s;
  for (let k = 0; k < 4; k++) $('sp' + k).setAttribute('aria-pressed', String(k === s));
}
for (let k = 0; k < 4; k++)
  $('sp' + k).addEventListener('click', () => {
    setSpeed(k);
    canvas.focus();
  });
$('b-call').addEventListener('click', () => {
  callWaveNow();
  canvas.focus();
});
$('b-snd').addEventListener('click', () => {
  if (!Snd.ctx) Snd.init();
  Snd.on = !Snd.on;
  if (Snd.on) Snd.ctx.resume();
  Snd.master.gain.value = Snd.on ? 0.7 : 0;
  $('b-snd').textContent = '声音：' + (Snd.on ? '开' : '关');
  $('b-snd').setAttribute('aria-pressed', String(Snd.on));
  canvas.focus();
});
export function showEnd(win) {
  $('end').hidden = false;
  $('end-title').textContent = win ? '胜利' : '失败';
  $('end-tag').textContent = win ? '孤城屹立' : '孤城陷落';
  const m = Math.floor(G.time / 60),
    s = Math.floor(G.time % 60);
  $('end-text').textContent = win
    ? `你击败了尸王，撑过了全部 ${WAVES} 波尸潮。用时 ${m} 分 ${s} 秒，击杀 ${G.kills} 只僵尸。`
    : `指挥中心被摧毁。你撑到了第 ${G.wave} 波，用时 ${m} 分 ${s} 秒，击杀 ${G.kills} 只僵尸。`;
}
