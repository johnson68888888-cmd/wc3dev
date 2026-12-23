// The page's reading glasses: her state in words, wounds as numbers, and with 调试 the reach of the running move.
import { ARENA } from '../../calamity/arena.ts';
import { HUNTERS, type Matriarch } from '../../calamity/matriarch.ts';
import {
  BITE,
  BURROW,
  HUNGER,
  JAWS,
  MATRIARCH_MOVES,
  type MatriarchMove,
  matriarchClip,
  SIPHON,
  SWEEP,
} from '../../data/calamity-matriarch.ts';
import { toScreen } from '../../render/camera.ts';
import { groundY } from '../../world/heights.ts';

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
  Death: '死亡',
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
  private words(m: Matriarch): void {
    const { pen } = this;
    pen.textAlign = 'left';
    pen.font = '15px "Microsoft YaHei"';
    pen.fillStyle = '#ead9c4';
    const now = WORDS[m.clip] ?? MATRIARCH_MOVES[m.clip as MatriarchMove]?.name ?? '';
    pen.fillText(`累计伤害 ${tell(ARENA.dealt)}　击杀 ${ARENA.felled}　回血 ${tell(ARENA.healed)}`, 24, 84);
    const hunger = m.frenzy > 0 ? `饥渊狂暴 ${m.frenzy.toFixed(1)} 秒` : `饥饿 ${m.hunger} / ${HUNGER.full}`;
    pen.fillText(`${now}　${hunger}`, 24, 108);
    if (!this.reach) return;
    const waits = (Object.entries(MATRIARCH_MOVES) as [MatriarchMove, { name: string; wait: number }][])
      .filter(([, d]) => d.wait)
      .map(([k, d]) => `${d.name} ${m.waits(k) > 0 ? m.waits(k).toFixed(0) : '就绪'}`);
    pen.fillText(`冷却　${waits.join('　')}`, 24, 132);
    const { seconds, hits = [] } = m.buried ? { seconds: BURROW.under } : matriarchClip(m.clip);
    pen.fillText(`第 ${m.t.toFixed(2)} / ${seconds} 秒　命中 ${hits.join('、') || '无'}`, 24, 156);
  }
  private numbers(): void {
    const { pen } = this;
    pen.textAlign = 'center';
    pen.font = 'bold 17px "Microsoft YaHei"';
    for (const o of ARENA.omens) {
      const a = ARENA.time - o.at;
      if (o.kind !== 'hit' || a > 0.9 || o.size < 1) continue;
      const [x, y, d] = toScreen(o.x, o.y + a * 1.6, o.z);
      if (d > 1) continue;
      pen.fillStyle = `rgba(255, 196, 92, ${1 - a / 0.9})`;
      pen.fillText(tell(o.size), x, y);
    }
  }
  private reaches(m: Matriarch): void {
    const { clip } = m;
    if (clip === 'Bite') this.fan(m, BITE.from, BITE.reach, BITE.fan);
    else if (clip === 'Siphon') this.fan(m, BITE.from, SIPHON.reach, SIPHON.fan);
    else if (clip === 'Sweep') this.fan(m, 0, SWEEP.r, Math.PI - SWEEP.dead, Math.PI);
    else if (clip === 'Devour') {
      this.arc(m.aim.x, m.aim.z, JAWS.r, 0, 7);
      this.arc(m.aim.x, m.aim.z, JAWS.throat, 0, 7);
    } else if (clip === 'Dive' || clip === 'Under') this.arc(m.aim.x, m.aim.z, BURROW.r, 0, 7);
  }
  private fan(m: Matriarch, from: number, r: number, half: number, turn = 0): void {
    const [x, , z] = m.spot([from, 0, 0]);
    this.arc(x, z, r, m.yaw + turn - half, m.yaw + turn + half);
  }
  private arc(x: number, z: number, r: number, from: number, to: number): void {
    const { pen } = this;
    pen.beginPath();
    const whole = to - from > 6.3;
    if (!whole) pen.moveTo(...(toScreen(x, groundY(x, z) + 0.1, z).slice(0, 2) as [number, number]));
    for (let k = 0; k <= 60; k++) {
      const a = from + ((to - from) * k) / 60;
      const [px, pz] = [x + Math.sin(a) * r, z + Math.cos(a) * r];
      const [sx, sy, d] = toScreen(px, groundY(px, pz) + 0.1, pz);
      if (d > 1) return;
      pen.lineTo(sx, sy);
    }
    if (!whole) pen.closePath();
    pen.lineWidth = 2;
    pen.strokeStyle = '#ff9a5c';
    pen.stroke();
  }
}
