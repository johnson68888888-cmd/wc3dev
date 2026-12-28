// The four leaders of the horde camp: how the web game holds their clips through a cast, the clips it only makes
// when it starts, and what it bends in their necks and arms on top. Used by horde.mjs and barracks.mjs.
import { createServer } from 'vite';

export const LORDS = ['F02', 'F04', 'F06', 'F08'];
/** Poses of the swing and of the cast, and of the great move where it has a clip of its own. */
export const FRAMES = { F02: [32, 64, 0], F04: [32, 40, 96], F06: [32, 44, 100], F08: [32, 40, 100] };
export const LOOKS = {
  F02: ['blow', 'ridges', 'crownfall', 'eclipse'],
  F04: ['blow', 'needles', 'tethers', 'prison'],
  F06: ['blow', 'lance', 'hoarfrost', 'abyss'],
  F08: ['blow', 'shackle', 'boils', 'jail'],
};
/** What a hit leaves in its victim, with the numbers of games/bastion3d/src/legion/combat.ts. */
export const CREED = {
  F02: { crown: { every: 3, delay: 0.65, r: 3, amount: 130 } },
  F04: { cocoon: { most: 3, time: 6, amount: 95, hold: 1.6 } },
  F06: { souls: { time: 6, r: 2.4, amount: 115 } },
  F08: { venom: { most: 3, time: 3, amount: 16 } },
};
/** The stage of the web game opens its renderer; its clocks and poses only want the table of skills. */
const quiet = {
  name: 'quiet-stage',
  enforce: 'pre',
  load(id) {
    if (!id.replaceAll('\\', '/').endsWith('/legion/stage.mjs')) return;
    return `import tracks from '../data/legion-tracks.json';
export const bossBook = Object.fromEntries(
  tracks.slice(0, 4).map((u) => [u.id, Object.fromEntries(u.moves.map((m) => [m.key, m.skill]))]));
export const sat = (x) => Math.min(1, Math.max(0, x));
export const active = [];
export const noise = (i) => { const x = Math.sin(12.762 * i + 8.91) * 18771; return x - Math.floor(x); };`;
  },
};
export const opened = () =>
  createServer({
    root: 'games/bastion3d',
    configFile: 'games/bastion3d/vite.config.ts',
    plugins: [quiet],
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: 'custom',
    logLevel: 'error',
    optimizeDeps: { noDiscovery: true },
  });
const HZ = 30;
/** Share of the clip at even moments of the move, or nothing where it is simply played through. */
export function curve(id, m, castPhase) {
  if (m.index === 5 || (m.key === 'R' && id !== 'F02')) return [];
  const n = Math.round(m.duration * HZ);
  return Array.from({ length: n + 1 }, (_, i) => +castPhase(m, (i * m.duration) / n).toFixed(4));
}

/** The two great moves whose necks and arms are bent bone by bone. */
function bends(m, great, bell, vector) {
  const kept = new Map();
  const bent = (name) => {
    const bone = m.scene.getObjectByName(name);
    if (!kept.has(bone)) kept.set(bone, bone.quaternion.clone());
    return bone;
  };
  // games/bastion3d/src/legion/silk-prison.mjs, matriarchPull
  const pull = (t) => {
    const s = great.skill;
    const spread =
      0.14 * bell(t, s.tighten - 0.21, s.tighten, s.tighten + 0.064, s.tighten + 0.39) +
      0.62 * bell(t - s.snap, -0.18, 0, 0.15, 0.67);
    for (const sign of [-1, 1]) {
      const arm = bent(`SilkArm${sign}`);
      arm.quaternion.premultiply(arm.quaternion.clone().setFromAxisAngle(vector(0, 1, 0), -sign * spread));
    }
  };
  // games/bastion3d/src/legion/boss-ultimates.mjs, wyrmPosture
  const rear = (t) => {
    const s = great.skill;
    const fan = bell(t, 0.21, 1.11, 5.43, 6.72);
    for (const [j, sign] of [0, 1, -1].entries()) {
      const [neck, head] = [bent(`Neck${sign}`), bent(`Skull${sign}`)];
      const at = s.emit + j * s.gap;
      const k = bell(t, 0.12 + j * 0.22, 1.32 + 0.24 * j, at - 0.19, at + 0.14);
      const thrust = bell(t, at - 0.27, at + 0.19, 3.63, 4.65) + bell(t, 4.75, 5.02, 5.54, 6.46);
      const recoil = 0.115 * bell(t, at, at + 0.085, at + 0.124, at + 0.31) + 0.107 * bell(t, 5.1, 5.17, 5.23, 5.48);
      const pitch = k * (j ? 0.136 : 0.075) + thrust * [0.284, -0.03, 0.093][j] + recoil;
      neck.rotateX(sign * 0.21 * fan);
      neck.rotateZ(pitch);
      head.rotateZ(-pitch * 0.45 + 0.21 * k);
      head.rotateY(sign * 0.09 * fan);
    }
  };
  return { pull, rear, kept };
}
/** What is bent on top of the clips. `dress` bends the bones after a pose is taken, `undo` puts them back. */
export async function postures(id, m, moves) {
  const server = await opened();
  const load = (f) => server.ssrLoadModule(`/src/legion/${f}.mjs`);
  const [{ bell, vector }, { castPhase }, front, { jailClip }] = [
    await load('geometry'),
    await load('timing'),
    await load('front-posture'),
    await load('execution'),
  ];
  const rig = { root: m.scene, id };
  const clip = (name) => m.animations.find((c) => c.name === name);
  const great = moves.find((k) => k.key === 'R');
  if (id === 'F08') {
    const jail = jailClip(clip('Attack'), clip('Cast'), 6.1 / m.scene.userData.rigHeight);
    jail.name = 'Finale';
    m.animations.push(jail);
  }
  const { pull, rear, kept } = bends(m, great, bell, vector);
  return {
    /** Seconds of the cast clip that the great move shows at its second `t`. */
    held: (t) => castPhase(great, t) * clip('Cast').duration,
    great,
    dress(name, t) {
      const of = { Walk: 1, Attack: 2, Swing: 2 }[name];
      if (of) front.battleAccent(rig, of, t / clip(name).duration);
      if (name === 'Finale' && id === 'F04') pull(t);
      if (name === 'Finale' && id === 'F06') rear(t);
    },
    undo() {
      front.clearAccent(rig);
      for (const [bone, q] of kept) bone.quaternion.copy(q);
      kept.clear();
    },
    close: () => server.close(),
  };
}
