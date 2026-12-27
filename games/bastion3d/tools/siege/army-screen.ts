// Count the coloured bodies, health bars and selected rings at the exact opening coordinates.
// A repeated mercenary has a separate weapon mesh. Only one row per body counts towards the formation.
import type { Page } from '@playwright/test';
import type { InstancedBufferGeometry, InstancedMesh, Mesh, Object3D, SkinnedMesh } from 'three/webgpu';

type ArmyScreen = {
  alive: number;
  field: number;
  submitted: number;
  visible: number;
  bars: number;
  rings: number;
  selected: number;
};

function deployed() {
  const d = window.__dbg;
  const v = d.camera.position.clone();
  const result = { alive: 0, field: 0, submitted: 0, visible: 0, bars: 0, rings: 0, selected: 0 };
  const coords = new Map<string, number>();
  const field = new Set<string>();
  const key = (x: number, z: number) => `${Math.fround(x)}/${Math.fround(z)}`;
  for (const s of d.SOL) {
    if (!s.alive) continue;
    result.alive++;
    if (d.sel.units.has(s)) result.selected++;
    const k = key(s.x, s.z);
    coords.set(k, (coords.get(k) ?? 0) + 1);
    v.set(s.x, 1, s.z).project(d.camera);
    if (Math.abs(v.x) > 0.95 || v.y < -0.37 || v.y > 0.7 || Math.abs(v.z) > 1) continue;
    result.field++;
    field.add(k);
  }
  const body = new Map(coords);
  const bar = new Map(coords);
  const ring = new Map(coords);
  function take(kind: 'submitted' | 'bars' | 'rings', x: number, z: number) {
    const map = kind === 'submitted' ? body : kind === 'bars' ? bar : ring;
    const k = key(x, z);
    const n = map.get(k) ?? 0;
    if (!n) return;
    map.set(k, n - 1);
    if (kind === 'submitted' && field.has(k)) result.visible++;
    result[kind]++;
  }
  return { take, result };
}

function inspectArmy({ take, result }: ReturnType<typeof deployed>): ArmyScreen {
  const d = window.__dbg;
  const solos = new Set<Object3D>();
  function markRings(mark: InstancedMesh) {
    if (!mark.isInstancedMesh || mark.geometry.type !== 'RingGeometry' || mark.renderOrder !== 3) return;
    const a = mark.instanceMatrix.array;
    for (let i = 0; i < mark.count; i++) take('rings', a[i * 16 + 12], a[i * 16 + 14]);
  }
  function solo(o: Object3D) {
    let root = o;
    while (root.parent && root.parent !== d.scene) root = root.parent;
    solos.add(root);
  }
  function check(o: Object3D) {
    if (!(o.layers.mask & 1)) return;
    if ((o as SkinnedMesh).isSkinnedMesh) solo(o);
    const g = (o as Mesh<InstancedBufferGeometry>).geometry;
    if (!g || g.indirect) return;
    const at = g.attributes.aBar ?? g.attributes.aXf;
    markRings(o as InstancedMesh);
    if (!at) return;
    const kind = g.attributes.aBar ? 'bars' : 'submitted';
    for (let i = 0; i < g.instanceCount; i++) take(kind, at.getX(i), at.getZ(i));
  }
  d.scene.traverseVisible(check);
  for (const o of solos) take('submitted', o.position.x, o.position.z);
  return result;
}

// Diagnostic control. Hide only the matched body, rigid weapon and shadow groups after the normal opening audit.
// Keep animation, instance production, effects, health bars and selection work in both runs.
function muteCrowds() {
  const d = window.__dbg;
  const key = (x: number, z: number) => `${Math.fround(x)}/${Math.fround(z)}`;
  const soldiers = new Set(d.SOL.filter((s) => s.alive).map((s) => key(s.x, s.z)));
  const groups = new Set<Object3D>();
  d.scene.traverseVisible((o) => {
    const g = (o as Mesh<InstancedBufferGeometry>).geometry;
    if (!g || !(o.layers.mask & 1) || g.indirect || !g.instanceCount) return;
    const at = g.attributes.aXf;
    if (!at || !soldiers.has(key(at.getX(0), at.getZ(0)))) return;
    if (!o.parent || o.parent === d.scene) throw Error('Expected a dedicated crowd group');
    for (let i = 1; i < g.instanceCount; i++) {
      if (!soldiers.has(key(at.getX(i), at.getZ(i)))) throw Error('Mixed crowd group');
    }
    groups.add(o.parent);
  });
  for (const group of groups) group.visible = false;
  return groups.size;
}

type Control = { groups: number; visible: ArmyScreen };
export async function hideSoldiers(page: Page, opening: ArmyScreen): Promise<Control> {
  const groups = await page.evaluate(muteCrowds);
  await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
  const visible = await countArmy(page);
  if (!groups || visible.submitted > opening.submitted * 0.01) throw Error(`Unmuted soldiers: ${visible.submitted}`);
  if (visible.bars !== opening.bars || visible.rings !== opening.rings) throw Error('Lost bars or rings');
  console.log('  Model control', groups, 'hidden groups', visible);
  return { groups, visible };
}

export async function countArmy(page: Page): Promise<ArmyScreen> {
  const army = await page.evaluateHandle(deployed);
  try {
    return await page.evaluate(inspectArmy, army);
  } finally {
    await army.dispose();
  }
}
