// The six wings borrow only non-musical cuts from the game's combat, footsteps and calamity banks.
import { readFileSync as read } from 'node:fs';

const sheet = JSON.parse(read('native/bastion/client/skills/flight/beats.json'));
const [start, idle, run, air, charge, fold, life] = sheet.marks;
const cues = {
  empyrean: ['cast-blessing', 'calamity:unveil', 'cast-awake-sun', 'cast-mend'],
  fallen: ['calamity:bats', 'calamity:knell', 'calamity:wing', 'cast-flare-burn'],
  abyss: ['calamity:inhale', 'calamity:boiler', 'lord:burst', 'calamity:crumble'],
  arsenal: ['atk-draw', 'arc-gather', 'calamity:stormsteel', 'calamity:rainsteel'],
  nebula: ['cast-echo', 'wave-moon', 'arc-sundered', 'calamity:shiver'],
  shroud: ['calamity:carmine', 'calamity:heart', 'calamity:clutch', 'calamity:veil'],
};
function wings(key, play) {
  const [rise, draw, strike, end] = cues[key];
  const heavy = key === 'abyss';
  const metal = key === 'arsenal';
  const beat = metal ? 'blade-pass' : 'calamity:wing';
  const pitch = heavy ? 0.69 : key === 'empyrean' ? 1.19 : 0.94;
  play(start + 0.08, rise, -8, pitch, -0.31, 0.37);
  for (let i = 0; i < 3; i++) {
    const pan = (i - 1) * 0.57;
    play(idle - 1.13 + i * 0.32, metal ? 'atk-draw' : 'calamity:ruffle', -10, pitch + i * 0.09, pan, -pan, i);
    play(air + 0.22 + 0.91 * i, beat, -8, pitch + 0.04 * i, pan, -pan, i);
  }
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 0.16 : -0.16;
    play(run + 0.17 + 0.265 * i, 'body-robe-step', -6, 0.96 + (i % 3) * 0.04, side, side, i);
  }
  play(charge - 0.25, 'calamity:skid', -11, pitch);
  play(charge + 0.11, draw, -7, pitch, 0.23, -0.33);
  if (metal) play(sheet.impact - 0.38, 'arc-descend', -5, 1.24);
  play(sheet.impact - 0.12, beat, -4, pitch, -0.61, 0.56);
  play(sheet.impact, strike, -4, heavy ? 0.91 : 1.01);
  play(sheet.impact + 0.26, end, -9, 1.13, 0.49, -0.58);
  play(fold + 0.09, 'calamity:furl', -8, pitch, -0.21, 0.29);
  play(fold + 0.54, end, -13, 0.81);
}
export function mixWings(render) {
  for (const key of Object.keys(sheet.wings)) render(key, { life }, (_, play) => wings(key, play));
}
