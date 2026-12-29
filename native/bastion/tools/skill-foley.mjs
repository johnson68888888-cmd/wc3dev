// Time the stereo field to the contacts. All source cuts are from the game's non-musical effects banks.
function tempest({ hit: h, after: [b, c, end] }, play) {
  play(0.03, 'arc-peakbolts', -6, 0.75, -0.31, 0.54);
  play(h - 0.7, 'cast-wind-down', -10, 0.78, 0.5, -0.3);
  for (const [i, t] of [0, b, c].entries()) {
    const pan = [-0.46, 0.06, 0.47][i];
    play(h + t - 0.028, 'atk-shock', -3, 0.94 + i * 0.11, pan, pan * 0.7, i);
    play(h + t, 'calamity:discharge', -7, 1.31 - i * 0.19, pan, -pan);
  }
  play(h + c + 0.14, 'arc-charged', -8, 1.24);
  play(h + end, 'cast-thunder', -1, 0.81);
  play(h + end + 0.128, 'cast-king-echo', -10, 0.73, 0.21, -0.51);
  play(h + end + 0.47, 'cast-thunder', -16, 0.67, -0.51, 0.53);
}

function glacier({ hit: h, after: [rim, shatter] }, play) {
  play(0.012, 'calamity:inhale', -8, 1.33, -0.45, 0.01);
  play(h - 0.146, 'cast-frostnova', -6, 0.91);
  play(h, 'calamity:freeze', -2, 0.85, -0.32, 0.24);
  play(h + 0.09, 'arc-sunice', -7, 1.04, 0.61, -0.72);
  play(h + rim, 'calamity:ridge', -9, 1.5, -0.53, 0.32);
  play(h + shatter - 0.42, 'calamity:shiver', -6, 1.19);
  play(h + shatter, 'calamity:shatter', -1, 0.87);
  for (let i = 0; i < 7; i++) {
    const pan = Math.cos(7.2 * i);
    play(h + shatter + 0.12 * i, 'atk-freeze', -9 - i, 0.87 + 0.109 * i, pan, pan * 0.74, i);
  }
}

function firestorm({ hit: h, after: [mid, end] }, play) {
  play(0, 'cast-flare', -8, 1.24, -0.65, 0);
  play(h - 0.25, 'calamity:kindling', -5, 0.91, -0.7, 0.3);
  play(h, 'cast-cyclone', -2, 0.86, -0.49, 0.51);
  play(h + 0.16, 'cast-fire-trail', -6, 0.77, -0.63, 0.59);
  play(h + mid, 'calamity:boiler', -11, 1.54, 0.21, -0.19);
  play(h + end, 'lord:burst', -4, 0.93, 0.37, -0.37);
  play(h + end + 0.103, 'cast-flare-burn', -7, 0.97, -0.26, 0.44);
  play(h + end + 0.27, 'cast-wind-break', -11, 0.71, 0.58, -0.5);
}

function gate({ hit: h, after }, play) {
  play(0.021, 'calamity:delve', -3, 0.884);
  play(h - 0.694, 'cast-knell-rise', -8, 0.879, -0.63, 0.29);
  play(h - 0.31, 'cast-ribs', -7, 0.81);
  play(h, 'arc-gate', -3, 0.88);
  play(h + 0.12, 'calamity:portcullis', -6, 1.13, 0.52, -0.23);
  for (const [i, t] of after.slice(0, 3).entries()) {
    play(h + t, 'cast-raiseghoul', -9 - i, 1.26 - 0.131 * i, 0, 0.58 * (i - 1), i, 0, 1.12);
  }
  play(h + after[2] + 0.3, 'calamity:howl', -11, 0.826, 0.37, -0.41);
  play(h + after[3], 'arc-shut', -3, 0.83);
  play(h + after[3] + 0.44, 'calamity:crumble', -8, 1.1, -0.22, 0.43);
}

function briar({ hit: h, after: [bind, lock, breakOut] }, play) {
  play(0.04, 'cast-stag-bloom-warn', -7, 1.31);
  play(h - 0.132, 'calamity:sprout', -5, 1.04, 0.35, -0.48);
  play(h, 'calamity:uprooted', -3, 0.89);
  play(h + bind - 0.05, 'calamity:thorns', -6, 1.04, -0.514, 0.253);
  play(h + bind + 0.11, 'cast-thorns', -7, 0.87, 0.52, -0.58);
  play(h + lock, 'calamity:clutch', -4, 0.83);
  play(h + lock + 0.26, 'arc-leaf', -9, 1.24, -0.4, 0.61);
  play(h + breakOut, 'calamity:snap', -3, 0.996);
  play(h + breakOut + 0.291, 'arc-leaf', -6, 0.82, 0.53, -0.46);
}

function rift({ hit: h, after: [b, c, end] }, play) {
  play(0.012, 'atk-draw', -4, 1.41, -0.28, -0.13, 0, 0, 0.23);
  for (const [j, t] of [0, b, c].entries()) {
    const s = j % 2 === 0 ? 0.79 : -0.66;
    play(h + t - 0.06, 'blade-pass', -7, 1.54 + j * 0.15, -s, s, j, 0.022, 0.113);
    play(h + t, 'calamity:blinkcut', -3, 1.48 - j * 0.13, s * 0.6, -s, j, 0.05, 0.101);
    play(h + t, 'arc-ripped', -3, 1.41 - j * 0.17, 0.06, s, 0, 0.048, 0.105);
    play(h + t, 'calamity:sunder', -5 + j * 0.84, 1.26 - j * 0.092, s * 0.31, 0, 0, 0.134, 0.108);
  }
  play(h + end, 'arc-sundered', -2, 0.87);
  play(h + end + 0.013, 'cast-gale-hit', -5, 0.782);
  play(h + end + 0.056, 'calamity:shatter', -5, 1.397, -0.49, 0.57);
  play(h + end + 0.217, 'cast-rewind', -13, 1.26, 0.73, -0.58);
}

function seraph({ hit: h, after }, play) {
  play(0, 'calamity:ruffle', -7, 0.81, -0.5, 0.5);
  play(h - 0.797, 'cast-blessing', -6, 0.91);
  play(h - 0.231, 'calamity:unveil', -4, 0.93);
  play(h, 'calamity:wing', -3, 0.82, -0.11, 0.33);
  play(h + 0.091, 'cast-awake-sun', -9, 1.22);
  for (const [j, t] of after.entries()) {
    const s = 0.51 * (j - 1);
    play(h + t, 'cast-mend', -2, 1.06 + 0.12 * j, s);
    play(h + t + 0.138, 'calamity:wing', -12, 1.19 - 0.13 * j, s, -s);
  }
  play(h + after[2] + 0.476, 'calamity:furl', -7, 0.85, 0.31, -0.32);
  play(h + after[2] + 1.21, 'body-robe-step', -8, 0.9, -0.07);
}

function bloodmoon({ hit: h, draw, after }, play) {
  play(0.06, 'calamity:knell', -8, 0.746, 0.13, -0.36);
  play(h - 0.57, 'calamity:carmine', -6, 0.91);
  play(h, 'calamity:bats', -4, 0.8, -0.65, 0.67);
  play(h + 0.27, 'calamity:draught', -6, 0.84, 0.55, -0.28);
  for (const [j, t] of after.slice(0, 3).entries()) {
    play(h + draw[j], 'calamity:tether', -9 - j, 1.17 - 0.17 * j, (j - 1) * 0.64, -0.37);
    play(h + t, 'calamity:heart', -4, 1.169 - 0.11 * j, -0.24);
  }
  play(h + after[3], 'calamity:ruby', -4, 0.764);
  play(h + after[3] + 0.218, 'calamity:veil', -8, 1.11, 0.25, -0.41);
}

export const foley = { tempest, glacier, firestorm, gate, briar, rift, seraph, bloodmoon };
