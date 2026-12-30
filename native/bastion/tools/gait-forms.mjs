// Corrections of whole walks, per body. `shift`: these joints and all they carry swing half a round later, because the
// clip moved the arm and the leg of one side forward together. `counter`: this joint turns against the hips instead of
// riding along on them, so many times as far. `legs`: the thighs swing so many times as far, for whoever
// scurried in tiny steps under a body that travels faster (then run gait.mjs write).
const both = ['ClavL', 'ClavR'];
const hired = ['L_Clavicle', 'R_Clavicle'];

export const FORMS = {
  'walker-a': { counter: ['Spine', 0.5] },
  'visitor-tomb-oak': { counter: ['Waist', 0.3] },
  'hammer-guard': { shift: hired },
  'hire-colossus': { shift: hired },
  'hire-ivory-priestess': { shift: hired, legs: 1.5 },
  'horde-C01': { shift: both },
  'horde-C02': { shift: both },
  'visitor-arc-E05R': { shift: both, legs: 1.5 },
  'visitor-arc-U01': { legs: 1.5 },
  'visitor-arc-U02': { legs: 1.4 },
  'visitor-arc-U03': { legs: 1.7 },
  'visitor-arc-U04': { legs: 1.5 },
  'visitor-arc-U05': { legs: 1.5 },
  'visitor-arc-U06': { legs: 1.8 },
  'visitor-PB': { legs: 1.45 },
};
