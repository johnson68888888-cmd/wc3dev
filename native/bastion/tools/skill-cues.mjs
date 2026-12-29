// Stereo sound effects for the six casts. Positions follow the demo camera, times come from the shared score.
function quake({ hit: h, launch, after: [front] }, play) {
  play(0, 'draw-stomp', -6, 1.19, -0.35);
  play(h + launch, 'calamity:ruffle', -8, 1.12, -0.54, 0.18);
  play(h - 0.25, 'cast-wind-down', -5, 0.94, -0.33, 0.1);
  play(h, 'cast-stomp', -2, 0.86);
  play(h + 0.026, 'calamity:quakebeat', -3, 0.83);
  play(h + 0.061, 'lord:stones', -8, 1.42, 0.33, -0.65);
  play(h + front, 'cast-aftershock', -6, 0.76, -0.22, 0.63);
  play(h + front + 0.11, 'calamity:shatter', -9, 0.8, 0.52, -0.45);
  play(h + 1.18, 'lord:stones', -13, 0.88, -0.6, 0.34);
}

function gravity({ hit: h, after: [collapse] }, play) {
  play(0, 'arc-gather', -4, 0.93, -0.62, 0.18);
  play(h - 0.39, 'arc-well', -3, 0.75);
  play(h + 0.07, 'lord:stones', -12, 0.71, 0.65, -0.65);
  play(h + 0.14, 'arc-black', -6, 1.19, 0.7, -0.69);
  play(h + 0.74, 'arc-disc', -8, 0.72, -0.75, 0.74);
  play(h + collapse - 0.68, 'arc-charged', -6, 1.51, 0.23);
  play(h + collapse - 0.09, 'arc-collapse', -1, 0.91);
  play(h + collapse, 'cast-king-nova', -5, 0.84, 0.17, -0.12);
  play(h + collapse + 0.21, 'calamity:shatter', -10, 1.25, -0.44, 0.51);
}

function aegis({ hit: h, after }, play) {
  play(0.054, 'draw-unbowed', -7, 1.05);
  play(h - 0.25, 'cast-blessing', -7, 0.93, -0.2, 0.19);
  play(h, 'cast-bulwark', -4, 1.24);
  for (const [j, t] of after.entries()) {
    const from = [0.83, -0.57, 0.48][j];
    play(h + t - 0.31, 'atk-fire', -10, 1.19 - 0.12 * j, from, from * 0.4, j, 0, 0.35);
    play(h + t, 'atk-shield', -2, 1.14 - 0.16 * j, from * 0.33, 0, j);
    play(h + t + 0.015, 'atk-guard', -8, 1.25, from * 0.43, -from, j, 0, 0.42);
  }
  play(h + after.at(-1), 'calamity:shatter', -3, 1.22, 0, -0.43);
  play(h + after.at(-1) + 0.15, 'cast-echo', -11, 1.37, -0.53, 0.49);
}

function bloom({ hit: h, after }, play) {
  play(0.05, 'arc-leaf', -5, 0.74, -0.42, 0.17);
  play(h - 0.46, 'arc-bloom', -4, 0.86);
  play(h, 'cast-mend', -3, 1.08, -0.25, 0.18, 0, 0.19);
  play(h + 0.28, 'wave-moon', -12, 0.89, 0.1, -0.25);
  for (const [j, t] of after.entries()) {
    const to = [-0.52, 0.66, 0.19][j];
    const speed = 1.14 + 0.07 * j;
    play(h + t - 0.32 / speed, 'arc-leaf', -10, speed, 0, to, j);
    play(h + t, 'cast-blessing', -6, 0.93 + 0.145 * j, to, 0, j, 0.132, 1.23);
  }
  play(h + after.at(-1) + 0.4, 'arc-leaf', -13, 0.78, 0.59, -0.59);
}

function sunshot({ hit: h, launch, after }, play) {
  play(0.16, 'draw-pierce', -3, 0.93, -0.27);
  play(0.47, 'arc-gather', -7, 1.28, 0.32, -0.46);
  play(h + launch - 0.016, 'atk-longbow', -1, 1.1, -0.51, 0.37);
  play(h + launch, 'cast-pierce', -4, 0.92, -0.71, 0.88);
  play(h + launch + 0.024, 'cast-wind-break', -6, 1.43, -0.61, 0.76);
  for (const [j, t] of [0, ...after].entries()) {
    const pan = -0.33 + j * 0.49;
    play(h + t, 'atk-penetrate', -3, 1.23 - 0.14 * j, pan, pan, j);
  }
  play(h + after.at(-1), 'cast-sun-impact', -4, 0.84, 0.38, 0);
  play(h + after.at(-1) + 0.19, 'lord:stones', -11, 1.34, 0.41, -0.37);
}

function chains({ hit: h, launch, after: [pull, stop] }, play) {
  play(0.1, 'atk-chain', -6, 0.87, -0.41, -0.53, 0, 0.265, 0.51);
  play(h + launch - 0.055, 'blade-pass', -5, 1.21, -0.73, 0.65, 1);
  play(h + launch, 'atk-chain', -3, 1.31, -0.52, 0.73, 1, 0.283);
  play(h, 'atk-claw', -2, 0.83, 0.49, 0.32, 0, 0.075);
  play(h + 0.064, 'atk-chain', -6, 0.82, 0.58, 0.17, 2, 0.29);
  play(h + pull - 0.046, 'atk-chain', -1, 0.68, 0.5, -0.55, 0, 0.293);
  play(h + pull, 'calamity:skid', -3, 0.84, 0.53, -0.65);
  play(h + stop, 'atk-maul', -4, 0.81, -0.24);
  play(h + stop + 0.19, 'atk-chain', -6, 1.43, -0.35, 0.47, 1, 0.269);
  play(h + stop + 0.41, 'calamity:shatter', -11, 1.63, -0.58, 0.51);
}

export const cues = { quake, gravity, aegis, bloom, sunshot, chains };
