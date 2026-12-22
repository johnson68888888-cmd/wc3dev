// Either side turns a surplus into what runs short at one rate, never past the room in its store.
import { expect, test } from 'vitest';
import { HORDE_F as H } from '../ai/horde-state.ts';
import { worthTrading } from '../ai/trade.ts';
import { HELL } from '../data/game.ts';
import { BARTER } from '../data/storage.ts';
import { barterLot } from './barter.ts';
import { command } from './commands.ts';
import { HUMAN } from './faction.ts';
import { newGame } from './game.ts';
import { wallet } from './game-state.ts';
import { stockLimit } from './storage.ts';

test('a lot is a share of the store, both sides trade at the same rate, and a full or empty store refuses', () => {
  newGame(HELL.v, 4);
  const w = wallet(HUMAN);
  w.gold = stockLimit(HUMAN, 'gold');
  w.wood = 0;
  const { give, gain } = barterLot(HUMAN, 'gold');
  expect(give).toBe(gain * BARTER.rate);
  expect(command({ t: 'barter', from: 'gold', to: 'wood' })).toBe('');
  expect(w).toMatchObject({ gold: stockLimit(HUMAN, 'gold') - give, wood: gain });
  w.gold = give - 1;
  expect(command({ t: 'barter', from: 'gold', to: 'wood' })).toBe('noRes');
  w.gold = give;
  w.wood = stockLimit(HUMAN, 'wood');
  expect(command({ t: 'barter', from: 'gold', to: 'wood' })).toBe('storeFull');
  expect(command({ t: 'barter', from: 'gold', to: 'gold' })).toBe('noChoice');
  expect(command({ t: 'barter', from: 'gold', to: 'essence' })).toBe('noChoice');
  const store = wallet(H);
  store.bone = stockLimit(H, 'bone');
  store.soul = 0;
  expect(command({ t: 'barter', from: 'bone', to: 'soul', f: H })).toBe('');
  expect(store.soul).toBe(barterLot(H, 'bone').gain);
});

test('an AI trades only a surplus, and only for what is short', () => {
  expect(worthTrading(0.9, 0.1)).toBe(true);
  expect(worthTrading(0.9, 0.6)).toBe(false);
  expect(worthTrading(0.4, 0.05)).toBe(false);
});
