// Vacant islands on each 2048 master, in pixels. One chart per palm, finger and thumb, with a margin for mips.
// The glove of the archer exposes the last two finger joints.
const swatches = {
  'visitor-HB': [
    [560, 676, 64],
    [1080, 1668, 64],
    [516, 988, 60],
    [184, 150, 126],
    [149, 113, 70],
    [47, 48, 53],
  ],
  'horde-U05': [
    [1288, 1168],
    [280, 812],
    [924, 852],
    [178, 164, 157],
  ],
  'visitor-QE': [
    [1082, 1174],
    [1298, 1162],
    [1056, 1530],
    [174, 136, 130],
  ],
  'visitor-PB': [
    [1342, 604],
    [1198, 948],
    [370, 1410],
    [46, 61, 78],
    [191, 159, 103],
  ],
  'visitor-arc-F1': [
    [1700, 340],
    [1134, 1022],
    [956, 432],
    [198, 151, 143],
  ],
  'visitor-arc-E02R': [
    [972, 766],
    [1036, 1344],
    [608, 1254],
    [50, 53, 69],
    [174, 171, 181],
  ],
  'visitor-arc-U03': [
    [1512, 1038],
    [826, 1212],
    [1310, 1188],
    [167, 115, 110],
  ],
  'visitor-arc-U02': [
    [1484, 980],
    [894, 760],
    [756, 858],
    [144, 108, 101],
  ],
  'visitor-arc-E01S': [
    [1428, 1218],
    [1372, 858],
    [1614, 1300],
    [137, 108, 109],
  ],
  'visitor-arc-U01': [
    [830, 1026],
    [912, 1096],
    [300, 252],
    [132, 77, 62],
  ],
  'visitor-arc-U04': [
    [1304, 1102],
    [456, 488],
    [650, 936],
    [163, 111, 102],
    [166, 118, 74],
    [52, 34, 28],
  ],
};

// Priest carries one staff in an atlas. Use the vacant shield slot, with a wider chart for the glove.
export const priest = [
  [512, 512, 640],
  [1536, 512, 640],
  [512, 1536, 640],
  [162, 120, 100],
  [150, 105, 65],
  [67, 44, 33],
];
export const paints = Object.keys(swatches);
export const patch = (key, i) => swatches[key][i];
const plain = (n) => Math.max(0, Math.min(1, n));
const soft = (x, radius) => Math.exp(-((x / radius) ** 2));
const byte = (v) => Math.round(Math.max(0, Math.min(255, v)));
const mix = (a, b, w) => a + (b - a) * w;

function folds(palm, thumb, u, v, seam) {
  const wave = v + 0.018 * Math.sin(10 * u + 6 * v);
  const rows = palm ? [0.18, 0.25] : thumb ? [0.28, 0.38, 0.57, 0.62] : [0.42, 0.454, 0.643, 0.685];
  let shade = 0;
  for (const y of rows) {
    const k = wave - y;
    shade += soft(k, 0.012) - 0.36 * soft(k + 0.017, 0.015);
  }
  return shade + (seam ? soft(wave - 0.32, 0.019) * 1.9 : 0);
}

function stitching(hide, palm, x, v, raised) {
  const border = hide && palm ? soft(v - 0.31, 0.022) + soft(v - 0.38, 0.011) : 0;
  const lace = hide && !palm ? soft(x - 0.178, 0.016) * plain(0.37 + Math.cos(91 * v)) : 0;
  return plain((lace * 0.85 + border * 0.93) * raised);
}

// A bronzed lozenge, double piping and punched seams on the priest's carrying glove.
function filigree(x, y) {
  const edge = Math.abs(x / 0.101 + Math.abs(y - 0.635) / 0.167 - 1);
  const border = soft(edge, 0.069) + 0.56 * soft(edge - 0.32, 0.048) * plain(0.68 + Math.cos(120 * y));
  const centre = soft(x, 0.014) * soft(y - 0.635, 0.029);
  const rivets = soft(x - 0.142, 0.006) * plain(0.39 + Math.cos(75 * y));
  return plain(0.8 * border + 0.84 * centre + 0.49 * rivets);
}

function leather(row, palm, v) {
  const tip = v > (row === priest ? 0.554 : 0.33) && !palm;
  return row[4] && (!row[5] || !tip);
}

function traits(row, chart, u, v) {
  const palm = chart === 0;
  const thumb = chart === 2;
  const x = Math.abs(u - 0.5);
  const raised = soft(x, 0.19);
  const hide = leather(row, palm, v);
  const dye = hide && row[5] ? row[5] : row[3];
  const rim = palm ? 0.76 + 0.23 * raised : 0.7 + 0.33 * raised;
  const sine = Math.sin(Math.round(47 * u) * 15643 + Math.round(61 * v) * 779);
  const crease = folds(palm, thumb, u, v, !!row[5] && !palm);
  const warmth = soft(v - 0.41, 0.09) + soft(v - 0.66, 0.075);
  const nail = hide || palm ? 0 : plain((1 - (x / 0.12) ** 2 - ((v - 0.861) / 0.109) ** 2) * 3);
  const bed = hide || palm ? 0 : soft((x / 0.123) ** 2 + ((v - 0.858) / 0.117) ** 2 - 1, 0.27);
  const ridge = 0.012 * Math.sin(148 * v + 18 * u) + 0.021 * sine;
  const trim = stitching(hide, palm, x, v, raised);
  const accent = row === priest && palm ? Math.max(0.67 * trim, filigree(x, v)) : trim;
  const grain = ridge * (hide ? 1.46 : 0.83);
  const shade =
    rim -
    crease * 0.155 -
    bed * 0.18 +
    grain +
    0.04 * warmth +
    (row === priest ? 1.2 * grain - 0.07 * crease - 0.028 : 0);
  const relief = -0.7 * crease + 0.69 * nail - 0.44 * bed + 1.54 * accent + grain * 3 + raised * 0.41;
  return { dye, shade, warmth, nail, accent, relief, hide, grain };
}

function pixel(row, chart, layer, u, v) {
  const { dye, shade, warmth, nail, accent, relief, hide, grain } = traits(row, chart, u, v);
  if (layer === 2) return [255, (hide ? 178 : 184) - 56 * nail - 42 * accent + 205 * grain, 136 * accent];
  if (layer === 1) {
    const du = traits(row, chart, u + 0.023, v).relief - relief;
    const dv = traits(row, chart, u, v + 0.023).relief - relief;
    return [127 - 31 * du, 127 - 32 * dv, 255 - 5 * (du * du + dv * dv)];
  }
  return dye.map((c, i) => {
    if (row === swatches['horde-U05']) {
      const x = Math.abs(u - 0.5);
      const pointed = chart === 0 ? 0 : plain((v - 0.619 - 0.47 * x * x) * 6.2);
      const fold = soft(v - 0.54, 0.038) + 0.59 * soft(v - 0.321, 0.036);
      const red = plain(0.76 * pointed + 0.17 * fold + 0.088 * soft(x - 0.235, 0.088));
      const tone = c * (shade - 0.012 - 0.128 * fold) - red * [27, 88, 75][i];
      const blood = [149, 51, 61][i] * (1 - 0.4 * pointed) + 24 * soft(x - 0.07, 0.05);
      return mix(tone, blood, pointed);
    }
    const warm = hide || i ? 0 : warmth * 6;
    const tone = mix(c * shade + warm, c + 24 + 8 * v, nail);
    return accent ? mix(tone, row[4][i], accent) : tone;
  });
}

export function stain(key, bytes, width, swatch, stride = width, start = 0) {
  const id = key.replace(/-(orm|n)$/, '');
  const layer = key === id ? 0 : key.endsWith('-n') ? 1 : 2;
  const row = swatch ?? swatches[id];
  if (!row) return bytes;
  const scale = width / 2048;
  for (let i = 0; i < 3; i++) {
    const [cx, cy, span = 40] = row[i];
    const halo = span * 0.5 + 6;
    for (let j = -Math.ceil(halo * scale); j < halo * scale; j++)
      for (let k = -Math.ceil(halo * scale); k < halo * scale; k++) {
        const u = plain(0.5 + (k + 0.5) / (span * scale));
        const v = plain(0.5 + (j + 0.5) / (span * scale));
        const at = start + 4 * ((cy * scale + j) * stride + cx * scale + k);
        bytes.set([...pixel(row, i, layer, u, v).map(byte), 255], at);
      }
  }
  return bytes;
}
