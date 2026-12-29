// Is the working tree slower than another commit? Builds both on this machine and plays the same battles in turns, so
// a slow or busy machine slows both sides. Usage: node native/bastion/tools/speed.mjs <commit> [rounds]
// SPEED_OLD names a folder with the program and the data of that commit, made earlier by the same compiler. It saves
// building them again.
import { execFileSync } from 'node:child_process';
import {
  appendFileSync,
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

/** A scene fails above this share of the old time. The same code differs from itself by up to 1.2%. */
const LIMIT = 1.1;
const NAMES = { mass: '1.4 万单位混战', lords: '1.4 万单位加五位灾厄', campaign: '带基地的战役，第 3 到第 4 波' };
const [base, rounds = '6'] = process.argv.slice(2);
if (!base) throw Error('Name the commit to compare with');
/** Both sides share the compiled libraries. */
const target = path.resolve('native/bastion/target');
const env = { ...process.env, CARGO_TARGET_DIR: target };
const run = (cwd, cmd, args) => execFileSync(cmd, args, { cwd, env, stdio: ['ignore', 'inherit', 'inherit'] });
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();

const program = process.platform === 'win32' ? 'speed.exe' : 'speed';
const kits = path.join(target, 'speed');
/** Makes the data and the program of one side. The program moves out of the way of the other side's. */
function build(root, side) {
  run(root, 'node', ['native/bastion/tools/fixtures.mjs']);
  run(`${root}/native/bastion`, 'cargo', [
    'build',
    '--release',
    '--locked',
    '-p',
    'bastion_core',
    '--example',
    'speed',
  ]);
  mkdirSync(`${kits}/${side}`, { recursive: true });
  copyFileSync(`${target}/release/examples/${program}`, `${kits}/${side}/${program}`);
}
function play(folder, cwd) {
  const text = execFileSync(path.join(folder, program), { cwd, encoding: 'utf8', maxBuffer: 1 << 26 });
  return text.trim().split('\n').map(JSON.parse);
}
/** Every round plays the same steps, so the fastest time of a step is the one nothing disturbed. */
function best(plays, scene) {
  const rows = plays.map((all) => all.find((s) => s.scene === scene).steps);
  const steps = rows[0].map((_, i) => Math.min(...rows.map((row) => row[i])));
  return steps.reduce((a, b) => a + b, 0) / steps.length / 1e6;
}

const sha = git('rev-parse', '--verify', `${base}^{commit}`);
/** Both sides are measured by today's ruler, whatever the older commit had. */
const RULER = [
  'native/bastion/examples/speed.rs',
  'native/bastion/tools/fixtures.mjs',
  'experiments/godot-siege/encounter.mjs',
];
function buildOld() {
  const root = path.join(mkdtempSync(path.join(tmpdir(), 'speed-')), 'old');
  git('worktree', 'add', '--detach', root, sha);
  try {
    for (const file of RULER) copyFileSync(file, `${root}/${file}`);
    run(root, 'npm', ['ci', '--no-audit', '--no-fund']);
    rmSync(`${kits}/old`, { recursive: true, force: true });
    build(root, 'old');
    cpSync(`${root}/native/bastion/out/data`, `${kits}/old/out/data`, { recursive: true });
  } finally {
    if (existsSync(root)) git('worktree', 'remove', '--force', root);
  }
}
const kept = process.env.SPEED_OLD;
if (!kept) buildOld();
build('.', 'now');
const old = path.resolve(kept || `${kits}/old`);
const plays = { old: [], now: [] };
for (let i = 0; i < Number(rounds); i++)
  for (const side of i % 2 ? ['now', 'old'] : ['old', 'now'])
    plays[side].push(side === 'old' ? play(old, old) : play(`${kits}/now`, 'native/bastion'));
const fought = (side, scene) => plays[side][0].find((s) => s.scene === scene).kills;
const rows = Object.keys(NAMES).map((scene) => {
  const [was, is] = [best(plays.old, scene), best(plays.now, scene)];
  return { scene, was, is, ratio: is / was, same: fought('old', scene) === fought('now', scene) };
});
const slow = rows.filter((r) => r.ratio > LIMIT);
const percent = (r) => `${r.ratio >= 1 ? '+' : ''}${((r.ratio - 1) * 100).toFixed(1)}%`;
const line = (r) => {
  const cells = [NAMES[r.scene], `${r.was.toFixed(3)} ms`, `${r.is.toFixed(3)} ms`];
  cells.push(percent(r) + (slow.includes(r) ? ' ❌' : ''), r.same ? '相同' : '规则变了，打法不同');
  return `| ${cells.join(' | ')} |`;
};
const report = [
  `### Godot 版战斗耗时，对比 ${sha.slice(0, 8)}（${git('log', '-1', '--format=%s', sha)}）`,
  '| 场面 | 原来每步 | 现在每步 | 变化 | 战况 |',
  '|---|---|---|---|---|',
  ...rows.map(line),
  '',
  slow.length ? `变慢超过 ${Math.round((LIMIT - 1) * 100)}%，算失败。` : '没有明显变慢。',
].join('\n');
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${report}\n`);
if (process.env.SPEED_JSON) writeFileSync(process.env.SPEED_JSON, JSON.stringify({ sha, rows, plays }));
for (const r of slow) console.log(`::error::${NAMES[r.scene]} 每步慢了 ${percent(r)}`);
if (slow.length && process.env.SPEED_ACCEPT !== 'true') process.exitCode = 1;
