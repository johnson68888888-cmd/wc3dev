// Reuse one packed battlefield for every run, including the optional real-adapter presentation pass.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bundle } from '../../../../scripts/bundle.ts';
import { settings as opt } from './options.ts';
import { describe, durations } from './timings.ts';

const file = await bundle('games/bastion3d/tools/siege/battle.ts', 'siege');
const { prepareSiege, simulate } = (await import(pathToFileURL(file).href)) as typeof import('./battle.ts');

function profile(start: ReturnType<typeof prepareSiege>, enemies: number) {
  const target = opt.reserves ? enemies : 0;
  const steps: number[] = [];
  const rounds: ReturnType<typeof durations>[] = [];
  let last: Omit<ReturnType<typeof simulate>, 'times'> | undefined;
  simulate(start.bytes, Math.min(160, opt.steps), opt.hold, target, false);
  for (let i = 0; i < opt.rounds; i++) {
    const { times, ...census } = simulate(start.bytes, opt.steps, opt.hold, target, opt.replay && i === 0);
    if (last && JSON.stringify(census) !== JSON.stringify(last))
      throw Error(`Repeated battle changed: ${last.hash} vs ${census.hash}`);
    console.log(
      `  ${i + 1}. ${describe(times)} | ${census.totalEvents} events, ${census.end.kills} kills, ${census.hash}`,
    );
    last = census;
    rounds.push(durations(times));
    for (const t of times) steps.push(t);
  }
  if (!last) throw Error('No samples');
  const totals = durations(steps);
  console.log(
    `  ${last.clips.length} clips, ${last.guns.length} mechanical, ${last.spells.length} magic, ` +
      `${last.defences} allied shots, ${last.events.fortContact ?? 0} hostile contacts, ` +
      `${last.minActive} min active, ${last.reserves} reserves`,
  );
  return { totals, rounds, ...last, steps };
}

mkdirSync(dirname(opt.json), { recursive: true });
const reports: object[] = [];
for (const { name, layout } of opt.scenes) {
  const start = prepareSiege(layout);
  console.log(name, start.start, 'at', start.simHz, 'Hz');
  const simulation = profile(start, layout.enemies);
  const gpu = opt.gpu ? await (await import('./webgpu.ts')).display(start, layout, name) : undefined;
  const { bytes, ...initial } = start;
  reports.push({ name, initial, simulation, gpu });
  writeFileSync(opt.json, JSON.stringify({ node: process.version, options: opt, reports }, null, 2));
}
console.log(`Saved ${opt.json}`);
