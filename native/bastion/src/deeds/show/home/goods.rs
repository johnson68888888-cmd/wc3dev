//! What stands by itself in the forest and in the horde's camps: resin that seeps, light over a brood, flies, a glint on
//! steel, a hearth and the glow of an altar. The web's woodland-sites, point for point; its models grow with the row's
//! size, so a point is in the units of its model.
use super::*;

const RESIN: Hue = [0.9, 0.42, 0.05];
const STEEL: Hue = [1.3, 1.3, 1.25];
const FLAME: Hue = [1.7, 0.5, 0.06];
const RUBY: Hue = [1.7, 0.05, 0.16];
const ROT: Hue = [0.3, 0.42, 0.12];
pub const LINES: [(&str, Line); 11] = [
    ("resin-jar", jar),
    ("antler-stone", stone),
    ("spider-brood", |s| rising(s, [-0.112, 0.403, -0.041], [0.6, 0.12, 0.9], 0.18)),
    ("boar-wallow", flies),
    ("beetle-husk", |s| rising(s, [0.019, 0.254, 0.061], [0.45, 0.85, 0.1], 0.2)),
    ("amber-staff", |s| rising(s, [-0.023, 0.84, -0.22], [1.6, 0.85, 0.22], 0.12)),
    ("braced-pike", pike),
    ("campfire", |s| hearth(s, [0., 0.23, 0.8])),
    ("campTotem", |s| embers(s, [0., 1.7, -0.75])),
    ("campAltar", |s| altar(s, [0.42, 0.77, -1.47])),
    ("camps", |s| {
        hearth(s, [-7., 0.23, 0.8]);
        embers(s, [0., 1.7, -0.75]);
        altar(s, [7.42, 0.77, -1.47])
    }),
];
/// A few motes rise off the source and fade.
fn rising(s: &mut Spot, p: P3, c: Hue, rise: f32) {
    let t = s.h.t;
    for i in 0..s.half(5) {
        let f = i as f32;
        let u = wrap(t * 0.3 + f / 5. + dice(i, 3) * 0.1);
        let r = 0.24 * rise;
        let q = [p[0] + (f * 2.4 + u * 3.).sin() * r, p[1] + u * rise, p[2] + (f * 2.4 + u * 3.).cos() * r];
        s.glow(q, c, 0.09, 1.3 * (u * PI).sin(), 1.4)
    }
    let size = 0.12 * s.h.size;
    s.halo(p, c, size, 0.3 + 0.1 * (t * 1.3).sin())
}
/// A slow bead runs from the lip down the side.
fn jar(s: &mut Spot) {
    let u = wrap(s.h.t / 2.6);
    let [x, y, z] = [0.241, 0.79, -0.134];
    s.glow([x, y + (0.03 - y) * u.powf(1.6), z], RESIN, 0.1 * (1. + u), 1.1, 1.5);
    s.glow([x, 0.03, z], RESIN, 0.22, 0.35 * (1. - u), 0.5)
}
/// Rot pools round the base of the stag's shrine.
fn stone(s: &mut Spot) {
    rising(s, [-0.021, 0.86, 0.012], [1.4, 0.12, 0.04], 0.25);
    let (t, r) = (s.h.t, 1.2 / s.h.size);
    for i in 0..s.half(4) {
        let u = wrap(t * 0.1 + i as f32 / 4.);
        let (sn, cs) = (i as f32 * 1.7 + u * 0.8).sin_cos();
        s.puff([cs * r, 0.07, sn * r], ROT, 1.6 + 1.2 * u, i + 5, u, 0.6)
    }
}
/// Flies wheel over the mud.
fn flies(s: &mut Spot) {
    let t = s.h.t;
    for i in 0..s.few(7, 0) {
        let a = t * (2.2 + dice(i, 1)) + i as f32 * 2.4;
        let r = (0.25 + 0.35 * dice(i, 2)) / s.h.size;
        let up = (0.2 * (a * 1.7).sin() + dice(i, 3) * 0.3) / s.h.size;
        let q = [-0.137 + a.cos() * r, 0.3 + up, -0.052 + (a * 1.3).sin() * r];
        s.puff(q, [0.02; 3], 0.06, i, 0.4, 1.)
    }
}
/// Now and then a highlight runs up the blade.
fn pike(s: &mut Spot) {
    let u = wrap(s.h.t * 0.25) / 0.2;
    if u < 1. {
        s.glow([0., 0.84 + 0.14 * u, -0.317 - 0.163 * u], STEEL, 0.12, 3. * (u * PI).sin(), 1.)
    }
}
/// The fire the camp's guards sleep round.
fn hearth(s: &mut Spot, [x, y, z]: P3) {
    let t = s.h.t;
    for k in 0..2 {
        let f = k as f32;
        let lick = 0.86 + 0.14 * (t * (3.1 + f)).sin();
        s.stand(Of::Hearth, [x, y - 0.1, z], [1.05 - f * 0.35, (1.2 + f * 0.5) * lick], 0.1, f, 1.)
    }
    s.halo([x, y + 0.5, z], FLAME, 2.4, 0.3);
    for i in 0..s.half(6) {
        let u = wrap(t * 0.55 + dice(i, 31));
        let sway = 0.3 * (u * 5. + i as f32).sin();
        s.glow([x + sway, y + 0.6 + u * 2.4, z + sway * 0.6], FLAME, 0.07, (1. - u) * 1.6, 1.6)
    }
    s.light([x, y + 1., z], FLAME, 1.5, 8.)
}
/// Sparks drift off the inlay of the totem.
fn embers(s: &mut Spot, [x, y, z]: P3) {
    let t = s.h.t;
    for i in 0..s.half(7) {
        let u = wrap(t * 0.22 + dice(i, 41));
        let (sn, cs) = (dice(i, 42) * TAU + t * 0.4).sin_cos();
        s.glow([x + cs * 0.6, y - 0.9 + 2. * u, z + sn * 0.5], FLAME, 0.07, (u * PI).sin() * 1.3, 1.5)
    }
    s.light([x, y, z + 0.6], FLAME, 0.5, 4.)
}
/// The ruby in its chalice.
fn altar(s: &mut Spot, p: P3) {
    let beat = 0.7 + 0.3 * (s.h.t * 2.1).sin();
    s.halo(p, RUBY, 1.1, 0.5 * beat);
    for i in 0..s.half(6) {
        let u = wrap(s.h.t * 0.25 + dice(i, 61));
        let (sn, cs) = (dice(i, 62) * TAU + s.h.t * 0.6).sin_cos();
        s.glow([p[0] + cs * 0.3, p[1] + 1.3 * u, p[2] + sn * 0.3], RUBY, 0.08, (u * PI).sin() * 1.5, 1.4)
    }
    s.light([p[0], p[1] + 0.4, p[2] + 0.3], RUBY, 0.8 * beat, 4.)
}
