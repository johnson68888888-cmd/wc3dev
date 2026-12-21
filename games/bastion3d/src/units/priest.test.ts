// Ministry selection, command, resurrection protection and saved cooldown.
import { expect, test } from 'vitest';
import { freshGame } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { priestHeal } from './priest.ts';
import { dyingStep } from './soldier-infection.ts';
import { SOL, uDamage, uSpawn } from './units.ts';

test.each(['priest', 'ivory-priestess'] as const)(
  '%s heals the lowest percentage within eight metres and waits two seconds',
  (key) => {
    freshGame(true);
    const p = uSpawn(key, 0, 7);
    const u = uSpawn('ranger', 8, 7);
    const v = uSpawn('guardsman', 4, 7);
    const far = uSpawn('ranger', 8.01, 7);
    far.hp = 1;
    u.hp = 36;
    v.hp = v.def.hp * 0.25;
    const start = v.hp;
    G.step = 10 - p.slot;
    priestHeal(p);
    expect(v.hp).toBe(start + 25);
    expect(u.hp).toBe(36);
    expect(far.hp).toBe(1);
    G.time += 1.5;
    priestHeal(p);
    expect(v.hp).toBe(start + 25);
    expect(u.hp).toBe(36);
    v.hp = v.def.hp;
    G.time += 0.5;
    priestHeal(p);
    expect(u.hp).toBe(61);
    expect(command({ t: 'priestHeal', ids: [p.id], on: false })).toBe('');
    loadGame(saveGame());
    expect(SOL[p.slot].autoHeal).toBe(false);
    expect(SOL[p.slot].healReady).toBe(p.healReady);
  },
);
test('the priest restores half as much health to a hero', () => {
  freshGame(true);
  const p = uSpawn('priest', 0, 10);
  const h = uSpawn('hero', 1, 10);
  h.hp = 10;
  G.step = 10 - p.slot;
  priestHeal(p);
  expect(h.hp).toBe(22.5);
});
test('sanctification checks the radius on death even if the healer leaves', () => {
  freshGame(true);
  const p = uSpawn('priest', 0, 10);
  const u = uSpawn('ranger', 8, 10);
  const v = uSpawn('ranger', 8.01, 10);
  uDamage(u, 1e5, 'magic');
  uDamage(v, 1e5, 'magic');
  p.x = 18;
  dyingStep(u, 50);
  expect(G.infected).toBe(0);
  dyingStep(v, 50);
  expect(G.infected).toBe(1);
});
