// The page's reading glasses: her state in words, wounds as numbers, and with 调试 the reach of the running move.

import { ARENA } from '../../calamity/arena.ts';
import type { Calamity } from '../../calamity/calamity.ts';
import { FallenEmperor } from '../../calamity/eclipse.ts';
import { quillLane } from '../../calamity/eclipse-acts.ts';
import { floorY, LENS, worldX, worldZ } from '../../calamity/lens.ts';
import { PACTS, TOLLS } from '../../calamity/marks.ts';
import { Matriarch } from '../../calamity/matriarch.ts';
import { HUNTERS } from '../../calamity/roll.ts';
import { laneOf } from '../../calamity/sun-acts.ts';
import { PaleWidow } from '../../calamity/widow.ts';
import { showerAt } from '../../calamity/widow-acts.ts';
import { LANCE, PUPPETS, RIP, SWARM } from '../../data/calamity-crimson.ts';
import { CLEAVE, FACETS, NIGHT_RIFT, QUILLS, STAR_STEP, SUNDER } from '../../data/calamity-eclipse.ts';
import { CAGE, CLAP, DECREE, RAKE, TOLL, UPROOT } from '../../data/calamity-emperor.ts';
import { BITE, BURROW, HUNGER, JAWS, SIPHON, SWEEP } from '../../data/calamity-matriarch.ts';
import { BLADES, FLASH, PYRE, REAP, SEVEN } from '../../data/calamity-sun.ts';
import { WALTZ } from '../../data/calamity-waltz.ts';
import { BAT_SWAP, BLOOD_PACT, SHOWER, TALONS, VIGIL } from '../../data/calamity-widow.ts';
import { toScreen } from '../../render/camera.ts';

const tell = (n: number): string => Math.round(n).toLocaleString('zh-CN');
const WORDS: Record<string, string> = {
  Idle: '待机',
  Alert: '警戒',
  Walk: '移动',
  Under: '地下',
  Dive: '穿城潜袭·钻地',
  Breach: '穿城潜袭·破土',
  Hurt: '受击',
  Stagger: '被打断',
  Birth: '出场',
  Death: '死亡',
  Shroud: '觉醒·焚身',
  Arise: '觉醒·拔剑',
  Redden: '觉醒·玫瑰合苞',
  Unfurl: '觉醒·血翼加冕',
};
export class Ledger {
  reach = false;
  private readonly sheet = document.createElement('canvas');
  private readonly pen = this.sheet.getContext('2d') as CanvasRenderingContext2D;
  constructor(root: HTMLElement) {
    this.sheet.className = 'lab-sheet';
    root.prepend(this.sheet);
  }
  draw(): void {
    const { sheet, pen } = this;
    if (sheet.width !== innerWidth || sheet.height !== innerHeight)
      Object.assign(sheet, { width: innerWidth, height: innerHeight });
    else pen.clearRect(0, 0, sheet.width, sheet.height);
    const [m] = HUNTERS;
    if (!m) return;
    this.numbers();
    this.words(m);
    if (this.reach) this.reaches(m);
  }
  private words(m: Calamity): void {
    const { pen } = this;
    pen.textAlign = 'left';
    pen.font = '15px "Microsoft YaHei"';
    pen.fillStyle = '#ead9c4';
    const now = WORDS[m.clip] ?? m.nature.moves[m.clip]?.name ?? '';
    pen.fillText(`累计伤害 ${tell(ARENA.dealt)}　击杀 ${ARENA.felled}　回血 ${tell(ARENA.healed)}`, 24, 84);
    pen.fillText(`${now}　${moodOf(m)}`, 24, 108);
    if (!this.reach) return;
    const waits = Object.entries(m.nature.moves)
      .filter(([, d]) => d.wait)
      .map(([k, d]) => `${d.name} ${m.waits(k) > 0 ? m.waits(k).toFixed(0) : '就绪'}`);
    pen.fillText(`冷却　${waits.join('　')}`, 24, 132);
    const { seconds, hits = [] } = m.buried ? { seconds: BURROW.under } : m.clipOf();
    pen.fillText(`第 ${m.t.toFixed(2)} / ${seconds} 秒　命中 ${hits.join('、') || '无'}`, 24, 156);
  }
  private numbers(): void {
    const { pen } = this;
    pen.textAlign = 'center';
    pen.font = 'bold 17px "Microsoft YaHei"';
    for (const o of ARENA.omens) {
      const a = ARENA.time - o.at;
      if (o.kind !== 'hit' || a > 0.9 || o.size < 1) continue;
      const [x, y, d] = toScreen(worldX(o.x), o.y * LENS.k + a * 1.6, worldZ(o.z));
      if (d > 1) continue;
      pen.fillStyle = `rgba(255, 196, 92, ${1 - a / 0.9})`;
      pen.fillText(tell(o.size), x, y);
    }
  }
  private reaches(m: Calamity): void {
    if (m instanceof FallenEmperor) this.cuts(m);
    else if (m instanceof Matriarch) this.jaws(m);
    else if (m instanceof PaleWidow) this.wings(m);
    else this.hands(m);
  }
  private cuts(m: FallenEmperor): void {
    const { clip, x, z, yaw } = m;
    if (m.awake) this.suns(m);
    else if (clip === 'Cleave') this.fan(m, 0, CLEAVE.reach, CLEAVE.fan);
    else if (clip === 'Rift') this.strip(x, z, yaw, NIGHT_RIFT.from, NIGHT_RIFT.to, NIGHT_RIFT.half);
    else if (clip === 'Starfall') this.arc(m.aim.x, m.aim.z, STAR_STEP.r, 0, 7);
    else if (clip === 'Quills')
      for (let i = 0; i < QUILLS.each * 2; i++) {
        const { turn, far } = quillLane(0, i);
        this.strip(x, z, yaw + turn, 4, far, QUILLS.half);
      }
    else if (clip === 'Sunder') {
      this.strip(x, z, yaw, SUNDER.from, SUNDER.to, SUNDER.half);
      this.strip(x, z, yaw, SUNDER.from, SUNDER.to, SUNDER.wide);
    }
  }
  private suns(m: FallenEmperor): void {
    const { clip, x, z, yaw, aim } = m;
    if (clip === 'Reap') this.strip(x, z, yaw, REAP.from, REAP.to, REAP.half);
    else if (clip === 'Pyre')
      for (const turn of PYRE.turns)
        this.strip(x, z, yaw + turn, PYRE.from + PYRE.hop - PYRE.r, PYRE.from + PYRE.hop * PYRE.hops + PYRE.r, PYRE.r);
    else if (clip === 'Flash') this.arc(aim.x, aim.z, FLASH.r, 0, 7);
    else if (clip === 'Blades') this.arc(aim.x, aim.z, BLADES.r + 1, 0, 7);
    else if (clip === 'Seven') {
      this.strip(aim.x, aim.z, yaw, -SEVEN.deep, SEVEN.deep, SEVEN.wide);
      for (let i = 0; i < SEVEN.strikes.length; i++) {
        const lane = laneOf({ ...aim, yaw }, i);
        this.strip(lane.x, lane.z, lane.turn, 0, SEVEN.long, SEVEN.half);
      }
    }
  }
  private wings(m: PaleWidow): void {
    const { clip, x, z, yaw, aim, left } = m;
    if (clip === 'Talons') this.fan(m, 0, TALONS.reach, TALONS.fan);
    else if (clip === 'Shower') for (const i of [0, 1, 2]) this.arc(...showerAt(m, i), SHOWER.r, 0, 7);
    else if (clip === 'Swap') this.arc(left.x, left.z, BAT_SWAP.r, 0, 7);
    else if (clip === 'Banquet') this.arc(aim.x, aim.z, m.awake ? WALTZ.r : VIGIL.r, 0, 7);
    else if (clip === 'Rip') {
      this.fan(m, 0, RIP.reach, RIP.fan);
      this.strip(x, z, yaw, 0, RIP.long, RIP.half);
    } else if (clip === 'Lance') {
      this.strip(x, z, yaw, 3, Math.hypot(aim.x - x, aim.z - z), LANCE.half);
      this.arc(aim.x, aim.z, LANCE.r, 0, 7);
    } else if (clip === 'Swarm') this.strip(left.x, left.z, yaw, 0, SWARM.long, SWARM.half);
    else if (clip === 'Puppets') this.fan(m, 0, PUPPETS.reach, PUPPETS.fan);
  }
  private hands(m: Calamity): void {
    const { clip } = m;
    const [x, , z] = m.spot([0, 0, -RAKE.side]);
    if (clip === 'Decree')
      for (const at of m.clipOf().at ?? []) {
        const [px, , pz] = m.spot(at);
        this.arc(px, pz, DECREE.r, 0, 7);
      }
    else if (clip === 'Rake') this.strip(x, z, m.yaw, RAKE.near, RAKE.far, RAKE.half);
    else if (clip === 'Knell') this.strip(m.x, m.z, m.yaw, CLAP.from, CLAP.to, CLAP.half);
    else if (clip === 'Cage') this.arc(m.aim.x, m.aim.z, CAGE.r, 0, 7);
    else if (clip === 'Uproot') this.strip(m.aim.x, m.aim.z, m.yaw, -UPROOT.long, UPROOT.long, UPROOT.wide);
  }
  private strip(x: number, z: number, yaw: number, from: number, to: number, half: number): void {
    const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
    const corners = [
      [from, -half],
      [to, -half],
      [to, half],
      [from, half],
    ];
    this.line(corners.map(([a, b]) => [x + s * a + c * b, z + c * a - s * b]));
  }
  private jaws(m: Matriarch): void {
    const { clip } = m;
    if (clip === 'Bite') this.fan(m, BITE.from, BITE.reach, BITE.fan);
    else if (clip === 'Siphon') this.fan(m, BITE.from, SIPHON.reach, SIPHON.fan);
    else if (clip === 'Sweep') this.fan(m, 0, SWEEP.r, Math.PI - SWEEP.dead, Math.PI);
    else if (clip === 'Devour') {
      this.arc(m.aim.x, m.aim.z, JAWS.r, 0, 7);
      this.arc(m.aim.x, m.aim.z, JAWS.throat, 0, 7);
    } else if (clip === 'Dive' || clip === 'Under') this.arc(m.aim.x, m.aim.z, BURROW.r, 0, 7);
  }
  private fan(m: Calamity, from: number, r: number, half: number, turn = 0): void {
    const [x, , z] = m.spot([from, 0, 0]);
    this.arc(x, z, r, m.yaw + turn - half, m.yaw + turn + half);
  }
  private arc(x: number, z: number, r: number, from: number, to: number): void {
    const rim = Array.from({ length: 61 }, (_, k) => {
      const a = from + ((to - from) * k) / 60;
      return [x + Math.sin(a) * r, z + Math.cos(a) * r];
    });
    this.line(to - from > 6.3 ? rim : [[x, z], ...rim]);
  }
  private line(points: readonly number[][]): void {
    const { pen } = this;
    pen.beginPath();
    for (const [x, z] of points) {
      const [sx, sy, d] = toScreen(worldX(x), floorY(x, z) * LENS.k + 0.1, worldZ(z));
      if (d > 1) return;
      pen.lineTo(sx, sy);
    }
    pen.closePath();
    pen.lineWidth = 2;
    pen.strokeStyle = '#ff9a5c';
    pen.stroke();
  }
}
/** What its passive has gathered. */
function moodOf(m: Calamity): string {
  if (m instanceof FallenEmperor) return `缺光 ${m.facets} / ${FACETS.full}`;
  if (m instanceof PaleWidow) return courtOf(m);
  if (!(m instanceof Matriarch)) return `听骨 ${TOLLS.all().filter((k) => k.n === TOLL.full).length} 人已满`;
  return m.frenzy > 0 ? `饥渊狂暴 ${m.frenzy.toFixed(1)} 秒` : `饥饿 ${m.hunger} / ${HUNGER.full}`;
}
function courtOf(m: PaleWidow): string {
  const full = PACTS.all().filter((k) => k.n === BLOOD_PACT.full).length;
  return `血契 ${full} 人已满　随从 ${m.retinue.servants.filter((s) => !s.down).length}`;
}
