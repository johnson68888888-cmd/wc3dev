/** The later forms of a lord in the player's pay: his first one's contract with the body of the wild form. */
export function ascended(rows, first, forms) {
  const all = rows.map((l) => JSON.parse(l)).filter((u) => !forms.some((f) => f.key === u.key));
  const pact = all.find((u) => u.key === first);
  for (const { key, role, body } of forms) {
    const wild = all.find((u) => u.key === body);
    const own = [
      'name',
      'icon',
      'hp',
      'armor',
      'body',
      'damage',
      'attack',
      'rate',
      'range',
      'speed',
      'scale',
      'stride',
      'height',
    ];
    all.push({
      ...pact,
      ...Object.fromEntries(own.map((k) => [k, wild[k]])),
      ...{ key, art: key.replace('core:', ''), role, copy: wild.id, model: wild.art, gear: wild.gear },
      high: pact.high * (wild.height / pact.height),
    });
  }
  return all.map((u) => JSON.stringify(u));
}
