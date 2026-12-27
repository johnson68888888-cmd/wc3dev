// Motion, wounds and falls inside sfx-bodies.mp3, in playback order.
import type { SfxAtlas } from '@wc3dev/sfx';

export const BODY_SLICES = {
  'body-light-step': [
    [0.096, 0.489375],
    [0.777375, 0.430104],
    [1.399479, 0.365083],
  ],
  'body-light-wound': [
    [1.956562, 0.530292],
    [2.678854, 0.604083],
    [3.474937, 0.646521],
  ],
  'body-light-die': [[4.313458, 1.552083]],
  'body-heavy-step': [
    [6.057542, 0.91],
    [7.159542, 0.594021],
    [7.945563, 0.497333],
  ],
  'body-heavy-wound': [[8.634896, 0.76]],
  'body-heavy-die': [[9.586896, 1.910396]],
  'body-robe-step': [
    [11.689292, 0.418083],
    [12.299375, 0.466667],
    [12.958042, 0.4815],
  ],
  'body-robe-wound': [[13.631542, 0.571438]],
  'body-robe-die': [[14.394979, 3.156062]],
  'body-metal-step': [[17.743042, 0.914729]],
  'body-metal-wound': [[18.849771, 0.613875]],
  'body-metal-die': [[19.655646, 2.265125]],
  'body-flesh-step': [[22.112771, 0.797708]],
  'body-flesh-wound': [[23.102479, 0.613875]],
  'body-flesh-die': [
    [23.908354, 2.020833],
    [26.121188, 1.29125],
    [27.604437, 0.780667],
    [28.577104, 1.251229],
    [30.020333, 1.162],
    [31.374333, 1.112083],
  ],
  'body-stone-step': [
    [32.678417, 0.97675],
    [33.847167, 0.615396],
    [34.654562, 0.647062],
  ],
  'body-stone-wound': [[35.493625, 0.606271]],
  'body-stone-die': [[36.291896, 2.833333]],
  'body-beast-step': [[39.317229, 1.655375]],
  'body-beast-wound': [[41.164604, 0.571438]],
  'body-beast-die': [[41.928042, 1.516063]],
  'body-tree-step': [[43.636104, 1.655375]],
  'body-tree-wound': [[45.483479, 0.613875]],
  'body-tree-die': [[46.289354, 2.302812]],
  'body-bug-step': [[48.784167, 1.564667]],
  'body-bug-wound': [[50.540833, 0.612354]],
  'body-bug-die': [[51.345188, 2.657417]],
  'body-tide-step': [
    [54.194604, 1.519396],
    [55.906, 0.608708],
    [56.706708, 0.553396],
  ],
  'body-tide-wound': [[57.452104, 0.613875]],
  'body-tide-die': [[58.257979, 2.770833]],
  'body-wings-step': [[61.220813, 1.519396]],
  'body-wings-wound': [[62.932208, 0.517375]],
  'body-wings-die': [[63.641583, 2.833333]],
  'body-giant-step': [[66.666917, 1.519396]],
  'body-giant-wound': [[68.378313, 0.613875]],
  'body-giant-die': [[69.184187, 3.156062]],
  'walk-march': [[72.53225, 2.12]],
  'walk-hoof': [[74.84425, 3.58]],
  'walk-wet': [[78.61625, 2.05]],
  'walk-hover': [[80.85825, 3.53]],
  'walk-stride': [[84.58025, 2.64]],
} as const satisfies SfxAtlas;

export const BURDEN_AND_GLIDE = {
  'body-burden-step': [[480.095604, 0.684521]],
  'body-burden-wound': [[480.972125, 0.983104]],
  'body-burden-die': [[482.147229, 3.105771]],
  'glide-sky-falcon': [
    [485.445, 0.566937],
    [486.203937, 0.588667],
  ],
  'glide-sky-mender': [
    [486.984604, 0.661021],
    [487.837625, 0.602],
  ],
  'glide-scarlet-veil': [
    [488.631625, 0.742667],
    [489.566292, 0.787896],
  ],
  'glide-arcane-goddess': [
    [490.546187, 1.122917],
    [491.861104, 1.103583],
  ],
} as const satisfies SfxAtlas;
