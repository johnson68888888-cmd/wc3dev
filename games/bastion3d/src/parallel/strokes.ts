// The three spell books append immutable strokes and drop expired ones from the front.
// Orders and steps share one reliable FIFO. Reuse a prefix only if every identity matches
// the previous picture's suffix. A reset, new session or divergent list sends a full picture.
export interface Slice {
  from: number;
  keep: number;
}
export class StrokeHistory<T extends object> {
  private previous: T[] = [];

  diff(rows: T[]): Slice {
    const old = this.previous;
    const from = rows.length ? old.indexOf(rows[0]) : -1;
    let keep = from < 0 ? 0 : old.length - from;
    if (keep > rows.length) keep = 0;
    for (let i = 0; i < keep; i++)
      if (rows[i] !== old[from + i]) {
        keep = 0;
        break;
      }
    // Some books compact their arrays in place.
    this.previous = rows.slice();
    return { from: keep ? from : 0, keep };
  }
}

export function restoreStrokes<T>(old: T[], added: T[], { from, keep }: Slice): T[] {
  if (!keep) return added;
  if (old.length !== from + keep) throw Error('Lost a battle picture');
  const rows = old.slice(from);
  for (const row of added) rows.push(row);
  return rows;
}
