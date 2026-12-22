// When either side trades a surplus for what runs short (sim/barter.ts): the same shares of the store for both.
import { STORAGE as S } from '../data/storage.ts';

/** A store `from` full is worth trading into one `to` full. */
export const worthTrading = (from: number, to: number): boolean =>
  (from >= S.invest && to < S.crisis) || (from >= S.expand && to < S.low);
