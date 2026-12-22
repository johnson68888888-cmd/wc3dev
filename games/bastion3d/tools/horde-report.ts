// Standalone timeline from a normal scripted match. Called only when HORDE_WATCH is set in the observation test.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Horde } from '../src/ai/faction-state.ts';
import type { Product } from '../src/ai/horde-industry-state.ts';
import { discipline, helper } from '../src/ai/horde-orders.ts';
import { HORDE_F as H, horde } from '../src/ai/horde-state.ts';
import { BLD } from '../src/buildings/buildings.ts';
import { BRANCHES, DISCIPLINES, HELPERS } from '../src/data/horde-industry.ts';
import { HOST } from '../src/data/legion.ts';
import type { playGame } from '../src/dev/playtest.ts';
import { G, wallet } from '../src/sim/game-state.ts';
import { Z, zRowOf } from '../src/zombies/zombies.ts';

function product(k: Product) {
  if (discipline(k)) return DISCIPLINES[k].name;
  if (helper(k)) return HELPERS[k].name;
  return HOST.find((o) => o.site === k)?.name ?? k;
}
export function observation(r: Horde['industry'], peak: number, roles: string[]): string {
  const w = wallet(H);
  const key = (s: string) => HOST.find((o) => o.id === s)?.name ?? s;
  const who = BRANCHES.map((b) => HOST.find((o) => o.site === b.temple)?.name);
  const live = r.live.flatMap((id, k) => (id ? [`${who[k]} ${Math.ceil(Z.hp[zRowOf(id, -1)])} HP`] : []));
  const sites = BLD.filter((b) => b.f === H && b.alive);
  const buildings = sites.map(
    (b) => `${b.def.name} (${Math.round(b.x)}, ${Math.round(b.z)})${b.done ? '' : ' 施工中'} · ${Math.ceil(b.hp)} HP`,
  );
  const pct = (start: number, end: number) => Math.min(100, Math.floor((100 * (G.time - start)) / (end - start)));
  const jobs = r.jobs.map(
    (o) => `${BLD[o.site].def.name} → ${product(o.product)} ${pct(o.start, o.end)}%${o.retry ? ' 等待出口' : ''}`,
  );
  const order =
    { return: '回防', guard: '保护培育', rally: '集结', raid: '袭击资源点', attack: '进攻' }[r.order] ?? '发展';
  return JSON.stringify({
    time: Math.round(G.time),
    wave: G.wave,
    funds: [w.essence, w.bone, w.soul],
    buildings,
    jobs,
    plan: `${who[r.route]} · ${r.selected}`,
    order,
    seen: r.reports.length,
    scores: r.scores,
    counts: Z.n,
    tech: r.tech.map((k) => DISCIPLINES[k].name),
    peak,
    live,
    roles: roles.map(key),
    aides: r.helpers.map((a) => HELPERS[a.job].name),
    deaths: r.dead,
    attack: horde()?.picks,
  });
}
function reportSuffix() {
  const size = process.env.HORDE_WALL
    ? '-wall'
    : process.env.HORDE_MAP
      ? '-preset'
      : process.env.HORDE_LUSH
        ? '-512'
        : '';
  return size;
}
export function writeTimeline(rows: string[], result: ReturnType<typeof playGame>): void {
  const folder = resolve('shots/horde-rts');
  mkdirSync(folder, { recursive: true });
  const size = reportSuffix();
  const label = `${G.diff}-${result.seed}${size}${process.env.HORDE_RICH ? '-rich' : ''}`;
  const out = resolve(folder, `${label}.html`);
  const heading =
    '难度倍率 ' +
    G.diff +
    '　种子 ' +
    result.seed +
    '　' +
    (process.env.HORDE_WALL
      ? '城墙防线'
      : process.env.HORDE_MAP
        ? '预设地图'
        : process.env.HORDE_LUSH
          ? '512 密林'
          : '默认地图') +
    (process.env.HORDE_RICH ? '　人类加成' : '') +
    '　' +
    result.time +
    ' 秒　' +
    (result.end === 'won' ? '人类胜利' : result.end === 'lost' ? '尸潮胜利' : '超时');
  const data = `[${rows.join(',')}]`.replaceAll('<', '\\u003c');
  writeFileSync(out, template.replace('HEADING', heading).replace('SNAPSHOTS', data));
  console.log(out);
}
const template = `<!doctype html><html lang="zh"><meta charset=utf-8><title>尸潮孤城 · 战役复盘</title>
<style>
body{margin:4vh auto;background:#111415;color:#d7d3ca;max-width:1050px;font:16px/1.7 system-ui;padding:0 22px}
h1,h2,strong{color:#f3cf90}h2{font-size:18px;border-top:1px solid #484033;padding-top:12px;margin-bottom:4px}
button{background:#362e25;border:1px solid #876;color:#fed8a0;padding:6px 13px;cursor:pointer}
nav{display:flex;align-items:center;gap:16px;position:sticky;top:0;background:#111415;padding:14px 0}
input{flex:1;accent-color:#eac184}section{display:grid;grid-template-columns:1fr 1fr;gap:5px 30px}
#funds{font-size:20px;color:#c5e2ae}#buildings{columns:3}small{color:#aca28d}
@media(max-width:750px){section{display:block}#buildings{columns:2}}</style>
<h1>尸潮孤城　<span style="font-weight:400">战役复盘</span></h1><small>HEADING</small>
<nav><button id="play">播放</button><input type="range" min="0" value="0" id="seek"><strong id="at"></strong></nav>
<div id="funds"></div><section id="grid"></section><h2>在场建筑</h2><div id="buildings"></div>
<script>
const frames=SNAPSHOTS;
const el=id=>document.getElementById(id),bar=el('seek');bar.max=frames.length-1;
function show(){
 const f=frames[+bar.value];
 el('at').textContent=f.time+' 秒　 第 '+f.wave+' 波';
 el('funds').textContent='腐肉 '+f.funds[0]+'　 骨质 '+f.funds[1]+'　 灵魂 '+f.funds[2]+'　 全图尸群 '+f.counts;
 const grid=el('grid');grid.replaceChildren();
 const group=(name,values)=>{const d=document.createElement('div'),h=document.createElement('h2');
 h.textContent=name;d.append(h,values.join(' ／ ')||'—');grid.append(d)};
 group('当前行动',[f.order,f.plan,'已侦察 '+f.seen+' 座建筑']);
 group('正在生产或研究',f.jobs);
 group('已完成科技',f.tech);
 group('在场首领 · 同时存活峰值 '+f.peak,f.live);
 group('四条路线评分 · 王庭、圣殿、大墓、地牢',f.scores);
 group('功能兵',f.aides);
 group('已出场军团',f.roles);
 group('首领阵亡次数 · 同上顺序',f.deaths);
 el('buildings').replaceChildren(...f.buildings.map(s=>{
 const e=document.createElement('div');e.textContent=s;return e}));
}
bar.oninput=show;
let timer;el('play').onclick=()=>{if(timer){clearInterval(timer);timer=0;el('play').textContent='播放';return}
 if(+bar.value===frames.length-1)bar.value=0;
 el('play').textContent='暂停';timer=setInterval(()=>{bar.value=+bar.value+1;show();
 if(+bar.value===frames.length-1)el('play').click()},400)};
bar.value=Math.max(0,frames.findIndex(f=>f.live.length>0));show();
</script></html>`;
