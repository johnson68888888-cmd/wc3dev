// The page's reading glasses: ranges on the ground and what the round has done so far.

import { UNIT } from '../../data/sky-units.ts';
import { TOWER } from '../../data/sky-war.ts';
import { toScreen } from '../../render/camera.ts';
import { FIGHTERS } from '../../sky/decoy.ts';
import { TOWERS } from '../../sky/forge.ts';
import { WAR } from '../../sky/war.ts';
import { YARD } from '../../sky/yard.ts';

const tell = (n: number): string => Math.round(n).toLocaleString('zh-CN');
export class Tally {
  on = true;
  /** Draws the reach of every tower. */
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
    if (this.reach) for (const w of TOWERS) this.circle(w.x, w.z, TOWER[w.id].range);
    if (!this.on) return;
    if (!TOWERS.length && !FIGHTERS.length) return;
    pen.textAlign = 'left';
    pen.font = '15px "Microsoft YaHei"';
    pen.fillStyle = '#d8e6f5';
    const mended = WAR.mended > 1 ? `　修复 ${tell(WAR.mended)}` : '';
    pen.fillText(`累计伤害 ${tell(WAR.dealt)}　击杀 ${WAR.felled}${mended}`, 24, 84);
    if (TOWERS.length === 1) pen.fillText(TOWER[TOWERS[0].id].note, 24, 108);
    const f = FIGHTERS[0];
    if (!f || FIGHTERS.length > 2 || YARD.works.length) return;
    const { blow, skill, note } = UNIT[f.id];
    pen.fillText(`普攻「${blow}」　技能「${skill}」：${note}`, 24, 108);
  }
  private circle(x: number, z: number, r: number): void {
    const { pen } = this;
    pen.beginPath();
    for (let k = 0; k <= 72; k++) {
      const a = (k / 72) * 6.2832;
      const [sx, sy, d] = toScreen(x + Math.cos(a) * r, 0.1, z + Math.sin(a) * r);
      if (d > 1) return;
      pen.lineTo(sx, sy);
    }
    pen.lineWidth = 2;
    pen.strokeStyle = '#6fc4ff';
    pen.stroke();
  }
}
