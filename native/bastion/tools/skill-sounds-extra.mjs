// Stereo Foley for the last nine casts. Negative playback rates walk the original sample backwards.
function mirage({ hit: h, launch, after }, play) {
  play(0.091, 'calamity:whet', -8, 1.095, -0.45, 0.17);
  play(h + launch, 'calamity:mirage', -3, 1.26, 0.02, -0.46);
  play(h + launch + 0.071, 'cast-windwalk', -9, 1.41, -0.39, 0.72);
  for (const [i, a] of [0, ...after].entries()) {
    const x = [0.64, -0.63, 0.37, 0][i];
    play(h + a - 0.136, 'blade-pass', -4, 1.58 - i * 0.17, -x, x, i);
    play(h + a, i === 3 ? 'calamity:seventh' : 'calamity:blinkcut', -3, 1.32 - i * 0.18, x, -x * 0.43);
  }
  play(h + after[2] - 0.463, 'calamity:mirage', -13, -1.217, 0.27, -0.46);
  play(h + after[2] + 0.061, 'cast-gale-hit', -6, 0.84);
  play(h + after[2] + 0.26, 'calamity:shiver', -9, 1.34, 0.51, -0.39);
}
function glaive({ hit: h, launch, after }, play) {
  const catchAt = h + after[2];
  play(0.11, 'calamity:ratchet', -4, 1.46, -0.43);
  play(h + launch - 0.094, 'blade-pass', -2, 0.958, -0.77, 0.38);
  for (let i = 0; i < 11; i++) {
    const angle = (i * Math.PI) / 11;
    play(
      h + launch + 0.174 * i,
      'calamity:whisk',
      -10,
      1.14 + 0.71 * Math.cos(angle),
      -0.63 * Math.cos(2 * angle),
      0.74 * Math.sin(angle),
      i,
      0,
      0.213,
    );
  }
  for (const [i, a] of [0, ...after].entries())
    play(h + a, i === 3 ? 'calamity:reseat' : 'atk-sword', -3, 1.29 - 0.16 * i, i === 3 ? -0.52 : 0.41 * i, 0.28, i);
  play(catchAt, 'calamity:brace', -6, 1.21, -0.51);
}
function riposte({ hit: h, after: [lock, cut] }, play) {
  play(0.023, 'draw-stomp', -7, 1.21, 0.491);
  play(h - 0.209, 'blade-pass', -3, 0.834, 0.64, -0.23);
  play(h, 'calamity:brace', 0, 1.187);
  play(h + 0.014, 'atk-sword', -2, 1.341, 0.16, -0.39);
  play(h + 0.128, 'calamity:scrape', -6, 1.19, 0.18, -0.21, 0, 0.02, 0.395);
  play(h + lock, 'calamity:cinch', -4, 1.207, -0.21);
  play(h + cut - 0.16, 'cast-cleave', -4, 1.28, -0.58, 0.61);
  play(h + cut, 'calamity:sunder', -3, 0.854, 0.19, 0.41);
  play(h + cut + 0.756, 'calamity:crash', -8, 1.251, 0.61);
}
function brand({ hit: h, launch, after }, play) {
  play(0.022, 'calamity:inhale', -9, 1.253, -0.39, 0.37);
  for (const [i, a] of [0, ...after.slice(0, 2)].entries()) {
    play(h + launch + a, 'calamity:dart', -4, 1.38 - 0.13 * i, -0.74, 0.35);
    play(h + a, 'calamity:skewer', -3, 1.22 - 0.19 * i, 0.29);
    play(h + a + 0.042, 'calamity:heart', -3, 1.21 - 0.12 * i, 0.22);
  }
  play(h + after[2] - 0.52, 'calamity:unveil', -8, -1.136, 0.42, -0.03);
  play(h + after[2], 'calamity:rend', -3, 0.751, 0.09);
  play(h + after[2] + 0.051, 'calamity:shatter', -5, 0.871, 0.22, -0.45);
}
function miasma({ hit: h, launch, after }, play) {
  play(0.034, 'calamity:gulp', -6, 0.971, -0.612);
  play(h + launch, 'calamity:retch', -6, 1.26, -0.68, 0.39);
  play(h, 'calamity:splash', -3, 0.741, 0.29, -0.32);
  play(h + 0.046, 'cast-poison', -4, 0.734, 0.2);
  play(h + after[0], 'calamity:sink', -7, 1.14, -0.3, 0.63);
  for (let i = 0; i < 12; i++) {
    const x = 0.62 * Math.sin(i * 2.418);
    play(h + 0.073 + i * 0.286, 'atk-water', -8 - (i % 4), 0.724 + 0.383 * (i % 3), x, x - 0.16, i, 0, 0.492);
  }
  play(h + after[1], 'calamity:boiler', -9, 0.82, 0.36, -0.4);
  play(h + after[2], 'calamity:spurt', -6, 0.69, -0.11, 0.47);
}
function salvo({ hit: h, draw, after }, play) {
  play(0.01, 'calamity:prime', -5, 1.42, -0.4);
  for (const [i, a] of [0, ...after].entries()) {
    const x = [-0.27, 0.54, 0.073][i];
    play(h + draw[i], 'calamity:whisk', -4, 1.09 + 0.21 * i, -0.74, x);
    play(h + a - 0.209, 'calamity:rivet', -2, 1.674 - 0.11 * i, x);
    play(h + a, 'lord:burst', -4, 1.47 - 0.31 * i, x);
    play(h + a + 0.047, 'calamity:discharge', -5, 1.113 - 0.096 * i, x, -x);
    play(h + a + 0.173, 'lord:stones', -7, 1.29 - 0.17 * i, x, 0.7 - x, i);
  }
  play(h + after[1] + 0.116, 'cast-flare-burn', -6, 0.739, 0.41, -0.27);
}
function banner({ hit: h, after }, play) {
  play(0.044, 'calamity:ruffle', -4, 0.713, -0.41, 0.35);
  play(h - 0.192, 'calamity:grasp', -7, 1.56, -0.52);
  play(h, 'lord:drop', -3, 1.12);
  play(h + 0.028, 'cast-bulwark', -4, 0.813);
  play(h + 0.217, 'calamity:signal', -5, 0.804);
  for (const [i, a] of after.entries()) {
    const side = (i - 1) * 0.33;
    if (i < 3) play(h + a, 'calamity:brace', -7, 0.96 + 0.171 * i, side);
    play(h + a + 0.117, 'calamity:ruffle', -6, 0.841 + 0.173 * i, side, -side);
  }
  play(h + after[2] + 0.346, 'calamity:ruffle', -10, 0.71, -0.47, 0.53);
  play(h + after[2] + 0.854, 'calamity:ruffle', -8, 0.893, 0.31, -0.41);
  play(h + after[3] - 0.131, 'cast-windwalk', -13, 0.763, -0.17, 0.52);
  play(h + after[3], 'calamity:furl', -5, 0.913);
  play(h + after[3] + 0.623, 'calamity:ruffle', -12, 0.681, 0.51, -0.43);
}
function rewind({ hit: h, launch, after: [start, end] }, play) {
  for (let i = 0; i < 9; i++) {
    const p = i / 9;
    const pan = 0.58 * (2 * p - 1);
    play(h + launch * (1 - p), 'body-robe-step', -2, 1.096, pan, pan, i);
    play(h + end - p * (end - start), 'body-robe-step', -4, -1.126, pan, pan, i);
  }
  play(h - 0.29, 'calamity:dart', -4, 0.93, 0.61, -0.27);
  play(h, 'calamity:rend', -3, 1.3);
  play(h + 0.04, 'cast-rewind', -4, 1.012, 0.43, -0.42);
  for (let i = 0; i < 11; i++)
    play(h + 0.063 + i * 0.163, 'calamity:ratchet', -7, 0.94 + 0.057 * i, 0.45 - i * 0.09, 0, 0, 0.022, 0.123);
  play(h + start, 'calamity:shatter', -6, -0.87, 0.52, -0.51);
  play(h + end - 0.51, 'calamity:recall', -5, -1.21, 0.59, -0.35);
  play(h + end, 'calamity:reseat', -5, 0.841, -0.59);
  play(h + end + 0.048, 'cast-echo', -9, 1.01, -0.46, 0.57);
}
function phoenix({ hit: h, after: [birth, spread, dive, revive] }, play) {
  play(0.096, 'calamity:heart', -3, 0.79);
  play(h - 0.467, 'calamity:kindling', -2, 0.85);
  play(h, 'calamity:fall', -4, 0.96);
  play(h + 0.064, 'cast-fire-trail', -3, 0.78, 0, 0.56);
  play(h + birth, 'calamity:unfan', -2, 0.756, -0.35, 0.42);
  play(h + birth + 0.159, 'calamity:howl', -7, 1.74, 0.32, -0.47);
  for (const [i, t] of [birth + 0.41, spread + 0.18, spread + 0.91].entries()) {
    play(h + t, 'calamity:wing', -3, 0.726 + 0.086 * i, 0.42, -0.64);
    play(h + t + 0.137, 'cast-flare-burn', -7, 1.136, 0.37, -0.51);
  }
  play(h + dive - 0.127, 'calamity:stoop', -3, 0.752, 0.4, -0.28);
  play(h + dive, 'lord:burst', -4, 0.89);
  play(h + revive - 0.32, 'calamity:unveil', -5, 1.28);
  play(h + revive, 'cast-awake-sun', -3, 0.79);
  play(h + revive + 0.417, 'calamity:shiver', -9, 0.967, -0.61, 0.57);
}
export const effects = { mirage, glaive, riposte, brand, miasma, salvo, banner, rewind, phoenix };
