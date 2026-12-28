//! Pieces torn out of the ground. Each wears the paint of the very spot it came from, so it is paving on a road and turf
//! on a meadow, and its broken sides show what lies beneath (client/deeds/sod.gdshader). A piece is a disc of straight
//! fractures one metre in radius: its face looks along y and its thickness goes down from there.
use super::storm::{P3, add, cross, mul, unit};
pub type Row = [f32; 16];
/// No more of them at once, here and in the other hall.
const ROOM: usize = 760;
/// Steps to the metre of how far a piece may have flown, and how far that is.
const STEP: f32 = 128.;
const FAR: f32 = 15.9;

/// What is known of one piece besides where it is.
#[derive(Clone, Copy, Default)]
pub struct Piece {
    /// Where it lay, in the world's metres, and which way its z looked.
    pub rest: [f32; 2],
    pub yaw: f32,
    pub seed: i32,
    /// Fire under it, and how wet with blood its broken sides are, 0..1.
    pub heat: f32,
    pub wet: f32,
}
/// `lens`: metres of the world to one of those that `p` is told in.
pub fn put(list: &mut Vec<Row>, p: P3, [x, y, z]: [P3; 3], o: Piece, lens: f32) {
    if list.len() >= ROOM {
        return;
    }
    let step = |rest: f32, now: f32| ((rest - now * lens).clamp(-FAR, FAR) * STEP + 2048.).round();
    let gone = step(o.rest[0], p[0]) + 4096. * step(o.rest[1], p[2]);
    let own = o.seed.rem_euclid(53) as f32 + 0.9 * o.wet.clamp(0., 1.);
    list.push(super::ink::place(p, x, y, z, [o.yaw, own, o.heat, gone]))
}
/// A plate opened by `tip` radians about its edge on the side `away`; `size` is half its width and half its length.
#[allow(clippy::too_many_arguments)]
pub fn lift(
    list: &mut Vec<Row>,
    floor: &dyn Fn(f32, f32) -> f32,
    [x, z]: [f32; 2],
    away: f32,
    size: [f32; 2],
    thick: f32,
    tip: f32,
    hop: f32,
    o: Piece,
) {
    let (s, c) = away.sin_cos();
    let out = [s, 0., c];
    let arm = size[1] * 0.6;
    let rise = (floor(x + s * 0.5, z + c * 0.5) - floor(x - s * 0.5, z - c * 0.5)).clamp(-0.7, 0.7);
    let (st, ct) = (tip - rise.atan()).sin_cos();
    let along = [out[0] * ct, -st, out[2] * ct];
    let up = [out[0] * st, ct, out[2] * st];
    let hinge = [x + s * arm, floor(x, z) + rise * arm + hop, z + c * arm];
    let p = add(hinge, mul(along, -arm));
    let side = cross(up, along);
    let axes = [mul(side, size[0]), mul(up, thick), mul(along, size[1])];
    put(list, p, axes, Piece { rest: [x, z], yaw: away, ..o }, 1.)
}
/// The solid pieces of the forge that are really pieces of the ground, by the axes they were placed with.
pub fn plate(row: &Row) -> [P3; 3] {
    // It stood on edge with its broad side towards z.
    let [x, y, z] = axes(row);
    let half = |v: P3, k: f32| mul(v, k);
    [half(x, 0.56), half(z, 0.24), half(y, 0.56)]
}
pub fn axes(row: &Row) -> [P3; 3] {
    [[row[0], row[4], row[8]], [row[1], row[5], row[9]], [row[2], row[6], row[10]]]
}
/// Its free edge pointed in towards the blow.
pub fn lay(axes: &[P3; 3]) -> f32 {
    let out = unit(axes[1]);
    (-out[0]).atan2(-out[2])
}
