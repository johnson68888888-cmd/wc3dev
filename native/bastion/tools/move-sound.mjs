// Refresh only sound indices and cues in an existing move table, preserving rule order, strides and native choreography.
export function withSounds(lines, key, { kin, sounds, heard, crowd }) {
  const rows = lines.slice();
  const index = rows.findIndex((line) => JSON.parse(line).key === key);
  const row = JSON.parse(rows[index]);
  const table = row.value;
  const field = crowd ? 'moves' : 'clips';
  for (const unit of table.kin) {
    const next = kin.find((u) => u.id === unit.id)[field];
    if (next.length !== unit[field].length) throw Error(`Changed move count for ${unit.id}`);
    for (const [i, move] of unit[field].entries()) {
      const source = next[i];
      if (move.act !== source.act || move.look !== source.look || move.seconds !== source.seconds)
        throw Error(`Changed timing for ${unit.id} move ${i}`);
      move.sound = source.sound;
    }
  }
  table.sounds = sounds;
  if (heard) table.heard = heard;
  if (crowd) for (const [id, skill] of Object.entries(crowd)) if ('sound' in skill) table.crowd[id].sound = skill.sound;
  rows[index] = JSON.stringify(row);
  return rows;
}
