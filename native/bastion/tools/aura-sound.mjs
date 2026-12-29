// Rehearsal only. Layer quiet, non-musical cuts from the existing effects banks over the six footfalls.
const texture = {
  sunward: ['cast-blessing', 'cast-aura', 'atk-shield', 'calamity:furl'],
  verdure: ['arc-bloom', 'cast-mend', 'arc-leaf', 'calamity:sprout'],
  hoarfrost: ['cast-frostnova', 'calamity:shiver', 'arc-sunice', 'atk-frost'],
  cinder: ['cast-flare', 'cast-fire-trail', 'calamity:kindling', 'cast-flare-burn'],
  dynamo: ['arc-peakbolts', 'calamity:discharge', 'arc-charged', 'atk-shock'],
  tailwind: ['cast-windwalk', 'cast-slipstream', 'calamity:wing', 'calamity:ruffle'],
  sanguine: ['calamity:carmine', 'calamity:draught', 'calamity:heart', 'calamity:tether'],
  haunting: ['cast-deathaura', 'cast-knell-rise', 'calamity:howl', 'calamity:veil'],
};

export function field(key, { hit, after: [start, finish, end], period }, play) {
  const [opening, , , close] = texture[key];
  play(0.042, opening, -10, 0.89, -0.32, 0.23);
  for (let i = 0; i < 6; i++) {
    const contact = hit + start + ((finish - start) * i) / 6;
    play(contact - 0.018, 'body-robe-step', -3, 0.97 + (i % 3) * 0.062, i % 2 ? 0.14 : -0.17, 0, i);
  }
  pulses(key, hit, end, period, play);
  play(hit + end, close, -13, 0.83, 0.3, 0);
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
    play(when, accent, key === 'sanguine' ? -9 : -14, 0.96 + 0.09 * Math.sin(2.71 * i), pan, -pan, i);
    if (key === 'dynamo') {
      for (const phase of [1, 2]) play(when + (period * phase) / 3, 'atk-shock', -21, phase * 0.24 + 1, -pan, pan);
    }
    if (i % 2 === 0) play(when + 0.19, air, -13, 0.74 + 0.063 * i, -0.34, 0.38, 0, 0, end - i * period);
  }
}
