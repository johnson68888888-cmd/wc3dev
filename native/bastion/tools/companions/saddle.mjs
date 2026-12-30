// The rider keeps his knees open over the saddle and gives with every bound of the horse.
import { keyed } from './limbs.mjs';
import { crest, TAU } from './skeleton.mjs';

// time | up, forward, hip lean, hip roll | waist lean | chest lean, turn | head lean, turn | lance arm forward, elbow
const SEAT = [0, 0, 0, 0, 0.08, 0.09, -0.06, -0.12, 0.12, -0.38, -1.04];
const thrust = [
  [0, ...SEAT],
  [0.27, 0.006, -0.02, -0.02, 0, -0.03, 0, 0.26, 0.02, -0.16, 0.02, -1.42],
  [0.42, 0.014, 0, 0.03, 0, 0.1, 0.12, 0.08, -0.14, 0, -0.5, -1.05],
  [0.54, 0.012, 0.02, 0.06, 0, 0.2, 0.24, -0.3, -0.36, 0.32, -1.08, -0.5],
  [0.68, 0.004, 0.012, 0.05, 0, 0.18, 0.2, -0.24, -0.3, 0.26, -0.98, -0.56],
  [1, ...SEAT],
];
const jolt = [
  [0, ...SEAT],
  [0.24, 0.004, -0.02, -0.05, 0.05, -0.12, -0.16, 0.2, -0.2, 0, -0.62, -1.2],
  [0.55, 0, 0, 0, 0, 0.13, 0.17, -0.1, 0, 0.1, -0.42, -1],
  [1, ...SEAT],
];
// The horse carries the seat down with it, so the hips keep still here.
const unseated = [
  [0, ...SEAT],
  [0.2, 0.01, 0, 0, 0, -0.12, -0.18, 0.2, -0.24, 0, -0.5, -0.9],
  [0.5, 0, 0, 0, 0, 0.2, 0.3, 0.1, 0.34, 0, -0.1, -0.5],
  [0.86, 0, 0, 0, 0, 0.22, 0.26, 0.05, 0.36, 0.2, 0.1, -0.3],
  [1, 0, 0, 0, 0, 0.2, 0.24, 0.05, 0.3, 0.2, 0.1, -0.3],
];

export function mount(clip, t) {
  const rows = { Attack: thrust, Hit: jolt, Die: unseated }[clip];
  const row = rows ? keyed(rows, t) : [...SEAT];
  const turnover = TAU * t;
  let rein = 0;
  if (clip === 'Walk') {
    // He leaves the saddle as the horse gathers and sinks back into it over the fore support.
    const rise = Math.cos(turnover - 5.7);
    row[0] += 0.014 + 0.012 * rise;
    row[2] += 0.05 + 0.045 * rise;
    row[4] += 0.05 + 0.06 * Math.cos(turnover - 6.1);
    row[5] += 0.06 + 0.075 * Math.cos(turnover - 6.6);
    row[7] -= 0.15 + 0.15 * Math.cos(turnover - 6.3);
    row[9] += 0.09 * Math.cos(turnover - 6.7);
    rein = 0.2 * Math.cos(turnover - 6);
  } else if (clip === 'Idle') {
    const air = 0.5 - 0.5 * Math.cos(turnover);
    row[3] += 0.014 * Math.sin(turnover);
    row[5] -= 0.03 * air;
    row[6] += 0.03 * Math.sin(turnover);
    row[8] += 0.2 * Math.tanh(2 * Math.sin(turnover - 0.6));
  } else if (clip === 'Arrive') {
    const bow = crest(0, 0.24, 0.72, t);
    row[4] += 0.16 * bow;
    row[5] += 0.2 * bow;
    row[7] += 0.12 * bow;
  }
  const [up, on, lean, roll, waist, chest, chestTurn, head, headTurn, lance, elbow] = row;
  const pose = {
    Base: [lean, 0, roll, 0, up, on],
    Waist: [waist, chestTurn * 0.4, -roll * 0.2],
    Chest: [chest, chestTurn * 0.6, -roll * 0.2],
    Crown: [head, headTurn, 0],
  };
  for (const s of [-1, 1]) {
    // The knees stay on the saddle, so the thighs give back what the hips have leant.
    pose[`Thigh${s}`] = [-0.943 - lean, -s * 0.32, s * 0.445];
    pose[`Knee${s}`] = [1.04 + lean * 0.4 - up * 5, 0, -s * 0.15];
    pose[`Foot${s}`] = [-0.09 + lean * 0.5, 0, -s * 0.16];
    pose[`Arm${s}`] = [s > 0 ? lance : -0.52 - rein, s * 0.32, -s * 0.217];
    pose[`Elbow${s}`] = [s > 0 ? elbow : -0.92 + rein * 0.8, 0, -s * 0.22];
  }
  return pose;
}
