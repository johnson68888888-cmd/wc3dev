// Reads the key poses of a move. A key names only the channels it changes; every channel runs smoothly through the keys
// that name it and never past them, so that a held pose stays held.
import { keyed } from '../companions/limbs.mjs';

/** `rows`: [time, { channel: numbers }]. The stance opens and closes the move unless its first or last key differs. */
export function track(stance, rows, { ends = true } = {}) {
  const lists = new Map();
  const put = (t, all) => {
    for (const [name, v] of Object.entries(all)) {
      if (!lists.has(name)) lists.set(name, []);
      const list = lists.get(name);
      if (list.at(-1)?.[0] !== t) list.push([t, ...v]);
    }
  };
  const [first] = rows;
  put(0, { ...stance, ...(first[0] === 0 ? first[1] : {}) });
  for (const [t, all] of rows) if (t > 0) put(t, all);
  if (ends)
    for (const [name, v] of Object.entries(stance)) if (lists.get(name).at(-1)[0] < 1) lists.get(name).push([1, ...v]);
  return (t) => {
    const out = {};
    for (const [name, list] of lists) out[name] = list.length > 1 ? keyed(list, t) : list[0].slice(1);
    return out;
  };
}
/** The stance with some channels moved. */
export const shifted = (stance, more) => {
  const out = { ...stance };
  for (const [name, v] of Object.entries(more)) out[name] = stance[name].map((x, i) => x + (v[i] ?? 0));
  return out;
};
