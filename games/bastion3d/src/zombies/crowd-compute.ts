// Fan one snapshot out to three model levels and the shadow, health and contact passes.
// The GPU renders freshly interpolated positions on camera-only frames without another full upload.
import type { Crowd } from '@wc3dev/figure';
import { computeDevice, type DrawSample, IndirectDraws } from '@wc3dev/render';
import { NO_DRAW } from '../app/env.ts';
import { PREFS } from '../app/prefs.ts';
import { CROWD_LOOKS, crowdVariant, ZVAR_COMMON } from '../data/crowd-variants.ts';
import { MAX_MAP_EDGE } from '../data/map.ts';
import { Z_TRACK_ID, Z_TRACKS } from '../data/motion/tracks.ts';
import { CORPSE_SINK, CROWD_LOD, ZOMBIE_VIEW as V } from '../data/view.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { crowdOverlays } from '../fx/bars.ts';
import { writeSides } from '../render/in-view.ts';
import { renderer } from '../render/render.ts';
import { G } from '../sim/game-state.ts';
import { N } from '../world/grid.ts';
import { gCorner } from '../world/heights.ts';
import { visionVer, zHiddenByFogFast } from '../world/vision.ts';
import { type CrowdKernel, crowdKernel } from './crowd-dispatch.ts';
import { CrowdSource, MEMBER_FLOATS, zombieStyle } from './crowd-source.ts';
import { MAXZ, Z } from './zombies.ts';

interface Frame {
  fog: boolean;
  a: number;
  lag: number;
  near2: number;
  mass2: number;
  cx: number;
  cy2: number;
  cz: number;
}
const ATTRS = ['aXf', 'aAnim', 'aTint', 'aBlend'];
const FAMILIES = ZVAR_COMMON.reduce((a, b) => a + b, 0);
const DRAWS = 4;
const STRIDE = 64; // uniform offsets aligned to 256 bytes
const BARS = FAMILIES * DRAWS;
const DISCS = BARS + 1;

class CrowdCompute {
  private readonly device: GPUDevice;
  private readonly kernel: CrowdKernel;
  private readonly uniform: GPUBuffer;
  private readonly input: GPUBuffer;
  private readonly heights: GPUBuffer;
  private readonly params = new Float32Array(FAMILIES * STRIDE);
  private readonly families: { source: CrowdSource; bind: GPUBindGroup }[] = [];
  private readonly sources: CrowdSource[][] = ZVAR_COMMON.map(() => []);
  private readonly draws = new IndirectDraws(renderer, DISCS + 1);
  private lastMap?: Float32Array;
  private match?: typeof G.map;
  private step = -1;
  private n = -1;
  private vision = -1;
  private bars = '';
  private fog = false;
  active = false;
  candidates = 0;
  writes = 0;
  frames = 0;

  constructor(device: GPUDevice, kernel: CrowdKernel) {
    this.device = device;
    this.kernel = kernel;
    const usage = GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST;
    this.input = device.createBuffer({ size: MAXZ * MEMBER_FLOATS * 4, usage });
    this.heights = device.createBuffer({ size: (MAX_MAP_EDGE + 1) ** 2 * 4, usage });
    this.uniform = device.createBuffer({
      size: this.params.byteLength,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
  }

  install(near: Crowd[][], far: Crowd[][], dense: (Crowd | undefined)[][]): void {
    for (let t = 0; t < ZVAR_COMMON.length; t++) {
      for (let v = 0; v < ZVAR_COMMON[t]; v++) {
        const key = CROWD_LOOKS[t][v];
        const first = this.draws.add(`${key}/near`, near[t][v].mesh, ATTRS, MAXZ);
        const proxy = near[t][v].caster;
        const mass = dense[t][v];
        if (!proxy || !mass) throw Error(`Incomplete crowd levels: ${key}`);
        this.draws.add(`${key}/shadow`, proxy, ATTRS, MAXZ, first);
        this.draws.add(`${key}/far`, far[t][v].mesh, ATTRS, MAXZ);
        this.draws.add(`${key}/dense`, mass.mesh, ATTRS, MAXZ);
      }
    }
    this.draws.add('bars', crowdOverlays.hpMesh, ['aBar', 'aFill'], MAXZ);
    this.draws.add('discs', crowdOverlays.blobMesh, ['aBlob'], MAXZ);
    for (let t = 0; t < ZVAR_COMMON.length; t++) for (let v = 0; v < ZVAR_COMMON[t]; v++) this.attach(t, v);
  }

  private attach(type: number, v: number): void {
    const family = this.families.length;
    const first = family * DRAWS;
    const u = family * STRIDE;
    const track = Z_TRACK_ID[type][v];
    const sink = type === ZTYPE.fat ? CORPSE_SINK.fat : 0;
    this.params.set([zombieStyle(type, 0), 1 / Z_TRACKS[track].seconds, sink, track], u + 24);
    this.params.set([V.barY[type], V.barW[type], 2 * ZT[type].rad * V.blob, first, 0, 0, BARS, DISCS], u + 28);
    const d = this.draws;
    const bind = this.kernel.bind({
      view: { buffer: this.uniform, offset: u * 4, size: STRIDE * 4 },
      members: { buffer: this.input },
      heights: { buffer: this.heights },
      near: { buffer: d.output(first) },
      far: { buffer: d.output(first + 2) },
      dense: { buffer: d.output(first + 3) },
      bars: { buffer: d.output(BARS) },
      discs: { buffer: d.output(DISCS) },
      draws: { buffer: d.commands },
    });
    const source = new CrowdSource();
    this.sources[type][v] = source;
    this.families.push({ source, bind });
  }

  private refresh(fog: boolean): void {
    if (this.lastMap !== gCorner || this.match !== G.map) {
      this.match = G.map;
      this.device.queue.writeBuffer(this.heights, 0, gCorner);
      this.lastMap = gCorner;
    } else if (
      this.step === G.step &&
      this.n === Z.n &&
      this.fog === fog &&
      (!fog || this.vision === visionVer) &&
      this.bars === PREFS.hpBars
    )
      return;
    this.step = G.step;
    this.n = Z.n;
    this.vision = visionVer;
    this.bars = PREFS.hpBars;
    this.fog = fog;
    for (const f of this.families) f.source.n = 0;
    for (let i = 0; i < Z.n; i++) {
      const type = Z.type[i];
      if (type === ZTYPE.boss || Z.rank[i] || Z.host[i] || Z.duty[i] || (fog && zHiddenByFogFast(i))) continue;
      this.sources[type][crowdVariant(type, 0, Z.vr[i])].push(i);
    }
    let base = 0;
    for (const f of this.families) base = f.source.write(this.device.queue, this.input, base);
    this.candidates = base;
    this.writes++;
  }

  private view(v: Frame, j: number): void {
    const u = j * STRIDE;
    const p = this.params;
    const src = this.families[j].source;
    writeSides(p, u);
    p[u + 16] = v.cx;
    p[u + 17] = v.cy2;
    p[u + 18] = v.cz;
    p[u + 19] = v.near2;
    p[u + 20] = Math.min(1e12, v.mass2);
    p[u + 21] = v.a;
    p[u + 22] = v.lag;
    p[u + 23] = N;
    p[u + 32] = src.base;
    p[u + 33] = src.n;
    const b = j * DRAWS;
    const close = src.n > 0 && p[u + 17] <= p[u + 19];
    this.draws.show(b, close);
    this.draws.show(b + 1, close);
    this.draws.show(b + 2, src.n > 0 && p[u + 17] <= p[u + 20]);
    this.draws.show(b + 3, src.n > 0 && Number.isFinite(v.mass2));
  }

  hide(): void {
    if (!this.active) return;
    this.active = false;
    this.step = -1;
    this.draws.hide();
  }

  render(v: Frame): void {
    this.refresh(v.fog);
    if (!this.candidates) {
      this.draws.hide();
      this.active = true;
      return;
    }
    this.active = true;
    this.frames++;
    for (let j = 0; j < this.families.length; j++) this.view(v, j);
    this.draws.show(BARS, PREFS.hpBars !== 'hero');
    this.draws.show(DISCS, true);
    this.draws.begin();
    this.device.queue.writeBuffer(this.uniform, 0, this.params);
    const encoder = this.device.createCommandEncoder();
    const pass = encoder.beginComputePass();
    pass.setPipeline(this.kernel.pipeline);
    for (const f of this.families) {
      if (!f.source.n) continue;
      pass.setBindGroup(0, f.bind);
      pass.dispatchWorkgroups(Math.ceil(f.source.n / 64));
    }
    pass.end();
    this.device.queue.submit([encoder.finish()]);
  }

  account(): void {
    if (!this.active || !this.candidates) return;
    this.draws.account(renderer.info.render);
    this.draws.count();
  }

  async inspect(): Promise<DrawSample[]> {
    return this.active && this.candidates ? this.draws.inspect() : [];
  }
}

let gpu: CrowdCompute | undefined;
let mode: 'auto' | 'gpu' | 'cpu' = 'auto';
let pending: (() => Promise<void>) | undefined;
/** Leave both the pipeline and the per-variant buffers out of small games. Keep the ordinary
 *  drawing path live until the compute pipeline and every output stream are ready together. */
export function stageCulling(near: Crowd[][], far: Crowd[][], dense: (Crowd | undefined)[][]): void {
  const device = computeDevice(renderer);
  if (!device || NO_DRAW) return;
  pending = async () => {
    pending = undefined;
    const next = new CrowdCompute(device, await crowdKernel(renderer, device));
    next.install(near, far, dense);
    gpu = next;
  };
}

export function cullCrowd(v: Frame): boolean {
  if (!gpu) {
    if (pending && (mode === 'gpu' || (mode === 'auto' && Z.n >= CROWD_LOD.prepare))) void pending();
    return false;
  }
  if (!gCorner.length || mode === 'cpu' || (mode === 'auto' && Z.n < CROWD_LOD.compute)) {
    gpu.hide();
    return false;
  }
  gpu.render(v);
  return true;
}
export const accountCrowd = (): void => gpu?.account();

export const crowdProbe = {
  get mode() {
    return mode;
  },
  configure(choice: typeof mode) {
    mode = choice;
    if (mode === 'gpu') void pending?.();
    gpu?.hide();
  },
  info: () => ({
    mode,
    ready: !!gpu,
    active: !!gpu?.active,
    candidates: gpu?.active ? gpu.candidates : 0,
    frames: gpu?.frames ?? 0,
    writes: gpu?.writes ?? 0,
  }),
  inspect: async () => gpu?.inspect() ?? [],
};
