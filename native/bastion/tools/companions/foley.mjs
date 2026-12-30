// Each cue uses owned combat samples. Trims around the held frames leave air before the second transient.
// Contact times measured on the cinematic paths. A pair of trailing hooves gives way to a pause at the wheel.
const horse = [
  0.394, 0.552, 0.735, 0.892, 1.05, 1.164, 1.296, 1.428, 1.608, 1.766, 1.949, 2.106, 2.285, 2.429, 2.604, 2.811, 3.16,
  3.426, 3.631, 3.775, 3.949, 4.106, 4.289, 4.447, 4.63, 4.779, 4.921, 5.032, 5.172, 5.32, 5.503,
];
const rhino = [1.199, 1.354, 1.48, 1.597, 2.311, 2.545, 2.722, 2.879, 3.026, 3.17, 3.315, 3.468, 3.637, 3.848];
const elephant = [0.851, 1.647, 2.226, 2.766, 3.276, 3.825, 4.43, 5.363];

const cues = {
  stillness({ f, h, at, a, b }) {
    f(0.014, 'whet', -7, 1.13, -0.53, 0.12, 1, 0, 0.28);
    f(at - 0.073, 'blinkcut', -1, 1.84, -0.84, 0.77, 0, 0.029, 0.148);
    f(h, 'freeze', -6, 2.29, 0.12, 0.36, 0, 0.026, 0.08);
    f(h + a - 0.047, 'reseat', -3, 1.33, 0.41);
    f(h + b, 'seventh', -2, 0.84, 0.37, -0.28);
    f(h + b + 0.014, 'shiver', -7, 1.51, 0.05, 0.82);
  },
  avatar({ f, play, h, at, a }) {
    play(0.048, 'cast-awake-sun', -8, 0.83, -0.31);
    f(at, 'plunge', -4, 0.78, -0.51, 0.43, 0, 0, 0.213);
    f(h, 'quakebeat', -1, 0.73, 0.12);
    play(h, 'atk-maul', -2, 0.85, 0.32);
    f(h + a, 'crumble', -6, 0.873, 0.32, 0.77);
  },
  torrent({ f, play, h, at, row }) {
    play(0.038, 'cast-king-roar', -7, 0.82, -0.48);
    f(0.46, 'inhale', -7, 1.22, -0.17, -0.43);
    f(at, 'gush', -3, 0.673, -0.5, 0.67);
    for (const [j, x] of [0, ...row.after].entries()) {
      f(h + x, 'torrent', -7, 0.73 + 0.081 * j, -0.27, 0.534, j);
      play(h + x, 'atk-water', -9, 1.21 - 0.08 * j, 0.41, 0.53, j);
    }
    f(h + row.after.at(-1), 'splash', -7, 0.76, 0.62, -0.03);
  },
  grapple({ f, play, h, at, a }) {
    f(at - 0.15, 'sprint', -7, 1.73, -0.43, 0.28);
    f(at, 'grasp', -2, 0.97, 0.25);
    f(at + 0.182, 'cinch', -7, 0.91, 0.21);
    f(h - 0.167, 'whisk', -5, 0.85, -0.21, 0.23);
    play(h, 'cast-king-hit', -2, 0.71, 0.23);
    f(h + 0.016, 'crash', -4, 0.861, 0.34);
    f(h + a, 'ridge', -10, 1.27, 0.28, 0.77);
  },
  flashstep({ f, play, h, row }) {
    f(0.021, 'prime', -7, 1.6, -0.39, 0.07, 0, 0, 0.36);
    for (const [i, t] of [0, ...row.after].entries()) {
      const x = [-0.27, 0.61, -0.12, 0.18][i];
      f(h + t - 0.078, 'mirage', -7, 1.75, -x, x, 0, 0, 0.096);
      play(h + t, 'atk-shock', -5, 1.84 - i * 0.287, x, -x, i, 0, 0.132);
      f(h + t, 'skewer', -6, 1.43 - i * 0.183, x, -x, i, 0, 0.117);
    }
    play(h + row.after[2], 'cast-thunder', -2, 0.78, 0.21);
  },
  rampart({ f, play, h, row }) {
    f(0.02, 'unfan', -5, 0.784, -0.26, 0.37);
    for (let i = 0; i < 5; i++) f(0.265 + 0.078 * i, 'reseat', -7, 1.21 - 0.08 * i, -0.41 + 0.14 * i);
    for (const [i, t] of [0, ...row.after].entries()) {
      f(h + t - 0.302, 'dart', -7, 0.97, 0.52, -0.18, i, 0, 0.314);
      play(h + t, 'atk-shield', -2, 0.79 + 0.087 * i, -0.17, 0.37, i);
      f(h + t, 'brace', -6, 0.79, -0.08, -0.38, i);
    }
    f(3.61, 'portcullis', -9, 1.32, 0.18);
  },
  singularity({ f, play, h, at, a, b }) {
    f(0.026, 'veil', -6, -0.72, -0.35, 0.26, 0, 0, 1.54);
    f(at, 'sink', -3, 0.712, 0.49, 0.09, 0, 0, 1.411);
    f(h - 0.67, 'crash', -4, -0.91, -0.31, 0.12, 0, 0, 0.682);
    f(h + a, 'snap', -5, 0.68, 0.26);
    play(h + b, 'cast-king-nova', -2, 0.752, 0.19);
    f(h + b + 0.035, 'sunder', -3, 0.74, 0.19, -0.51);
    f(h + b + 0.219, 'crumble', -7, 1.12, 0.31, 0.79);
  },
  incarnate({ f, play, h, at, a, b }) {
    play(0.141, 'cast-king-roar', -6, 1.372, -0.51);
    f(at - 0.264, 'skid', -5, 1.41, -0.51, -0.39);
    f(at, 'sprint', -5, 1.13, -0.57, 0.46);
    play(h, 'atk-claw', -1, 0.741, 0.46);
    f(h, 'quakebeat', -5, 0.87, 0.43);
    f(h + a + 0.06, 'skid', -4, 0.873, 0.34, 0.68);
    f(h + b, 'unveil', -7, 1.19, 0.42);
  },
  ordnance({ f, play, h, at, a }) {
    f(0.06, 'portcullis', -5, 1.21, -0.41);
    for (let i = 0; i < 4; i++) f(0.315 + i * 0.2, 'ratchet', -4, 1.42 - 0.13 * i, -0.41 + i * 0.13);
    f(at - 0.23, 'brace', -3, 0.82, -0.21);
    f(at, 'discharge', -1, 0.73, -0.33, 0.42);
    f(at + 0.03, 'dart', -5, 0.881, -0.27, 0.691);
    play(h, 'cast-king-crash', -2, 0.81, 0.57);
    f(h + a, 'fall', -8, 1.451, 0.69, -0.13);
    f(h + 0.656, 'reseat', -6, 0.65, -0.31);
  },
  exchange({ f, play, h, at, a, b }) {
    f(0.084, 'signal', -9, 1.27, 0.43);
    for (const i of [-1, 1]) {
      f(at, 'whisk', -4, 1.33 + 0.31 * i, i * 0.674, -i * 0.67);
      f(h, 'shiver', -9, 1.31 - 0.25 * i, -i * 0.51);
    }
    play(h, 'cast-echo', -5, 1.12, 0.34);
    play(h + a, 'atk-guard', -3, 0.92, 0.38);
    play(h + b, 'cast-mend', -9, 1.08, -0.43);
  },
  bastion({ f, play, h, beats }) {
    f(0.08, 'uprooted', -6, 0.73, -0.39);
    for (const [i, time] of rhino.entries()) {
      const pan = i < 4 ? -0.43 + 0.167 * i : 0.46 - 0.067 * (i - 4);
      f(time, 'quakebeat', i < 4 ? -10 : -14, 0.81 + 0.052 * Math.cos(i * 2.72), pan);
    }
    play(h, 'cast-stomp', -1, 0.786, 0.41);
    f(h, 'crash', -4, 0.814, 0.31, 0.53);
    f(h + 0.39, 'skid', -5, 0.78, 0.27, 0.62);
    play(h + beats[2], 'cast-bulwark', -8, 0.89, -0.16);
  },
  hunt({ f, play, h }) {
    for (const side of [-1, 1]) {
      f(0.143, 'howl', -10, 1.232 + 0.12 * side, -side * 0.32);
      f(0.3, 'sprint', -7, 1.34, -0.47, 0.76 * side);
      const t = h + (side > 0 ? 0.058 : 0);
      f(t - 0.183, 'stoop', -4, 1.74, side * 0.72, -0.21 * side);
      play(t, 'atk-claw', -3, 1.08 - side * 0.174, 0.21 * side, -0.39 * side);
      f(t + (side > 0 ? 0.204 : 0.428), 'skid', -6, 1.21, -0.28 * side, -0.72 * side);
    }
  },
  kitsune({ f, play, h, at, beats }) {
    f(0.042, 'unfan', -5, 0.815, -0.47, 0.13);
    for (const side of [-1, 1]) f(at, 'veil', -7, 1.47 + side * 0.17, -0.26, 0.64 * side);
    for (const [i, t] of beats.entries()) {
      const p = 0.61 * Math.sin(i * 3.67);
      f(h + t - 0.241, 'whisk', -8, 1.91 - i * 0.128, p, 0.23);
      play(h + t, 'cast-flare', -6, 1.23 - i * 0.061, 0.31, p);
    }
  },
  coil({ f, play, h, at, beats }) {
    f(0.083, 'scrape', -5, 0.64, -0.5, 0.51);
    f(at, 'tether', -7, 0.835, 0.39, -0.21);
    f(h - 0.42, 'cinch', -6, 0.71, -0.51, 0.39);
    f(h, 'grasp', -2, 0.682, 0.26);
    f(h + 0.34, 'whisk', -3, 0.695, -0.53, 0.79);
    play(h + beats[1], 'atk-maul', -2, 0.87, 0.44);
    f(h + beats[2], 'crumble', -7, 0.9, 0.62, -0.37);
  },
  cavalry({ f, h, beats }) {
    for (const [i, time] of horse.entries()) {
      const p = -0.78 * Math.cos((time - 0.42) * 1.166);
      f(time, 'quakebeat', -13, 1.37 + 0.17 * Math.cos(i), p);
      f(time + 0.056, 'rivet', -14, 1.15 + 0.08 * (i % 5), p * 0.82);
    }
    for (const [i, t] of beats.entries()) {
      const d = i > 2 ? -1 : 1;
      f(h + t - 0.145, 'sprint', -7, 1.66, -d * 0.19, d * 0.52);
      f(h + t, 'impale', -3, 1.17 - i * 0.052, 0.23, d * 0.57);
    }
  },
  howdah({ f, play, h, beats }) {
    for (const [i, time] of elephant.entries()) f(time, 'quakebeat', -8, 0.602 + 0.049 * (i % 2), -0.53 + 0.055 * i);
    for (const [i, t] of beats.entries()) {
      const x = h + t;
      f(x - 0.919, 'ratchet', -6, 0.931, i * 0.27 - 0.44);
      f(x - 0.397, 'cinch', -5, 1.52, -0.21);
      play(x - 0.263, 'atk-longbow', -2, 0.716, -0.26, 0.62);
      f(x, 'skewer', -3, 0.841, 0.52);
      f(x + 0.084, 'reseat', -4, 0.76, -0.19);
    }
  },
  swift({ f, h, beats }) {
    f(0.032, 'unfan', -5, 1.17, -0.34);
    for (const [i, t] of beats.entries()) {
      const x = h + t;
      const p = 0.37 * Math.cos(i * 2.31);
      f(x - 0.343, 'dart', -7, 1.252, 0.69, p);
      f(x - 0.209, 'whisk', -5, 1.671, -0.341, p);
      f(x, 'snap', -4, 1.331 + i * 0.058, p);
      f(x, 'shatter', -7, 1.706 - 0.071 * i, p, -p);
    }
  },
  sovereign({ f, play, h, at, beats }) {
    f(0.061, 'delve', -4, 0.744, -0.37);
    for (let i = 0; i < 9; i++)
      play(0.17 + 0.141 * i, 'cast-ribs', -9, 1.49 - 0.089 * i, 0.41 * Math.cos(2.72 * i), 0.07, i);
    play(1.387, 'cast-knell', -6, 0.637, -0.13);
    f(1.716, 'heart', -4, 0.771, 0.04);
    f(at - 0.013, 'sunder', -4, 0.89, -0.28, 0.61, 0, 0.027, 0.289);
    play(h, 'cast-king-crash', -2, 0.684, 0.41);
    f(h, 'seventh', -1, 0.648, 0.27);
    f(h + 0.142, 'ridge', -4, 0.734, 0.24, 0.79);
    for (const x of beats.slice(2)) f(h + x, 'clutch', -5, 0.937, 0.67, -0.14);
  },
  beacon({ f, play, h, beats }) {
    for (let i = 0; i < 5; i++) f(0.1 + i * 1.09, 'ruffle', -12, 0.891, 0.61 * Math.sin(i), 0.46);
    play(0.47, 'cast-blessing', -9, 1.26, -0.34, 0.56);
    for (const [i, t] of beats.entries()) {
      play(h + t, 'cast-mend', -8, 1.11 + i * 0.075, 0.43, 0.22);
      f(h + t + 0.116, 'shiver', -15, 1.21, 0.24, -0.52);
    }
  },
  ark({ f, play, h, beats }) {
    f(0.072, 'gush', -8, 0.467, 0.74, -0.14);
    f(0.728, 'howl', -6, 0.472, 0.53, -0.54);
    f(h - 0.236, 'plunge', -7, 0.62, 0.61, 0.29);
    play(h, 'atk-water', -6, 0.751, 0.31);
    f(h + 0.421, 'wing', -5, 0.596, 0.47, -0.49);
    f(h + 1.53, 'draught', -5, 0.65, 0.32, -0.61);
    f(h + beats[2], 'splash', -7, 0.662, -0.49, -0.73);
    play(h + beats[2], 'cast-mend', -8, 0.946, -0.43);
  },
};

export function take(key, row, play) {
  const h = row.hit;
  const [a, b] = row.after;
  const f = (time, clip, ...params) => play(time, `calamity:${clip}`, ...params);
  cues[key]({ row, play, f, h, at: h + row.launch, a, b, beats: [0, ...row.after] });
}
