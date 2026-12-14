// stateHash covers every sim column: states differing only in a zombie's burn time hash differently.
import { beforeEach, expect, test } from 'vitest';
import { placeBuilding } from '../buildings/buildings.ts';
import { BURN } from '../data/status.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freeNearFp, freshGame } from '../dev/test-fixtures.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { uSpawn } from '../units/units.ts';
import { gBlock, gCut } from '../world/grid.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import { loadGame, saveGame } from './save.ts';
import { stateHash } from './state-hash.ts';

beforeEach(() => {
  newGame(1, 5);
  freshGame(true);
});

test('Z.burn changes the state hash', () => {
  const i = zSpawn(ZTYPE.walker, 0, 0);
  const before = stateHash();
  Z.burn[i] = BURN.dur;
  expect(stateHash()).not.toBe(before);
  Z.burn[i] = 0;
  expect(stateHash()).toBe(before);
});

const changes = (mutate: () => void, undo: () => void): void => {
  const before = stateHash();
  mutate();
  expect(stateHash()).not.toBe(before);
  undo();
  expect(stateHash()).toBe(before);
};

test('building rubble, training, queue and rally change the hash', () => {
  const b = placeBuilding('barracks', ...freeNearFp('barracks', 0, 0), true);
  changes(
    () => {
      b.rubble = 5;
    },
    () => {
      b.rubble = 0;
    },
  );
  changes(
    () => {
      b.qt = 3;
    },
    () => {
      b.qt = 0;
    },
  );
  changes(
    () => b.queue.push('guardsman'),
    () => b.queue.pop(),
  );
  changes(
    () => {
      b.rally = [1, 2];
    },
    () => {
      b.rally = null;
    },
  );
  b.rally = [1, 2];
  changes(
    () => {
      (b.rally as [number, number])[1] = 3;
    },
    () => {
      (b.rally as [number, number])[1] = 2;
    },
  );
});

test('soldier corpse timer, dying, kills and stuck change the hash', () => {
  const s = uSpawn('guardsman', 3, 3);
  for (const k of ['mt', 'kills', 'stuck'] as const) {
    changes(
      () => {
        s[k] = 7;
      },
      () => {
        s[k] = 0;
      },
    );
  }
  changes(
    () => {
      s.dying = true;
    },
    () => {
      s.dying = false;
    },
  );
});

test('wave spawn queue and boss / wave fields change the hash', () => {
  for (const k of ['bossSpawnT', 'waveLeft'] as const) {
    changes(
      () => {
        G[k] = 4;
      },
      () => {
        G[k] = 0;
      },
    );
  }
  for (const k of ['warned', 'bossDead', 'finalSpawned'] as const) {
    changes(
      () => {
        G[k] = true;
      },
      () => {
        G[k] = false;
      },
    );
  }
  changes(
    () => G.spawnQ.push({ side: 0, type: ZTYPE.walker, t: 1, elite: 0, wave: 1 }),
    () => G.spawnQ.pop(),
  );
  G.spawnQ.push({ side: 0, type: ZTYPE.walker, t: 1, elite: 0, wave: 1 });
  for (const k of ['side', 't', 'elite', 'wave', 'type'] as const) {
    const q = G.spawnQ[0] as (typeof G.spawnQ)[number];
    changes(
      () => {
        q[k] += 1;
      },
      () => {
        q[k] -= 1;
      },
    );
  }
});

test('a save / load round trip keeps the hash with the new fields set', () => {
  const b = placeBuilding('barracks', ...freeNearFp('barracks', 0, 0), true);
  b.rubble = 5;
  b.qt = 2;
  b.queue.push('guardsman');
  b.rally = [4, 5];
  const s = uSpawn('guardsman', 3, 3);
  s.kills = 3;
  s.stuck = 2;
  G.bossSpawnT = 6;
  G.waveLeft = 9;
  G.warned = true;
  G.finalSpawned = true;
  G.spawnQ.push({ side: 1, type: ZTYPE.walker, t: 2, elite: 1, wave: 3 });
  const hash = stateHash();
  loadGame(saveGame());
  expect(stateHash()).toBe(hash);
});

test('tree stock, felled cells, economy timer, game clock and sawmill trees change the hash', () => {
  changes(
    () => {
      gCut[0] += 1;
    },
    () => {
      gCut[0] -= 1;
    },
  );
  changes(
    () => {
      gBlock[0] ^= 1;
    },
    () => {
      gBlock[0] ^= 1;
    },
  );
  for (const k of ['ecoT', 'time'] as const) {
    changes(
      () => {
        G[k] += 1;
      },
      () => {
        G[k] -= 1;
      },
    );
  }
  const b = placeBuilding('saw', ...freeNearFp('saw', 0, 0), true);
  changes(
    () => b.trees.push(7),
    () => b.trees.pop(),
  );
  changes(
    () => {
      b.woodRate += 1;
    },
    () => {
      b.woodRate -= 1;
    },
  );
});
