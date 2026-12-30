// Bend the prods and pull the real string back to the trigger, then let it snap past rest and ring down.
import { smooth } from './skeleton.mjs';

export function drawBow(r) {
  for (const side of [-1, 1]) r.joint(`Arm${side}`, 'Base', [0.05 * side, 0.19, 0.41]);
  r.joint('Lock', 'Base', [0, 0.19, -0.067]);
  r.bind((x, _y, z) => {
    const a = Math.abs(x);
    const arm = `Arm${x > 0 ? 1 : -1}`;
    const string =
      smooth(0.028, 0.044, a) * smooth(0.019, 0.005, Math.abs(z - (1.65 * a - 0.059))) * smooth(0.344, 0.274, z);
    const d = smooth(0.259, 0.049, a);
    const w = smooth(0.061, 0.19, a);
    return { Base: (1 - w) * (1 - string), [arm]: w * (1 - string) + string * (1 - d), Lock: d * string };
  });
  r.clip(
    'Attack',
    1.2,
    (t) => {
      const time = Math.max(0, t - 0.6);
      const pull = smooth(0, 0.52, t) * (1 - smooth(0.56, 0.6, t)) - 0.24 * Math.sin(96 * time) * Math.exp(-15 * time);
      const bend = 0.26 * pull;
      return { Arm1: [0, bend, 0], 'Arm-1': [0, -bend, 0], Lock: [0, 0, 0, 0, 0, -0.117 * pull] };
    },
    60,
  );
}
