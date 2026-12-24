// The page's reading glasses over the arcane court: totals of the round, notes on who is on the stage, where blows
// land.
import { REALM } from '../../arcane/realm.ts';
import { MAGES } from '../../arcane/roster.ts';
import { SPIRES } from '../../arcane/spires.ts';
import { MAGE_MOVES, mageClip } from '../../data/arcane.ts';
import { SPIRE } from '../../data/arcane-lab.ts';
import { toScreen } from '../../render/camera.ts';
import { WAR } from '../../sky/war.ts';

const tell = (n: number): string => Math.round(n).toLocaleString('zh-CN');
export class CourtLedger {
  on = true;
  /** Circles where a blow has just landed, reach of the towers, the hit clock. */
  marks = false;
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
    if (this.marks) this.judge();
    if (!this.on || !(MAGES.length || SPIRES.length)) return;
    pen.textAlign = 'left';
    pen.font = '15px "Microsoft YaHei"';
    pen.fillStyle = '#e3dcf7';
    const mended = WAR.mended > 1 ? `　治疗 ${tell(WAR.mended)}` : '';
    pen.fillText(`累计伤害 ${tell(WAR.dealt)}　击杀 ${WAR.felled}${mended}`, 24, 84);
    const note = this.note();
    if (note) pen.fillText(note, 24, 108);
  }
  private note(): string {
    const [m] = MAGES;
    if (m && MAGES.length < 4) {
      const move = MAGE_MOVES[m.id].find((k) => k.clip === m.clip);
      return `${m.kin.name}${move ? `「${move.name}」：${move.note}` : ''}`;
    }
    return !m && SPIRES.length === 1 ? SPIRE[SPIRES[0].id].note : '';
  }
  private judge(): void {
    const { pen } = this;
    for (const s of SPIRES) this.circle(s.x, s.z, SPIRE[s.id].range, '#8f7bff');
    for (const s of REALM.signs) {
      const age = REALM.time - s.at;
      if (age >= 0 && age < 0.4 && s.size > 1) this.circle(s.x, s.z, s.size, '#ff7a5c');
    }
    const [m] = MAGES;
    const { hits } = m ? mageClip(m.id, m.clip) : {};
    if (!m || !hits) return;
    pen.font = '15px "Microsoft YaHei"';
    pen.fillStyle = hits.some((h) => m.t >= h && m.t < h + 0.12) ? '#ff7a5c' : '#e3dcf7';
    pen.fillText(`${m.clip} ${m.t.toFixed(2)} 秒　命中 ${hits.map((h) => h.toFixed(2)).join(' / ')}`, 24, 132);
  }
  private circle(x: number, z: number, r: number, hue: string): void {
    const { pen } = this;
    if (!r) return;
    pen.beginPath();
    for (let k = 0; k <= 60; k++) {
      const a = (k / 60) * 6.2832;
      const [sx, sy, d] = toScreen(x + Math.cos(a) * r, 0.1, z + Math.sin(a) * r);
      if (d > 1) return;
      pen.lineTo(sx, sy);
    }
    pen.lineWidth = 2;
    pen.strokeStyle = hue;
    pen.stroke();
  }
}
