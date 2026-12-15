// Normal waves and fog with a defended town. Only the opening hero choice is manual.
import { expect, test } from 'vitest';
import { placeBuilding } from '../buildings/buildings.ts';
import { DIFFICULTIES } from '../data/game.ts';
import { HERO_KINDS, HEROES } from '../data/hero.ts';
import { runSim } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { E, EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';

test.each(HERO_KINDS)(
  '%s clears a camp, grows and survives three days',
  (kind) => {
    newGame(DIFFICULTIES[1].v, 5);
    const altar = placeBuilding('altar', 6, 0, true);
    placeBuilding('shop', 6, 4, true);
    for (const x of [-9, 0, 9]) for (const z of [-9, 9]) placeBuilding('tower', x, z, true);
    expect(command({ t: 'train', id: altar.id, unit: HEROES[kind].unit })).toBe('');
    expect(command({ t: 'heroPilot', on: true })).toBe('');
    let days = 0;
    let deaths = 0;
    let nightDeaths = 0;
    let camps = 0;
    runSim(
      G.rules.firstWave + 3 * G.rules.waveGap,
      () => days === 3 || G.over,
      () => {
        for (let k = 0; k < EV.n; k++) {
          const event = EV.kind[k];
          if (event === E.dawn) days++;
          if (event === E.heroFell) {
            if (G.night) nightDeaths++;
            else deaths++;
          }
          if (event === E.campCleared) camps++;
        }
      },
    );
    console.log(kind, { days, level: G.hero.level, camps, deaths, nightDeaths });
    expect(days).toBe(3);
    expect(G.hero.level).toBeGreaterThan(1);
    expect(camps).toBeGreaterThan(0);
    expect(deaths).toBe(0);
  },
  30000,
);
