// Refreshes the sounds of a baked move table without touching anything else in it.
function refresh(id, moves, next) {
  if (next.length !== moves.length) throw Error(`Changed move count for ${id}`);
  for (const [i, move] of moves.entries()) {
    const source = next[i];
    if (['act', 'look', 'seconds'].some((k) => move[k] !== source[k]))
      throw Error(`Changed timing for ${id} move ${i}`);
    move.sound = source.sound;
  }
}
// Refresh only sound indices and cues in an existing move table, preserving rule order, strides and native
// choreography.
export function withSounds(lines, key, { kin, sounds, heard, crowd }) {
  const rows = lines.slice();
  const index = rows.findIndex((line) => JSON.parse(line).key === key);
  const row = JSON.parse(rows[index]);
  const table = row.value;
  const field = crowd ? 'moves' : 'clips';
  for (const unit of table.kin) refresh(unit.id, unit[field], kin.find((u) => u.id === unit.id)[field]);
  table.sounds = sounds;
  if (heard) table.heard = heard;
  if (crowd) for (const [id, skill] of Object.entries(crowd)) if ('sound' in skill) table.crowd[id].sound = skill.sound;
  rows[index] = JSON.stringify(row);
  return rows;
}
