// Rehearsal only. Layer quiet, non-musical cuts from the existing effects banks over the six footfalls.
const texture = {
  sunward: ['cast-blessing', 'cast-aura', 'atk-shield', 'calamity:furl'],
  verdure: ['arc-bloom', 'cast-mend', 'arc-leaf', 'calamity:sprout'],
  hoarfrost: ['cast-windwalk', 'cast-frostnova', 'calamity:shiver', 'arc-sunice'],
  cinder: ['cast-flare', 'cast-fire-trail', 'calamity:kindling', 'cast-flare-burn'],
  dynamo: ['arc-peakbolts', 'calamity:discharge', 'arc-charged', 'atk-shock'],
  tailwind: ['cast-windwalk', 'cast-slipstream', 'calamity:wing', 'calamity:ruffle'],
  sanguine: ['calamity:carmine', 'calamity:draught', 'calamity:heart', 'calamity:tether'],
  haunting: ['cast-deathaura', 'cast-knell-rise', 'calamity:howl', 'calamity:veil'],
};

// Use the quiet tail of the nova and stop before the impact at the end of the fire trail.
const wind = {
  hoarfrost: { trim: 0.539, gain: -11, speed: 0.639 },
  cinder: { trim: 0.735, gain: -13, speed: 0.973 },
};

export function field(key, { hit, after: [start, finish, end], period }, play) {
  const [opening, , , close] = texture[key];
  const outside = wind[key];
  play(0.042, opening, outside ? -15 : -10, 0.89, -0.32, 0.23);
  for (let i = 0; i < 6; i++) {
    const contact = hit + start + ((finish - start) * i) / 6;
    play(contact - 0.018, 'body-robe-step', -3, 0.97 + (i % 3) * 0.062, i % 2 ? 0.14 : -0.17, 0, i);
  }
  pulses(key, hit, end, period, play);
  play(hit + end, close, outside ? -20 : -13, 0.83, 0.3, 0);
}

// Four pulses at lower gain. Carry the last releases through the loop boundary.
export function bed(key, { period, life }, play) {
  pulses(key, 0, life, period, (when, sample, gain, ...args) => {
    play(when, sample, gain - 4, ...args);
    play(when - life, sample, gain - 4, ...args);
  });
}

function pulses(key, hit, end, period, play) {
  const [, air, accent] = texture[key];
  for (let i = 0; i * period < end; i++) {
    const when = hit + i * period;
    const pan = Math.sin(i * 3.69 + 0.37) * 0.54;
    if (wind[key]) {
      const { trim, gain, speed } = wind[key];
      const span = Math.min(period * 1.071, end - i * period);
      play(when, air, gain, speed, -pan, pan, i, trim, span);
      play(when + period * 0.183, accent, -16, 0.79 + 0.087 * (i % 3), pan, -pan, i);
      continue;
    }
    play(when, accent, key === 'sanguine' ? -9 : -14, 0.96 + 0.09 * Math.sin(2.71 * i), pan, -pan, i);
    if (key === 'dynamo') {
      for (const phase of [1, 2]) play(when + (period * phase) / 3, 'atk-shock', -21, phase * 0.24 + 1, -pan, pan);
    }
    if (i % 2 === 0) play(when + 0.19, air, -13, 0.74 + 0.063 * i, -0.34, 0.38, 0, 0, end - i * period);
  }
}
