// Full-faction hero, release ticks, target selection and shipped joint anchors.
import { AnimationMixer, Box3, SkinnedMesh, Vector3 } from 'three/webgpu';
import { expect, test } from 'vitest';
import { CANTICLE, FATHER, HYMN_LENGTH, KNELL, KNELL_WORDS, LAMENTS, poseBeat, VERSES } from '../data/father.ts';
import { ZRANK } from '../data/zombies.ts';
import { freshGame, openGround } from '../dev/test-fixtures.ts';
import {
  CROWN_FRAME,
  FATHER_CLIPS,
  FATHER_RUBY,
  FATHER_SOCKETS,
  fatherClip,
  readFather,
} from '../render/father-pose.ts';
import { bakeSkin } from '../render/skin-palette.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { E, EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { loadTestRig } from '../units/rig-fixture.ts';
import { solIndex } from '../units/soldier-grid.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { fatherAttack, spawnFather } from './father.ts';
import { zUpdate } from './zombie-step.ts';
import { Z, ZSTATE, zWake } from './zombies.ts';

const dt = 1 / SIM_HZ;
function group() {
  freshGame(true);
  openGround(30, 20, 14);
  const i = spawnFather(30, 20);
  zWake(i, false);
  const s = uSpawn('ranger', 30, 28);
  s.hp = 100000;
  return { i, s };
}

test('one sleeping Father at the full faction hive, none in classic', () => {
  const ranks = () => Array.from(Z.rank.subarray(0, Z.n));
  newGame(1, 3);
  expect(ranks()).not.toContain(ZRANK.father);
  newGame(2.2, 3);
  expect(ranks().filter((r) => r === ZRANK.father)).toHaveLength(1);
  expect(Z.state[ranks().indexOf(ZRANK.father)]).toBe(ZSTATE.dormant);
});

test('the anticipation and follow-through hold each preserve the contact key and never play backwards', () => {
  for (const { key } of LAMENTS) {
    const sample = (t: number) => poseBeat(key, t);
    expect(sample(0)).toBe(0);
    expect(sample(FATHER.contact)).toBe(FATHER.contact);
    expect(sample(1)).toBeCloseTo(1);
    let held = 0;
    for (let j = 1; j <= 100; j++) {
      const delta = sample(j / 100) - sample((j - 1) / 100);
      expect(delta).toBeGreaterThanOrEqual(0);
      if (j < 55 && delta === 0) held++;
    }
    expect(held).toBeGreaterThanOrEqual(4);
  }
});

test('two whole cycles release exactly on their damage ticks', () => {
  const { i, s } = group();
  const hits: number[][] = [];
  const warnings: number[][] = [];
  for (let j = 1; j <= Math.round(2 * HYMN_LENGTH * SIM_HZ); j++) {
    EV.clear();
    const before = s.hp;
    fatherAttack(i, dt, s);
    let count = 0;
    for (let k = 0; k < EV.n; k++) {
      if (EV.kind[k] === E.knellWindup) warnings.push([j, EV.v[k]]);
      if (EV.kind[k] === E.fatherStrike) {
        hits.push([j, EV.id[k]]);
        expect(EV.z[k]).toBe(s.z);
        count++;
      }
    }
    expect(count).toBe(before > s.hp ? 1 : 0);
  }
  expect(warnings.map((w) => w[1])).toEqual([0, 1, 0, 1]);
  for (const [i, [j]] of warnings.entries()) {
    const at = i % 2 ? KNELL.start : KNELL_WORDS;
    expect(Math.abs(j * dt - Math.floor(i / 2) * HYMN_LENGTH - at)).toBeLessThanOrEqual(dt + 1e-5);
  }
  expect(hits).toEqual(
    [0, 1].flatMap((cycle) => VERSES.map((v) => [Math.ceil((cycle * HYMN_LENGTH + v.hit) * SIM_HZ), v.skill.key])),
  );
});

test('corridor, siphon and knell use distinct areas, and only real damage heals', () => {
  const { i, s } = group();
  const row = uSpawn('ranger', 30.7, 23.8);
  const near = uSpawn('ranger', 32, 28);
  const edge = uSpawn('ranger', 33.5, 28);
  const outside = uSpawn('ranger', 34.2, 28);
  const cast = (k: number) => {
    const v = VERSES.find((x) => x.skill.key === k);
    if (!v) throw Error('missing verse');
    Z.mt[i] = v.hit - dt / 2;
    fatherAttack(i, dt, s);
  };
  cast(CANTICLE.ribs);
  expect(row.hp).toBeLessThan(row.def.hp);
  expect(near.hp).toBe(near.def.hp);
  Z.hp[i] = 100;
  const hp = s.hp + near.hp;
  cast(CANTICLE.harvest);
  expect(near.hp).toBeLessThan(near.def.hp);
  expect(Z.hp[i]).toBeCloseTo(100 + Math.min(FATHER.drainCap, (hp - s.hp - near.hp) * FATHER.drain));
  expect(edge.hp).toBe(edge.def.hp);
  cast(CANTICLE.knell);
  expect(edge.hp).toBeLessThan(edge.def.hp);
  expect(outside.hp).toBe(outside.def.hp);
});
test('windup keeps the target when another unit runs closer and stun breaks the cast', () => {
  const { i, s } = group();
  Z.think[i] = 0;
  solIndex();
  zUpdate(dt);
  expect(SOL[Z.tgt[i]]).toBe(s);
  uSpawn('ranger', 30, 24);
  solIndex();
  Z.think[i] = 0;
  zUpdate(dt);
  expect(SOL[Z.tgt[i]]).toBe(s);
  Z.stun[i] = 1;
  zUpdate(dt);
  expect(Z.mode[i]).toBe(ANIM.idle);
  expect(s.hp).toBe(100000);
});
test('seven metres to the tips of his wings, at the hive and as the last boss alike', async () => {
  const { scene } = await loadTestRig('horde-hero');
  const { min, max } = new Box3().setFromObject(scene, true);
  expect((max.y - min.y) * FATHER.scale).toBeCloseTo(7, 1);
  freshGame(true);
  openGround(30, 20, 14);
  for (const last of [false, true]) expect(Z.sc[spawnFather(30, 20, last)]).toBeCloseTo(FATHER.scale);
});

test('the clock rides behind both wing roots throughout a turn and every live animation', async () => {
  const { scene, animations } = await loadTestRig('horde-hero');
  const mesh = scene.children[0];
  if (!(mesh instanceof SkinnedMesh)) throw Error('Missing hero skin');
  const tex = bakeSkin(scene, mesh.skeleton, animations);
  for (const [mode, clip] of FATHER_CLIPS.entries()) {
    if (clip === 'Die') continue;
    for (const u of [0, 0.25, 0.41, FATHER.contact, 0.88, 1]) {
      for (const yaw of [0, Math.PI / 2, -2.7]) {
        const size = FATHER.scale;
        readFather(mode, u, 3, 1, -5, yaw, size);
        const right = FATHER_SOCKETS[3];
        const left = FATHER_SOCKETS[4];
        const middle = left.clone().lerp(right, 0.5);
        const back = new Vector3(CROWN_FRAME.x - middle.x, 0, CROWN_FRAME.z - middle.z);
        const facing = new Vector3(Math.sin(CROWN_FRAME.yaw), 0, Math.cos(CROWN_FRAME.yaw));
        const head = FATHER_SOCKETS[5].clone().sub(middle);
        expect(head.dot(facing)).toBeGreaterThan(back.dot(facing));
        expect(back.dot(facing)).toBeCloseTo(-size * FATHER.crown.back, 6);
        expect(back.dot(left.clone().sub(right))).toBeCloseTo(0, 6);
        expect(back.dot(new Vector3(Math.sin(yaw), 0, Math.cos(yaw)))).toBeLessThan(0);
        expect(CROWN_FRAME.y - middle.y).toBeCloseTo(size * FATHER.crown.rise, 6);
        expect(CROWN_FRAME.r).toBeCloseTo(size * FATHER.crown.radius, 6);
      }
    }
  }
  tex.dispose();
});

// Barycentric sample of the ruby's central red texel on the shipped mesh, independent of the effect's socket.
function rubyOnMesh(mesh: SkinnedMesh): Vector3 {
  const point = new Vector3();
  const v = new Vector3();
  for (const [vertex, weight] of [
    [3278, 0.62117],
    [6734, 0.3331],
    [3279, 0.04573],
  ]) {
    v.fromBufferAttribute(mesh.geometry.getAttribute('position'), vertex);
    point.addScaledVector(mesh.applyBoneTransform(vertex, v).applyMatrix4(mesh.matrixWorld), weight);
  }
  return point;
}

test('each spell samples the hands, wings and ruby from its own shipped clip', async () => {
  const { scene, animations } = await loadTestRig('horde-hero');
  const mesh = scene.children[0];
  if (!(mesh instanceof SkinnedMesh)) throw Error('Missing hero skin');
  const tex = bakeSkin(scene, mesh.skeleton, animations);
  expect(tex.image.height).toBe(7 * mesh.skeleton.bones.length * 3);
  const mixer = new AnimationMixer(scene);
  const names = ['RightHandIndex1', 'LeftHandIndex1', 'Chest', 'WingR', 'WingL', 'Head'];
  const joints = names.map((name) => {
    const b = mesh.skeleton.getBoneByName(name);
    if (!b) throw Error(name);
    return b;
  });
  const poses = new Set<string>();
  for (const skill of LAMENTS) {
    const clip = animations.find((c) => c.name === skill.clip);
    if (!clip) throw Error(skill.clip);
    mixer.clipAction(clip).play();
    for (const p of [0, 0.25, 0.412, FATHER.contact, 0.8]) {
      mixer.setTime(p * clip.duration);
      scene.updateMatrixWorld(true);
      readFather(fatherClip(skill.key), p, 0, 0, 0, 0, 1);
      expect(FATHER_RUBY.distanceTo(rubyOnMesh(mesh))).toBeLessThan(0.003);
      for (const [n, b] of joints.entries()) {
        expect(FATHER_SOCKETS[n].distanceTo(b.getWorldPosition(new Vector3()))).toBeLessThan(0.002);
      }
      if (p === FATHER.contact)
        poses.add(
          FATHER_SOCKETS[0]
            .toArray()
            .map((x) => x.toFixed(2))
            .join(','),
        );
    }
    mixer.stopAllAction();
  }
  expect(poses.size).toBe(4);
  tex.dispose();
});

function handVertices(mesh: SkinnedMesh, left: boolean): number[] {
  const { skinIndex, skinWeight } = mesh.geometry.attributes;
  const names = left ? ['WristL', 'LeftHandIndex1'] : ['WristR', 'RightHandIndex1'];
  const hand: number[] = [];
  for (let i = 0; i < skinIndex.count; i++) {
    let influence = 0;
    for (let j = 0; j < 4; j++) {
      const joint = mesh.skeleton.bones[skinIndex.getComponent(i, j)];
      if (names.includes(joint.name)) influence += skinWeight.getComponent(i, j);
    }
    if (influence > 0.55) hand.push(i);
  }
  return hand;
}

test('Harvest keeps both claws apart in front of the ruby through the gather and return', async () => {
  const { scene, animations } = await loadTestRig('horde-hero');
  const mesh = scene.children[0];
  const clip = animations.find((c) => c.name === 'Harvest');
  if (!(mesh instanceof SkinnedMesh) || !clip) throw Error('Missing Harvest skin or clip');
  const hands = [handVertices(mesh, false), handVertices(mesh, true)];
  const mixer = new AnimationMixer(scene);
  mixer.clipAction(clip).play();
  const p = new Vector3();
  const frames = 2 * (Math.max(...clip.tracks.map((track) => track.times.length)) - 1);
  expect(frames).toBeGreaterThanOrEqual(40);
  for (const [side, indices] of hands.entries()) {
    expect(indices.length).toBeGreaterThan(300);
    let gap = Number.POSITIVE_INFINITY;
    let clearance = Number.POSITIVE_INFINITY;
    let nearest = Number.POSITIVE_INFINITY;
    for (let i = 0; i <= frames; i++) {
      mixer.setTime((clip.duration * i) / frames);
      scene.updateMatrixWorld(true);
      const ruby = rubyOnMesh(mesh);
      for (const id of indices) {
        p.fromBufferAttribute(mesh.geometry.getAttribute('position'), id);
        mesh.applyBoneTransform(id, p).applyMatrix4(mesh.matrixWorld).sub(ruby);
        gap = Math.min(gap, p.x * (2 * side - 1));
        if (Math.abs(p.x) < 0.22) clearance = Math.min(clearance, p.z);
        nearest = Math.min(nearest, p.length());
      }
    }
    expect(gap).toBeGreaterThan(0.05);
    expect(clearance).toBeGreaterThan(0.04);
    expect(nearest).toBeLessThan(0.3);
  }
});
