// Playtest summary: per difficulty, wins and one row per wave with every measure's median and range over seeds.

/** One game's result as a game's playtest module returns it; wave rows hold numbers only. */
export interface Report {
  seed: number;
  diff: number;
  /** 'won', 'lost' or 'timeout' */
  end: string;
  time: number;
  wave: number;
  waves: Record<string, number>[];
}

const median = (a: number[]): number => {
  const s = a.toSorted((x, y) => x - y);
  return s[Math.floor(s.length / 2)];
};
const fmt = (v: number): string => (Number.isInteger(v) ? String(v) : v.toFixed(2));

/** "median (min..max)", or just the value when every seed agrees. */
function cell(vals: number[]): string {
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  return lo === hi ? fmt(lo) : `${fmt(median(vals))} (${fmt(lo)}..${fmt(hi)})`;
}

/** The table for the games of one difficulty. */
export function summary(games: Report[]): string {
  if (!games.length) return '';
  const won = games.filter((g) => g.end === 'won').length;
  const lost = games
    .filter((g) => g.end !== 'won')
    .map((g) => `seed ${g.seed} ${g.end} in wave ${g.wave} (${g.time} s)`);
  const head = `difficulty ${games[0].diff}: won ${won} / ${games.length}${lost.length ? `; ${lost.join(', ')}` : ''}`;
  const keys = Object.keys(games[0].waves[0] ?? {}).filter((k) => k !== 'wave');
  const rows = [['wave', ...keys]];
  const last = Math.max(...games.map((g) => g.waves.length));
  for (let w = 0; w < last; w++) {
    const at = games.map((g) => g.waves[w]).filter((r) => r !== undefined);
    rows.push([String(w), ...keys.map((k) => cell(at.map((r) => r[k])))]);
  }
  const width = rows[0].map((_, c) => Math.max(...rows.map((r) => r[c].length)));
  return [head, ...rows.map((r) => r.map((v, c) => v.padStart(width[c])).join('  '))].join('\n');
}
