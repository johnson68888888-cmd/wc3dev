// The things that dress the neutral domains and the horde's camps: height in metres, triangles near and far.
const small = { near: 6000, far: 900 };
const camp = { near: 3500, far: 900 };
const large = { near: 9000, far: 1400 };
export const PIECES = {
  basalt: { high: 4.2, ...large },
  charred: { high: 4.6, ...large },
  ribs: { high: 2.9, ...large },
  lavaarch: { high: 4.8, ...large },
  stump: { high: 2.7, ...large },
  menhir: { high: 3.7, ...small },
  mushroom: { high: 2.6, ...large },
  bramble: { high: 2.5, ...large },
  pillar: { high: 4.8, ...large },
  coral: { high: 2.2, ...large },
  anchor: { high: 3.6, ...large },
  clam: { high: 2, ...small },
  column: { high: 4.6, ...small },
  statue: { high: 5, ...large },
  wreck: { high: 2.2, ...large },
  lamp: { high: 3.8, ...small },
  starlamp: { high: 4.2, ...small },
  lectern: { high: 1.9, ...large },
  amethyst: { high: 2.6, ...small },
  orrery: { high: 3.6, ...large },
  totem: { high: 3.2, ...camp },
  bones: { high: 0.75, ...camp },
  cage: { high: 3.3, ...camp },
  fungus: { high: 1.7, ...camp },
};
