//! The sword, its trail and the cuts marked by the dance.
use super::*;

/// Seconds of the waltz: the sword sets, her right hand has it, and it falls to petals again.
const SETS: [f32; 2] = [0.22, 0.51];
const TAKEN: [f32; 2] = [0.47, 0.57];
const SHEDS: [f32; 2] = [1.54, 1.72];
fn palm(b: &Body) -> Option<P3> {
    Some(part(b.on("HandL")?, b.on("NailL")?, 0.55))
}
pub(super) fn dances(s: &mut Storm, b: &Body) {
    let t = b.t;
    let k = b.of.k;
    let f = Floor { x: b.of.aim.0 / k, z: b.of.aim.1 / k, fx: b.of.gate.0 / k, fz: b.of.gate.1 / k };
    let rings = spent(sat((t - waltz::STOPS) / 0.2) * 4.) / spent(4.);
    let felt = sat((t - waltz::STOPS) / 0.06) * (1. - sat((t - waltz::RUNS) / 0.1));
    let lip = felt * (1. - sat((t - waltz::STOPS - 0.14) / 0.14));
    s.hush(f.x, f.z, waltz::R * rings, felt, lip);
    silk(s, &f, t);
    let Some(hand) = palm(b) else { return };
    gathers(s, &f, b.p, hand, t);
    sword(s, b, hand, t);
    snaps(s, hand, t - waltz::SNAP);
    if (waltz::STOPS..waltz::RUNS).contains(&t) {
        cuts(s, b, &f)
    }
}
/// The sword over her left palm, then in her right hand; it goes from there as petals, from the point down.
fn sword(s: &mut Storm, b: &Body, hand: P3, t: f32) {
    let Some(f) = b.frame("Held", b.pose, b.whole()) else { return };
    let (at, [px, py, _]) = (f.p, f.axes);
    let u = glide((t - TAKEN[0]) / (TAKEN[1] - TAKEN[0]));
    let turn = b.yaw + 2.6 * (1. - glide(t / TAKEN[1]));
    let up = unit(part([0., 1., 0.], py, u));
    let side = part([turn.cos(), 0., -turn.sin()], px, u);
    let side = unit(less(side, mul(up, dot(side, up))));
    let p = part(add(hand, [0., 4.7 + 0.25 * (t * 5.).sin(), 0.]), at, u);
    let made = if t < SHEDS[0] {
        glide((t - SETS[0]) / (SETS[1] - SETS[0]))
    } else {
        1. - sat((t - SHEDS[0]) / (SHEDS[1] - SHEDS[0]))
    };
    s.brand(p, side, up, made, 0.35 + 1.4 * (-((t - 0.54) / 0.08).powi(2)).exp());
    for i in 0..12 {
        let u = i as f32 / 11.;
        let c = t - SHEDS[0] - (SHEDS[1] - SHEDS[0]) * (1. - u);
        if c > 0. && c < 0.9 {
            let turn = dice(i, 5) * TAU;
            let (dx, dz) = turned(turn, 4. * c);
            let q = add(add(p, mul(up, 13. * u)), [dx, -5. * c * c, dz]);
            let open = c * 5. + i as f32;
            let long = 1.7 * sat((0.9 - c) * 3.);
            s.petal(q, Petal { yaw: turn, open, long, wide: 1.7, heat: 0.5, twist: i as f32, belly: 0. })
        }
    }
}
/// Blood out of the ground and out of them winds itself into her palm.
fn gathers(s: &mut Storm, f: &Floor, her: P3, hand: P3, t: f32) {
    for i in 0..90 {
        let u = (t - 0.04 - 0.2 * dice(i, 1)) / 0.27;
        if u <= 0. || u >= 1. {
            continue;
        }
        let turn = dice(i, 2) * TAU;
        let (dx, dz) = turned(turn, if i % 3 > 0 { waltz::R * dice(i, 3).sqrt() } else { 8. });
        let (fx, fz) = if i % 3 > 0 { (f.x + dx, f.z + dz) } else { (her[0] + dx, her[2] + dz) };
        let v = u * u * (1.6 - 0.6 * u);
        let (sw, cw) = (turn + u * 7.).sin_cos();
        let w = (1. - v) * v * 4.5;
        let foot = [fx, s.floor(fx, fz) + 0.5, fz];
        let p = part(foot, add(hand, [0., 0.8, 0.]), v);
        let run = [(hand[0] - fx) * 2., 6., (hand[2] - fz) * 2.];
        s.gore(add(p, [sw * w, 10. * v * (1. - v), cw * w]), run, 0.75 * sat(u * 5.), 0.9)
    }
    // The pool in her hand, before it stands up as a sword.
    let pool = sat((t - 0.12) / 0.11) * (1. - sat((t - 0.33) / 0.14));
    if pool > 0. {
        for i in 0..9 {
            let w = i as f32 * 2.4 + t * 9.;
            let (dx, dz) = turned(w, if i > 0 { 0.7 * pool } else { 0. });
            s.gore(add(hand, [dx, 0.9 + 0.35 * (w * 1.7).sin(), dz]), [0., 3., 0.], 1.5 * pool, 1.)
        }
    }
}
/// What her fingers strike out of the air.
fn snaps(s: &mut Storm, hand: P3, a: f32) {
    s.thud(hand[0], hand[2], a, 0., 0.05);
    if a <= 0. || a > 0.7 {
        return;
    }
    for i in 0..9 {
        let turn = (i as f32 + dice(i, 4)) / 9. * TAU;
        let far = 1.2 + 6. * spent(a * 5.);
        let (dx, dz) = turned(turn, far);
        let p = add(hand, [dx, 0.6 * dice(i, 6) * far - 5. * a * a, dz]);
        let (open, long) = (a * 7. + i as f32, 0.75 * sat((0.7 - a) * 4.));
        s.petal(p, Petal { yaw: turn, open, long, wide: 0.75, heat: 0.5, twist: i as f32, belly: 0. })
    }
}
/// A line on each from the moment the ribbon passes. While she raises her hand they light up one after another, and the
/// snap of her fingers draws six more.
fn cuts(s: &mut Storm, b: &Body, f: &Floor) {
    let (t, k, n) = (b.t, b.of.k, b.of.held.len().max(1) as f32);
    for (i, p) in b.of.held.iter().enumerate() {
        let (x, z) = (p.p.0 / k, p.p.1 / k);
        let since = t - f.slice(x, z);
        let drawn = sat(since / 0.06);
        if drawn <= 0. {
            continue;
        }
        let lights = waltz::ENDS + 0.1 + (waltz::SNAP - waltz::ENDS - 0.3) * i as f32 / n;
        let dims = if t > waltz::SNAP { 0.3 } else { 1. };
        let lit = dims * (0.75 + 0.9 * (-since * 9.).exp() + 1.1 * sat((t - lights) / 0.05));
        let i = i as i32;
        s.slit([x, z], p.up / k, p.big, i, drawn, lit);
        for (j, at) in waltz::STRIKES.into_iter().enumerate() {
            let since = t - waltz::SNAP - at - 0.03 * dice(i, j as i32);
            if since > 0. {
                let own = i + 97 * (j as i32 + 1);
                let drawn = 0.35 + 1.15 * sat(since / 0.045);
                s.slit([x, z], p.up / k, p.big, own, drawn, 0.22 + 1.7 * (-since * 16.).exp())
            }
        }
    }
}
/// The ribbon of blood behind the dancing sword, along the way its point has gone, hanging where time hung it.
fn silk(s: &mut Storm, f: &Floor, t: f32) {
    const BEGINS: f32 = 0.98;
    const N: i32 = 220;
    let tight = sat((t - waltz::RUNS) / 0.07);
    let left = 1. - sat((t - waltz::RUNS - 0.05) / 0.32);
    let upto = t.min(waltz::ENDS);
    if upto <= BEGINS + 0.02 || left <= 0. {
        return;
    }
    let (span, drifts, calm) = (upto - BEGINS, hushed(t), 1. - tight);
    let shine = 0.1 * sat((t - waltz::ENDS) / 0.3) + 0.5 * tight;
    let mut long = 0.;
    let mut last = f.tip(BEGINS);
    for i in 0..N {
        let u = i as f32 / (N - 1) as f32;
        let p = f.tip(BEGINS + span * u);
        let q = f.tip(BEGINS + span * u + 0.004);
        long += away([p[0], 0., p[2]], [last[0], 0., last[2]]);
        last = p;
        let run = [q[0] - p[0], 0., q[2] - p[2]];
        let run = if dot(run, run) < 1e-8 { [0., 0., 1.] } else { unit(run) };
        // A point at both ends, and folds that wander along it.
        let wide = 1.9 * sat(u * 7.).powf(0.6) * sat((1. - u) * 26. + 0.12) * (1. - 0.6 * tight);
        let roll = calm * (0.75 * (long * 0.13 + drifts * 2.2).sin() + 0.35 * (long * 0.31 - drifts * 1.7).sin());
        let lift =
            calm * (1.5 * (long * 0.09 + 1.).sin() + 0.7 * (long * 0.23 + drifts * 1.5).sin()) * sat((1. - u) * 9.);
        let (sr, cr) = roll.sin_cos();
        let over = [-run[2] * sr, -cr, run[0] * sr];
        let at = [p[0], s.floor(p[0], p[2]) + p[1] + lift, p[2]];
        // Its folds take the light one after another.
        let fold = 0.6 + 0.4 * (long * 0.4 + roll * 3.).sin();
        let ink = [0.2 * fold + shine, 0.004, 0.012];
        s.strip(i == 0, add(at, mul(over, wide * 0.3)), mul(over, wide * 0.5), ink, left)
    }
}
impl Storm {
    /// One point of the ribbon of silk and half its width as a vector.
    fn strip(&mut self, first: bool, p: P3, d: P3, ink: P3, left: f32) {
        self.point(first, p, d, ink, -left)
    }
}
