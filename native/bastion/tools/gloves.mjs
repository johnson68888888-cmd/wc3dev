// Vacant islands on each 2048 master, in pixels. One chart per palm, finger and thumb, with a margin for mips.
// The glove of the archer exposes the last two finger joints.
const swatches = {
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

function traits(row, chart, u, v) {
  const palm = chart === 0;
  const thumb = chart === 2;
  const x = Math.abs(u - 0.5);
  const raised = soft(x, 0.19);
  const tip = v > 0.33 && !palm;
  const hide = row[4] && (!row[5] || !tip);
  const dye = hide && row[5] ? row[5] : row[3];
  const rim = palm ? 0.76 + 0.23 * raised : 0.7 + 0.33 * raised;
  const sine = Math.sin(Math.round(47 * u) * 15643 + Math.round(61 * v) * 779);
  const crease = folds(palm, thumb, u, v, !!row[5] && !palm);
  const warmth = soft(v - 0.41, 0.09) + soft(v - 0.66, 0.075);
  const nail = hide || palm ? 0 : plain((1 - (x / 0.12) ** 2 - ((v - 0.861) / 0.109) ** 2) * 3);
  const bed = hide || palm ? 0 : soft((x / 0.123) ** 2 + ((v - 0.858) / 0.117) ** 2 - 1, 0.27);
  const ridge = 0.012 * Math.sin(148 * v + 18 * u) + 0.021 * sine;
  const accent = stitching(hide, palm, x, v, raised);
  const grain = ridge * (hide ? 1.46 : 0.83);
  const shade = rim - crease * 0.155 - bed * 0.18 + grain + 0.04 * warmth;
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
    const warm = hide || i ? 0 : warmth * 6;
    const tone = mix(c * shade + warm, c + 24 + 8 * v, nail);
    return accent ? mix(tone, row[4][i], accent) : tone;
  });
}

export function stain(key, bytes, width) {
  const id = key.replace(/-(orm|n)$/, '');
  const layer = key === id ? 0 : key.endsWith('-n') ? 1 : 2;
  const row = swatches[id];
  if (!row) return bytes;
  const scale = width / 2048;
  for (let i = 0; i < 3; i++) {
    const [cx, cy] = row[i];
    for (let j = -26 * scale; j < 26 * scale; j++)
      for (let k = -26 * scale; k < 26 * scale; k++) {
        const u = plain(0.5 + (k + 0.5) / (40 * scale));
        const v = plain(0.5 + (j + 0.5) / (40 * scale));
        const at = 4 * ((cy * scale + j) * width + cx * scale + k);
        bytes.set([...pixel(row, i, layer, u, v).map(byte), 255], at);
      }
  }
  return bytes;
}
