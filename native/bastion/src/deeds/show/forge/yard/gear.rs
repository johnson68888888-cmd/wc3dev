//! How each tower's own parts move: the turret turns, barrels lift, recoil and run back, tubes empty and reload, wings
//! unfold. Bases never move.
use super::*;
use std::f32::consts::FRAC_PI_2;

/// How far the great missile's rack turns up from rest, and how far a tower with nobody in reach looks to either side.
const RACK: f32 = FRAC_PI_2 + 0.28;
const SWEEP: f32 = 0.34;
const LIFT: f32 = 0.07;
const O: P3 = [0.; 3];

/// 0..1 back and home again after a shot `a` seconds ago: struck back at once, run out slowly.
fn kick(a: f32, home: f32) -> f32 {
    if a < 0. {
        0.
    } else if a < 0.05 {
        a / 0.05
    } else {
        (1. - eased((a - 0.05) / home)).powf(1.4)
    }
}
/// 0..1 up to the shot, then let go.
fn charged(t: f32, from: f32, at: f32) -> f32 {
    if t < at {
        eased((t - from) / (at - from))
    } else if t > 90. {
        0.
    } else {
        (1. - (t - at) * 2.2).max(0.)
    }
}
/// It looks one way, rests there, and swings to the other.
fn sweep(t: f32) -> f32 {
    let u = (t / 9.) % 1.;
    let leg = |from: f32| eased((u - from) / 0.2);
    leg(0.05) - 2. * leg(0.4) + leg(0.75)
}
pub fn pose(m: &mut Rigged, a: &Aim, own: &mut Past, y: &Yard, dt: f32) {
    let Some(g) = m.st.gun.as_ref() else { return };
    let busy = g.t >= 0. || g.marks();
    let watching = if busy || !m.st.run { 0. } else { eased((g.since - m.w.cycle - 1.6) / 1.8) };
    own.watch += (watching - own.watch) * (dt * if busy { 9. } else { 2. }).min(1.);
    own.t += dt * own.watch;
    let k = if own.watch < 0.004 { 0. } else { own.watch };
    let breath = (own.t * 1.5).sin() * k;
    let pitch = a.pitch + LIFT * (1. + (own.t * 0.7 - 0.6).sin()) * k / 2.;
    let turn = [0., a.yaw + SWEEP * sweep(own.t) * k, 0.];
    let t = if a.shown < 0. { 99. } else { a.shown };
    let fire = &m.w.fire;
    let at = fire[0];
    let motion = Motion { turn, pitch, t, at, breath, k };
    match m.w.id {
        T01 | T02 | T03 | T06 => motion.gun(m, a, g.rate),
        T04 => {
            let c = charged(t, 0., at);
            m.pose("orb", O, [0., c * 0.42, 0.]);
            m.charge = c
        }
        T05 => {
            // The arm that speaks leans out for its stroke.
            let lean = |at: f32| (1. - (t - at).abs() * 3.4).max(0.) * 0.1;
            let all = [lean(at), lean(fire[1]), lean(fire[2])];
            m.pose("armR", [all[0] + 0.035 * breath, 0., 0.], O);
            m.pose("armL", [-all[2] - 0.035 * breath, 0., 0.], O);
            m.charge = all[0].max(all[1]).max(all[2]) * 10.
        }
        T07 | T08 | T09 => motion.launcher(m, y),
        _ => motion.dragon(m),
    }
    m.charge = m.charge.max(0.22 * (0.5 + 0.5 * (own.t * 1.5).sin()) * k)
}
struct Motion {
    turn: P3,
    pitch: f32,
    t: f32,
    at: f32,
    breath: f32,
    k: f32,
}
impl Motion {
    fn gun(self, m: &mut Rigged, a: &Aim, rate: f32) {
        let Self { turn, pitch, t, at, .. } = self;
        let fire = &m.w.fire;
        match m.w.id {
            T01 => {
                let r = kick(t - at, 0.62) * 0.62;
                m.pose("turret", turn, O);
                m.pose("barrel", [0., 0., pitch], [-r * pitch.cos(), -r * pitch.sin(), 0.]);
                for (name, side) in [("gearR", -1.), ("gearL", 1.)] {
                    m.pose(name, [0., 0., (pitch * 2. + r * 1.5) * side], O)
                }
            }
            T02 => {
                let shake = if t > at && t < fire[1] { (t * 138.).sin() * 0.05 } else { 0. };
                m.pose("turret", turn, O);
                m.pose("gun", [0., 0., pitch + shake * 0.05], [-shake.abs(), 0., 0.]);
                m.pose("barrel", [a.spin * TAU, 0., 0.], O);
                m.charge = sat(rate / 11.)
            }
            T03 => {
                let r = kick(t - at, 1.5);
                m.pose("turret", turn, [-r * 0.16, 0., 0.]);
                m.pose("gun", [0., 0., pitch + r * 0.045], O);
                m.pose("barrel", O, [-r * 1.75 + charged(t, 0.2, at) * 0.18, 0., 0.]);
                m.charge = charged(t, 0.1, at)
            }
            T06 => {
                let r = kick(t - at, 1.1);
                m.pose("turret", turn, [-r * 0.1, 0., 0.]);
                m.pose("gun", [0., 0., pitch + r * 0.05], [-r * 0.5, 0., 0.]);
                // The rear ring runs first and slowest; each one ahead is faster.
                for (name, share) in [("gear", 0.5), ("ring2", 1.), ("ring1", -1.6), ("ring0", 2.4)] {
                    m.pose(name, [a.spin * TAU * share, 0., 0.], O)
                }
                m.charge = charged(t, 0., at)
            }
            _ => unreachable!(),
        }
    }
    fn launcher(self, m: &mut Rigged, y: &Yard) {
        let Self { turn, t, at, k, breath, .. } = self;
        let fire = &m.w.fire;
        match m.w.id {
            T07 => {
                m.pose("turret", turn, O);
                for (k, at) in fire.iter().enumerate() {
                    let out = if t > 90. || t < *at { 0. } else { 1. - eased((t - 2.5 - k as f32 * 0.3) / 0.6) };
                    m.pose(["rocket0", "rocket1", "rocket2", "rocket3"][k], O, [-0.85 * out, 0., 0.])
                }
            }
            T08 => {
                m.pose("turret", turn, O);
                // The pods lift their noses to loose the rain.
                let up = if t > 90. { 0. } else { eased(t / 0.35) * (1. - eased((t - 3.4) / 0.8)) };
                let mut shake = 0.;
                for (k, at) in fire.iter().enumerate() {
                    let end = at + y.salvo.rockets * y.salvo.gap;
                    let home = 1. - eased((t - end - 1.7) / 0.7);
                    let out = if t > 90. || t < *at { 0. } else { eased((t - at) / (end - at)) * home };
                    m.pose(["tipsR", "tipsL"][k], O, [-0.62 * out, 0., 0.]);
                    if t > *at && t < end {
                        shake = (t * 66.).sin() * 0.018
                    }
                }
                let side = if t < 2. { 1. } else { -1. };
                let turn = [shake * side, 0., up * 0.42 + shake + 0.05 * (k + breath)];
                m.pose("pods", turn, [-shake.abs() * 5., 0., 0.])
            }
            T09 => {
                m.pose("turret", turn, O);
                let up = if t > 90. { 0. } else { eased((t - 0.1) / 1.35) * (1. - eased((t - at - 1.6) / 1.6)) };
                m.pose("rack", [0., 0., up * RACK + 0.03 * (k + breath)], O);
                // It leaves with the shot; the next is run up the rail from behind.
                let gone = t < 90. && t >= at;
                let load = if gone { eased((t - 7.) / 1.7) } else { 1. };
                if gone && t <= 7. {
                    m.hide("missile")
                }
                m.pose("missile", O, [-(1. - load) * 2.6, (1. - load) * 1.05, 0.]);
                m.charge = charged(t, 0.2, at)
            }
            _ => unreachable!(),
        }
    }
    fn dragon(self, m: &mut Rigged) {
        let Self { turn, pitch, t, at, .. } = self;
        let open = if t > 90. { 0. } else { eased(t / 1.1) * (1. - eased((t - at - 2.6) / 1.8)) };
        let c = charged(t, 0.6, at);
        let hold = if t > at && t < at + 1.3 { 1. } else { 0. };
        let r = kick(t - at, 2.4).max(hold * 0.75);
        let tremble = (c * c + hold) * (t * 71.).sin() * 0.012;
        m.pose("turret", turn, [-r * 0.28, tremble, 0.]);
        m.pose("barrel", [0., 0., pitch + tremble], [-r * 0.85, 0., 0.]);
        // Folded back along the gun at rest; they spread for the charge and are thrown back by the shot.
        let back = 0.95 * (1. - open) + r * 0.3;
        for (wing, fin, side) in [("wingR", "finR", 1.), ("wingL", "finL", -1.)] {
            let roll = -side * (0.18 * (1. - open) - c * 0.16 + tremble * 2.);
            m.pose(wing, [roll, -side * back, 0.], O);
            m.pose(fin, [side * (0.25 * (1. - open) + c * 0.12), -side * back * 1.05, 0.], O)
        }
        m.charge = c.max(hold) * 1.4
    }
}
