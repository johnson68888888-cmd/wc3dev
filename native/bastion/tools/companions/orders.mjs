// Four one-second windows per creature. Play these cuts from order events, independent of the cinematic clock.
const sounds = {
  bastion: [
    ['uprooted', 0.68],
    ['quakebeat', 0.811],
    ['skid', 0.761],
    ['crash', 0.752],
  ],
  hunt: [
    ['howl', 1.213],
    ['sprint', 1.516],
    ['stoop', 1.793],
    ['atk-claw', 1.084],
  ],
  kitsune: [
    ['unfan', 0.83],
    ['ruffle', 1.421],
    ['whisk', 1.71],
    ['cast-flare', 1.24],
  ],
  coil: [
    ['scrape', 0.762],
    ['scrape', 1.17],
    ['cinch', 0.832],
    ['grasp', 0.679],
  ],
  cavalry: [
    ['rivet', 0.893],
    ['quakebeat', 1.326],
    ['sprint', 1.64],
    ['impale', 0.976],
  ],
  howdah: [
    ['ratchet', 0.874],
    ['quakebeat', 0.578],
    ['cinch', 0.748],
    ['crumble', 0.818],
  ],
  swift: [
    ['rivet', 1.39],
    ['ruffle', 1.893],
    ['whisk', 1.634],
    ['snap', 1.396],
  ],
  sovereign: [
    ['cast-ribs', 0.92],
    ['quakebeat', 0.711],
    ['sunder', 0.88],
    ['cast-king-crash', 0.745],
  ],
  beacon: [
    ['cast-blessing', 1.27],
    ['ruffle', 0.836],
    ['shiver', 1.26],
    ['cast-mend', 1.1],
  ],
  ark: [
    ['howl', 0.472],
    ['draught', 0.671],
    ['plunge', 0.73],
    ['splash', 0.69],
  ],
};

function window(key, _row, play) {
  for (const [i, [name, speed]] of sounds[key].entries()) {
    const clip = name.includes('-') ? name : `calamity:${name}`;
    const level = [-5, -12, -7, -3][i];
    const duration = [0.916, 0.367, 0.334, 0.876][i];
    play(i, clip, level, speed, 0, 0, 0, 0, duration);
  }
  if (key === 'cavalry') play(1.131, 'calamity:rivet', -13, 1.34, 0, 0, 0, 0, 0.13);
  if (key === 'howdah') play(2.242, 'calamity:snap', -4, 0.67, 0, 0, 0, 0, 0.46);
  if (key === 'ark') play(3.019, 'cast-mend', -9, 0.85, 0, 0, 0, 0, 0.839);
}
export function renderOrders(render, casts) {
  for (const [key, row] of Object.entries(casts)) {
    if (row.section === 'summons') render(`order-${key}`, { life: 4 }, window.bind(null, key));
  }
}
