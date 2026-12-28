// Native boundaries that can be checked from a clean checkout without Godot or a terrain bake.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const root = 'native/bastion/';
const read = (path: string): string => readFileSync(root + path, 'utf8').replaceAll('\r', '');
const paths = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--', root], {
  encoding: 'utf8',
})
  .trim()
  .split('\n')
  .map((p) => p.slice(root.length))
  .filter((p) => /\.(rs|gd)$/.test(p));
const core = paths.filter((p) => p.startsWith('src/'));
const code = new Map(paths.map((p) => [p, read(p)]));
const testFile = /\/(?:\w*_?tests|tests|checks|games|traits|smith|traces)\.rs$/;
function violations(files: string[], rule: RegExp): string[] {
  return files.flatMap((file) => {
    const s = code.get(file) ?? '';
    const at = s.search(rule);
    return at < 0 ? [] : [`${file}:${s.slice(0, at).split('\n').length}  ${s.slice(at, at + 76).split('\n')[0]}`];
  });
}
function dependencies(): Set<string> {
  const names = new Map<string, string[]>();
  for (const pkg of read('Cargo.lock').split('[[package]]').slice(1)) {
    const name = pkg.match(/name = "([^"]+)"/)?.[1] ?? '';
    const direct = [...pkg.matchAll(/^ "([^" ]+)/gm)].map((x) => x[1]);
    names.set(name, [...(names.get(name) ?? []), ...direct]);
  }
  const seen = new Set<string>(['bastion_core']);
  for (const name of seen) for (const dep of names.get(name) ?? []) seen.add(dep);
  return seen;
}

test('the simulation and its transitive dependencies stay engine free', () => {
  const graph = dependencies();
  expect(graph.has('serde')).toBe(true);
  expect([...graph].filter((n) => /godot|gdext|bastion_native/i.test(n))).toEqual([]);
  expect(violations(core, /\bgodot\s*::|\buse\s+godot\b/i)).toEqual([]);
  expect(read('Cargo.toml')).not.toMatch(/\bgodot\b/i);
  expect(read('bridge/Cargo.toml')).toMatch(/\bgodot\b/);
});

const literalKind = new RegExp(
  [
    /\b(?:u|unit|actor|b|site|building|troop|units\[\w+\]|sites\[\w+\])\.k/.source +
      /(?:\.index\(\))?\s*(?:[!<>=]+|in\s*\[)\s*\d/.source,
    /\b(?:UnitKind|Building|DamageKind|ArmorKind)(?:::at)?\s*\(\s*\d/.source,
    /\b(?:rules|r|catalog)\.(?:units|buildings|designs)\s*\[\s*\d/.source,
    /\.spawn\s*\([^,]+,\s*(?:[^,]+,\s*)?\d+\s*,|\.check_site\(\s*\d/.source,
    /\b(?:SOLDIERS|HEROES|LORDS|WALKERS)\s*\[\s*\d/.source,
    /\b(?:ENEMY|KING)\s*(?::\s*\w+\s*)?=\s*\d/.source,
  ].join('|'),
);
test('kind references in rules, tests and the Godot client have names', () => {
  expect(violations(paths, literalKind)).toEqual([]);
  for (const example of [
    'u.k == 5',
    'b.k!=12',
    'sim.spawn(r, 13, p, true)',
    's.spawn(r, owner, 6, p, false)',
    'r.units[9]',
    'catalog.buildings[0]',
    'const KING: usize = 14',
    'UnitKind::at(19)',
  ]) {
    expect(example).toMatch(literalKind);
  }
  // A position in a live unit list is independent of the actor's kind.
  expect('g.s.units[0].k == UnitKind::RANGER').not.toMatch(literalKind);
});

test('Godot never decodes troop types as one digit or selects a hero by slot number', () => {
  const client = paths.filter((p) => p.endsWith('.gd'));
  const shortcut = /(?:sim\.(?:trial|encounter)\(|"hero":)int\(id\[\d+\]\)|"drill\d/;
  expect(violations(client, shortcut)).toEqual([]);
  for (const file of client) {
    const kinds = /for (\w+) in Ids\.(?:heroes|lords|halls|walls|plans):((?:\n {2}[^\n]*)+)/g;
    for (const [, id, block] of (code.get(file) ?? '').matchAll(kinds)) {
      const literal = new RegExp(`\\b${id}\\s*(?:[!=<>]=?|in\\s*\\[)\\s*\\d`);
      expect(block, file).not.toMatch(literal);
    }
  }
});

test('rule math and random streams are portable and independent of the host', () => {
  // What is only drawn never comes back into the rules: the shows may use the host's math.
  const drawn = /^src\/(?:bin|deeds\/show)\//;
  const rules = core.filter((p) => !testFile.test(p) && !p.endsWith('math.rs') && !drawn.test(p));
  const systemMath = new RegExp(
    /(?:\.|f32::|f64::)/.source +
      '(?:sin|cos|tan|atan|asin|acos|atan2|sin_cos|hypot|powf|powi|sqrt|cbrt|exp|log|log2|ln|mul_add|' +
      'floor|ceil|round|fract|rem_euclid|to_radians)\\s*\\(',
  );
  expect(violations(rules, systemMath)).toEqual([]);
  expect(violations(rules, /\b(?:SystemTime|thread_rng|rand::|libm::)|\.rng\b/)).toEqual([]);
  expect(read('Cargo.toml')).toMatch(/libm\s*=\s*\{[^\n]*default-features\s*=\s*false[^\n]*force-soft-floats/);
  expect(
    violations(
      rules.filter((p) => p !== 'src/space/near.rs'),
      /\bHashMap\b/,
    ),
  ).toEqual([]);
  expect(violations(['src/space/near.rs'], /\.ids\b(?!\.(?:get|clear|insert)\()/)).toEqual([]);
});

test('authoritative inputs enter the same timeline and execute in the command table', () => {
  const timeline = 'src/orders/timeline.rs';
  const table = 'src/orders.rs';
  const production = core.filter((file) => !testFile.test(file));
  const elsewhere = production.filter((p) => p !== timeline);
  expect(
    violations(
      elsewhere,
      /\.dispatch\(|\b(?:g|game|sim|self)\.execute\(r,|\.history\.orders\.(?:push|append|extend)\(/,
    ),
  ).toEqual([]);
  const routing = read(timeline);
  for (const controller of ['Human', 'Ai\\(module\\)', 'Auto', 'Replay']) {
    expect(routing).toMatch(new RegExp(`self\\.dispatch\\([^;]*Source::${controller}\\)`));
  }
  const handlers = [...read(table).matchAll(/=> return self\.(\w+)\(/g)].map((x) => x[1]);
  expect(handlers).toEqual(
    expect.arrayContaining(['build', 'train', 'cast', 'stand_down', 'transfer', 'authorize', 'delegate', 'signal']),
  );
  const bypass = new RegExp(`\\b(?:self|g|game|sim)(?:\\.game)?\\.(?:${handlers.join('|')})\\(`);
  const errors = production
    .filter((p) => p !== table)
    .flatMap((p) => {
      let body = code.get(p) ?? '';
      // Building upgrades delegate to the same research check.
      if (p === 'src/forts.rs') body = body.replace('self.research(r, key, None, Some(b.id))', '');
      // The laboratory is never recorded or replayed: it gives its exhibit the word directly.
      if (p === 'src/lab.rs') body = body.replace('self.cast(r, show.slot, mark)', '');
      return bypass.test(body) ? [p] : [];
    });
  expect(errors).toEqual([]);
  expect('g.build(r, house, p, false)').toMatch(bypass);
  expect('self.game.train(r, kind, base)').toMatch(bypass);
});

test('input adapters and AI cannot write world resources, troops or sites directly', () => {
  const inputs = paths.filter(
    (p) =>
      !testFile.test(p) &&
      /^(?:bridge\/src\/|src\/(?:worker\/|local[/.]|seats\/ai[/.]|replay\.rs|session\.rs))/.test(p),
  );
  const direct = new RegExp(
    /\b(?:self|g|game|sim)(?:\.game)?\.s\.(?!seats\[\w+\]\.ai\.(?:next|actions|plan)\b)/.source +
      /(?:units|sites|seats|waves?|shots|streams|trees|end|winner|step|tactics|camps)\b/.source +
      /(?:\s*\[[^\]\n]+\]|\s*\.\w+)*\s*/.source +
      /(?:[+*/%-]?=(?!=)|\.(?:push|clear|retain|remove|insert|append|extend)\()/.source,
  );
  expect(violations(inputs, direct)).toEqual([]);
  expect('g.s.seats[id].gold -= 50').toMatch(direct);
  expect('self.s.units.push(body)').toMatch(direct);
  expect('g.s.waves[0].next = 100').toMatch(direct);
  // Scheduling is local to the controller and counted in the step budget.
  expect('g.s.seats[id].ai.next = g.s.step + delay').not.toMatch(direct);
  expect(read('src/seats/ai.rs')).toContain('self.ai_order(');
  const advice = inputs.filter((p) => p.startsWith('src/seats/ai/'));
  expect(advice).toContain('src/seats/ai/army.rs');
  expect(violations(advice, /&mut (?:Sim|State|Seat|Body|Site)\b|\.(?:ai_order|auto_order|submit|dispatch)\(/)).toEqual(
    [],
  );
  expect(read('src/replay.rs')).toContain('g.playback(');
  expect(read('src/local/prepare.rs')).toContain('self.submit(');
});
test('presentation and device preferences stay outside the rule state', () => {
  const state = read('src/model.rs');
  expect(state).not.toMatch(/pub (?:selected|cues|flashes|sound|camera|groups|squads|rng):/);
  expect(read('src/persistence.rs')).toContain('local:');
  expect(read('src/replay.rs')).not.toMatch(/\b(?:Selection|camera|cues|flashes)\s*:/);
  expect(violations(core, /\b(?:SystemTime::now|thread_rng\(\))/)).toEqual([]);
  expect(read('tools/stage.mjs')).not.toMatch(/(?:tables\.mjs|bastion3d\/src\/data\/)/);
});
