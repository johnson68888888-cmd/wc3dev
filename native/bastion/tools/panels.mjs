// Limit the connectivity walk to the open part of the garment. Weld paint seams at the same point.
export function panels(points, triangles, waist) {
  const parent = points.map((_, i) => i);
  function root(index) {
    let i = index;
    while (i !== parent[i]) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  }
  function link(a, b) {
    if (points[a].y < waist && points[b].y < waist) parent[root(a)] = root(b);
  }
  const weld = new Map();
  for (const [i, p] of points.entries()) {
    const key = p
      .toArray()
      .map((v) => Math.round(v * 1e4))
      .join(',');
    if (weld.has(key)) link(i, weld.get(key));
    else weld.set(key, i);
  }
  for (let i = 0; i < triangles.length; i += 3) {
    for (let j = 0; j < 3; j++) link(triangles[i + j], triangles[i + ((j + 1) % 3)]);
  }
  return points.map((_, i) => root(i));
}
