//! The palace, spring, temple, vault and stele of the court.
use super::*;
use crate::deeds::show::forms::Glow;

pub(super) fn palace(s: &mut Spot) {
    let (t, a) = (s.h.t, s.h.a);
    // The drowned windows answer one another from tower to tower.
    let windows =
        [[-1.56, 8.52, -3.2], [-5.3, 7.98, -4.4], [-4.79, 7.63, -3.8], [-7.75, 1.15, -3.56], [-7.6, 1.09, -1.68]];
    for (k, p) in windows.into_iter().enumerate() {
        s.halo(p, SEA, 2.3, a * 0.42 * breath(t * 0.9 - k as f32 * 1.2))
    }
    s.halo([-0.15, 7.96, -1.7], GOLD, 1.7, a * 0.4 * breath(t * 1.1));
    for i in 0..3 {
        let u = wrap(t * 0.5 + i as f32 / 3.);
        let p = [0.1 * i as f32 - 0.2, 8.6 + u * 1.6, -1.8];
        s.thread(p, [0., 1.6, 0.], 0.36, SEA, 0.6 * a * (PI * u).sin(), i)
    }
    // Sea mist comes down the great stair.
    for i in 0..s.half(10) {
        let u = wrap(t * 0.09 + i as f32 / 10.);
        let p = [(dice(i, 91) - 0.5) * 3.4, 3.2 * (1. - u) + 0.5, 2.6 + 4.6 * u];
        s.puff(p, SPRAY, (1.7 + 1.8 * u) * a, i, u, 0.55)
    }
    motes(s, [0., 1., 3.], [6.5, 7.5], 20, Glow(SEA, a));
    s.light([-0.5, 5., 3.5], SEA, 1.3 * a, 9.)
}
pub(super) fn spring(s: &mut Spot) {
    let (t, a) = (s.h.t, s.h.a);
    let stones = [[-4.5, 2.05, -0.4], [4.45, 2.05, -0.4], [-2.56, 1.8, 3.42], [2.48, 1.84, 3.42]];
    for (k, p) in stones.into_iter().enumerate() {
        s.halo(p, SEA, 1.1, a * 0.6 * breath(t * 1.4 + k as f32 * 1.6));
        s.glow(p, SEA, 0.24, a * 1.4, 1.6)
    }
    s.halo([0., 7.15, -3.4], PEARL, 2.2, a * 0.4 * breath(t));
    motes(s, [0., 1.2, 0.], [4., 5.5], 18, Glow(PEARL, a));
    s.light([0., 2.4, 3.], SEA, 1.2 * a, 7.)
}
pub(super) fn temple(s: &mut Spot) {
    let (t, a) = (s.h.t, s.h.a);
    let lamps = [[4.71, 4., -1.05], [2.21, 4.75, -2.85], [-1.07, 4.95, -3.15], [-4.13, 3.65, -0.25]];
    for (k, p) in lamps.into_iter().enumerate() {
        s.halo(p, SEA, 1.2, a * 0.6 * breath(t * 1.6 + k as f32));
        s.glow(p, SEA, 0.24, a * 1.6, 1.7)
    }
    // Light climbs the ribs of the pearl and goes out at its crown.
    for k in -2..=2 {
        let u = wrap(t * 0.2 + dice(k + 2, 71));
        let (lift, lean) = (u * PI / 2.).sin_cos();
        let p = [k as f32 * 1.25 * lean, 5.4 + 3.4 * lift, -1.7 - 1.5 * (1. - u)];
        s.glow(p, PEARL, 0.26, a * 1.5 * (PI * u).sin(), 1.8);
        s.halo(p, SEA, 1.6, a * 0.42 * (PI * u).sin())
    }
    s.halo([0.07, 7.4, -2.6], PEARL, 5., a * (0.1 + 0.08 * breath(t * 0.8)));
    creep(s, [0.6, 0., -3.], 4.5, -3., SPRAY, a);
    motes(s, [0.3, 0.6, -3.2], [4.6, 5.5], 16, Glow(SEA, a));
    s.light([0.6, 2.8, -4.2], SEA, 1.2 * a, 6.)
}
pub(super) fn vault(s: &mut Spot) {
    let (t, a) = (s.h.t, s.h.a);
    // The compass on the lock: a needle of light goes round, and its stone answers when it passes north.
    let turn = t * 0.8;
    let c = [0., 2.59, -4.3];
    for i in 0..7 {
        let (sn, cs) = (turn - i as f32 * 0.09).sin_cos();
        s.glow(add(c, [sn * 1.5, cs * 1.5, 0.]), GOLD, 0.24, a * (1. - i as f32 / 7.) * 1.4, 1.)
    }
    s.halo(c, SEA, 1.8, a * (0.4 + 0.6 * turn.cos().max(0.).powi(8)));
    for d in [-1., 1.] {
        s.halo([d * 1.51, 6., -2.4], SEA, 2.8, a * 0.36 * breath(t * 0.9 + d))
    }
    s.glow([0., 7.95, -0.55], GOLD, 0.3, a * breath(t * 1.4), 1.8);
    creep(s, [0., 0., -4.4], 4., -2.8, SPRAY, a);
    motes(s, [0., 0.5, -4.6], [3.6, 4.5], 12, Glow(GOLD, 0.8 * a));
    s.light([0., 2.6, -5.2], SEA, 1.1 * a, 5.5)
}
/// The web game lets the foot of this path hang two metres before the stone. Here it keeps to the face.
pub(super) fn stele(s: &mut Spot) {
    let (t, a) = (s.h.t, s.h.a);
    let scroll =
        [[0., 0.6, 1.7], [0.1, 2.2, 1.55], [-0.42, 3.71, 1.3], [0.35, 4.9, 1.], [-0.4, 5.88, 0.85], [0., 7., 0.5]];
    run(s, &scroll, t * 0.16, SEA, s.few(6, 3));
    s.halo(scroll[4], SEA, 1.9, a * 0.42 * breath(t * 1.2));
    s.halo([0., 3.27, 1.45], [1.2, 0.06, 0.08], 1.7, a * 0.4 * breath(t * 1.2 + 2.));
    creep(s, [0., 0., 1.6], 3., 2.4, SPRAY, a);
    motes(s, [0., 0.5, 1.6], [2.4, 6.5], 14, Glow(SEA, a));
    s.light([0., 3., 3.], SEA, a, 5.5)
}
