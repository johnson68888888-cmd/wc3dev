// The lab's reading glasses: hit areas, the clock of the running move with its hit frames, damage, healing and states,
// all taken from the match's own records. Drawn on a canvas over the picture; off, the page shows the plain game.
import { beat, COURT, courtClip, TIDE, WHALE } from '../../data/tide.ts';
import { toScreen } from '../../render/camera.ts';
import { type Cast, type Member, type Splash, TIDES } from '../../tide/court.ts';
import { fromCast } from '../../tide/lane.ts';
import { actOf } from '../../tide/step.ts';
import { wallAt } from '../../tide/waters.ts';

const WORDS: Partial<Record<Splash['kind'], string>> = { stun: '眩晕', sunder: '破甲', block: '吸收' };
const INK: Partial<Record<Splash['kind'], string>> = {
  hit: '#ffd9a0',
  heal: '#7dffb0',
  stun: '#ffe45c',
  sunder: '#ff7a7a',
  mark: '#7defff',
  block: '#9fd4ff',
};

export class Readout {
  on = false;
  private readonly sheet = document.createElement('canvas');
  private readonly pen = this.sheet.getContext('2d') as CanvasRenderingContext2D;
  constructor(root: HTMLElement) {
    this.sheet.className = 'lab-sheet';
    root.prepend(this.sheet);
  }
  draw(actor: Member | undefined): void {
    const { sheet, pen } = this;
    if (sheet.width !== innerWidth || sheet.height !== innerHeight)
      Object.assign(sheet, { width: innerWidth, height: innerHeight });
    else pen.clearRect(0, 0, sheet.width, sheet.height);
    if (!this.on) return;
    for (const c of TIDES.casts) if (c.end < 0) this.area(c);
    if (actor && !actor.dead) {
      this.reach(actor);
      this.clock(actor);
    }
    for (const e of TIDES.splashes) this.word(e);
    for (const [key, m] of TIDES.marks) if (key) this.label(m.n);
  }
  private label(n: number): void {
    this.pen.fillStyle = '#7defff';
    this.pen.font = '15px "Microsoft YaHei"';
    this.pen.textAlign = 'left';
    this.pen.fillText(`潮印 ${n} / ${TIDE.crown.full}`, 24, 150);
  }
  /** Closed line through world points. */
  private line(points: readonly (readonly [number, number])[], ink: string, fill = false): void {
    const { pen } = this;
    pen.beginPath();
    for (const [x, z] of points) {
      const [sx, sy, d] = toScreen(x, 0.08, z);
      if (d > 1) return;
      pen.lineTo(sx, sy);
    }
    pen.closePath();
    pen.lineWidth = 2;
    pen.strokeStyle = ink;
    pen.stroke();
    if (fill) {
      pen.fillStyle = `${ink}26`;
      pen.fill();
    }
  }
  private disc(x: number, z: number, r: number, ink: string): void {
    this.line(
      Array.from({ length: 48 }, (_, k) => [x + Math.cos(k * 0.1309) * r, z + Math.sin(k * 0.1309) * r] as const),
      ink,
      true,
    );
  }
  private strip(c: Cast, a0: number, a1: number, half: number, ink: string): void {
    const at = (a: number, b: number): [number, number] => {
      const [x, , z] = fromCast(c, a, b);
      return [x, z];
    };
    this.line([at(a0, -half), at(a1, -half), at(a1, half), at(a0, half)], ink, true);
  }
  private area(c: Cast): void {
    const red = '#ff5b4a';
    if (c.kind === 'mine') this.disc(c.x, c.z, TIDE.mines.r, red);
    else if (c.kind === 'eddy') this.disc(c.x, c.z, TIDE.eddy.r, red);
    else if (c.kind === 'backflow') this.disc(c.x, c.z, TIDE.crown.r, red);
    else if (c.kind === 'spill') this.disc(c.x, c.z, TIDE.veil.r, red);
    else if (c.kind === 'walls') {
      const { length, half } = TIDE.walls;
      this.strip(c, -length / 2, length / 2, half, red);
      const gap = Math.max(0.2, wallAt(c.t));
      this.strip(c, -length / 2, length / 2, gap, '#7defff');
    } else if (c.kind === 'slam') {
      const { ahead, length, fan } = TIDE.slam;
      const reach = ahead + length;
      this.line(
        Array.from({ length: 14 }, (_, k) => {
          if (!k) return [c.x, c.z] as const;
          const a = ((k - 1) / 12 - 0.5) * 2 * fan;
          const [x, , z] = fromCast(c, Math.cos(a) * reach, Math.sin(a) * reach);
          return [x, z] as const;
        }),
        red,
        true,
      );
    } else if (c.kind === 'depths') {
      const { from, to, half, slapAt, slapR } = TIDE.depths;
      const w = c.t - beat('QE', 'Ultimate');
      if (w < WHALE.bite) this.strip(c, from, to, half, red);
      const [x, , z] = fromCast(c, slapAt, 0);
      if (w > WHALE.lunge && w < WHALE.slap) this.disc(x, z, slapR, red);
    } else if (c.kind !== 'mend' && c.kind !== 'arc') this.disc(c.x, c.z, 0.7, '#7defff');
  }
  private reach(m: Member): void {
    this.disc(m.s.x, m.s.z, (m.move ? actOf(m, m.move) : COURT[m.id].blow).range, '#c9b98a');
  }
  private clock(m: Member): void {
    if (!m.move) return;
    const { pen } = this;
    const { seconds, hits = [] } = courtClip(m.id, m.clip);
    const [x, y, w] = [24, 100, 330];
    pen.fillStyle = '#0009';
    pen.fillRect(x - 10, y - 30, w + 20, 58);
    pen.fillStyle = '#6b5a3a';
    pen.fillRect(x, y, w, 8);
    pen.fillStyle = '#e8c477';
    pen.fillRect(x, y, w * Math.min(1, m.t / seconds), 8);
    for (const h of hits) {
      pen.fillStyle = m.t >= h ? '#ff5b4a' : '#fff';
      pen.fillRect(x + (h / seconds) * w - 1.5, y - 5, 3, 18);
    }
    pen.font = '14px "Microsoft YaHei"';
    pen.textAlign = 'left';
    pen.fillStyle = '#f0dfba';
    const blows = hits.map((h) => h.toFixed(2)).join('、') || '无';
    pen.fillText(`${actOf(m, m.move).name}  ${m.t.toFixed(2)} / ${seconds.toFixed(2)} 秒   命中帧 ${blows}`, x, y - 11);
  }
  private word(e: Splash): void {
    const a = TIDES.time - e.at;
    const ink = INK[e.kind];
    if (!ink || a > 1.1) return;
    const [x, y, d] = toScreen(e.x, 1.9 + (e.kind === 'stun' ? 0.7 : 0) + a * 1.4, e.z);
    if (d > 1) return;
    const { pen } = this;
    const text =
      e.kind === 'hit'
        ? `-${Math.round(e.n)}`
        : e.kind === 'heal'
          ? `+${Math.round(e.n)}`
          : e.kind === 'mark'
            ? `潮印 ${e.n}`
            : (WORDS[e.kind] ?? '');
    pen.globalAlpha = Math.min(1, (1.1 - a) * 2);
    pen.font = '600 17px "Microsoft YaHei"';
    pen.textAlign = 'center';
    pen.lineWidth = 4;
    pen.strokeStyle = '#000b';
    pen.strokeText(text, x, y);
    pen.fillStyle = ink;
    pen.fillText(text, x, y);
    pen.globalAlpha = 1;
  }
}
