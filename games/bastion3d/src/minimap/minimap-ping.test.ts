// Vitest: player ping cooldown, lifetime and reset.
import { beforeEach, describe, expect, it } from 'vitest';
import { PLAYER_PING } from '../data/event-fx.ts';
import { pingList, pingPlace, pingsReset } from './minimap-logic.ts';

describe('player pings', () => {
  beforeEach(pingsReset);

  it('rejects a second ping within the cooldown, accepts one after it', () => {
    expect(pingPlace(1, 2, 10)).toBe(true);
    expect(pingPlace(3, 4, 10 + PLAYER_PING.cooldown - 0.1)).toBe(false);
    expect(pingList(10.5)).toEqual([{ x: 1, z: 2, t: 10 }]);
    expect(pingPlace(3, 4, 10 + PLAYER_PING.cooldown)).toBe(true);
    expect(pingList(10 + PLAYER_PING.cooldown)).toHaveLength(2);
  });

  it('expires a ping after its lifetime', () => {
    pingPlace(1, 2, 0);
    expect(pingList(PLAYER_PING.life)).toHaveLength(1);
    expect(pingList(PLAYER_PING.life + 0.1)).toHaveLength(0);
  });

  it('a reset forgets the cooldown', () => {
    pingPlace(1, 2, 0);
    pingsReset();
    expect(pingPlace(1, 2, 0.1)).toBe(true);
  });
});
