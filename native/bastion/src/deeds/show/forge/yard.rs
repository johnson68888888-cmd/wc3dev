//! The machine buildings on screen: where each cut part of them is, how bright their stones burn, what gathers on them
//! and what hangs over them. The client moves the parts by the dials written here. After the web game's tower-gear,
//! works, tower-show, works-show and yard-show, number for number.
use crate::deeds::show::forms::Glow;
mod gathers;
mod gear;
pub mod powder;
pub mod shield;
pub mod shots;
pub mod volt;
mod works;
use super::super::super::sky::{Mech::*, Plant, Work, Yard};
use super::glide as eased;
use super::*;
use std::collections::BTreeMap;

pub const STEAM: Hue = [0.44, 0.46, 0.48];
/// Numbers of one shield: place, radius, how far it is up, how far gone to pieces, what share it still bears, and the
/// ten newest dents in it.
pub const SHIELD: usize = 8 + 40;

/// What a machine's picture keeps between two frames.
#[derive(Default)]
struct Past {
    /// How far it has fallen to looking round, the seconds it has done so, and the light of its stones.
    watch: f32,
    t: f32,
    glow: f32,
    /// Bends of a station's two arms.
    arms: [[f32; 3]; 2],
}
#[derive(Default)]
pub struct Memory {
    past: BTreeMap<u32, Past>,
    /// For each machine its number, its parts, its light, which parts are hidden; then turn and shift of every part.
    pub dials: Vec<f32>,
    pub shields: Vec<[f32; SHIELD]>,
    /// Rockets, the great missile and brass.
    pub fleet: [Vec<[f32; 16]>; 3],
}
impl Memory {
    pub fn clear(&mut self) {
        self.fleet.iter_mut().for_each(Vec::clear)
    }
}
#[derive(Clone, Copy, Default)]
struct Pose {
    turn: P3,
    /// Metres of the model.
    shift: P3,
}
/// One machine as it is drawn: every part where it is now.
pub struct Rigged<'a> {
    pub w: &'a Work,
    pub st: &'a Plant,
    foot: P3,
    size: f32,
    poses: Vec<Pose>,
    hidden: u32,
    pub charge: f32,
}
/// Turned about z, then y, then x, as the client's own nodes turn.
fn turned(v: P3, turn: P3) -> P3 {
    let [(sx, cx), (sy, cy), (sz, cz)] = turn.map(f32::sin_cos);
    let a = [v[0] * cz - v[1] * sz, v[0] * sz + v[1] * cz, v[2]];
    let b = [a[0] * cy + a[2] * sy, a[1], -a[0] * sy + a[2] * cy];
    [b[0], b[1] * cx - b[2] * sx, b[1] * sx + b[2] * cx]
}
impl<'a> Rigged<'a> {
    fn new(s: &Storm, st: &'a Plant, y: &'a Yard) -> Self {
        let w = y.plan(st.id);
        let foot = [st.p.0, s.floor(st.p.0, st.p.1) - 0.04, st.p.1];
        Self { w, st, foot, size: y.size, poses: vec![Pose::default(); w.parts.len()], hidden: 0, charge: 0. }
    }
    fn index(&self, name: &str) -> usize {
        self.w.parts.iter().position(|p| p.name == name).unwrap_or(0)
    }
    fn pose(&mut self, name: &str, turn: P3, shift: P3) {
        let k = self.index(name);
        self.poses[k] = Pose { turn, shift }
    }
    fn hide(&mut self, name: &str) {
        self.hidden |= 1 << self.index(name)
    }
    /// The world's point `p` ahead, up and to the right of its foot, in metres of the model. It faces +z.
    pub fn spot(&self, p: P3) -> P3 {
        let q = mul(p, self.size);
        [self.foot[0] - q[2], self.foot[1] + q[1], self.foot[2] + q[0]]
    }
    /// The world's point `p` in the axes of a part as it is posed now.
    pub fn tip(&self, name: &str, p: P3) -> P3 {
        let mut v = mul(p, self.size);
        let mut k = self.index(name) as i32;
        while k >= 0 {
            let (part, pose) = (&self.w.parts[k as usize], &self.poses[k as usize]);
            v = add(add(turned(v, pose.turn), part.at), mul(pose.shift, self.size));
            k = part.up
        }
        [self.foot[0] - v[2], self.foot[1] + v[1], self.foot[2] + v[0]]
    }
    /// Current that reaches it, at most all it asks for.
    fn run(&self) -> f32 {
        self.st.power.min(1.)
    }
}
/// Its barrel between two steps, and the second of its cycle: below 0 at rest.
struct Aim {
    yaw: f32,
    pitch: f32,
    shown: f32,
    spin: f32,
}
fn aim_of(st: &Plant, lag: f32) -> Option<Aim> {
    let g = st.gun.as_ref()?;
    let u = lag / DT;
    let off = g.was[0] - g.yaw;
    Some(Aim {
        yaw: g.yaw + off.sin().atan2(off.cos()) * u,
        pitch: g.pitch + (g.was[1] - g.pitch) * u,
        shown: if g.t < 0. { -1. } else { (g.t - lag).max(0.) },
        spin: g.spin - g.rate * lag,
    })
}
pub fn draw(s: &mut Storm, stage: &Stage, r: &Forge, step: u32, lag: f32) {
    s.yard.dials.clear();
    s.yard.shields.clear();
    if stage.plants.is_empty() {
        return s.yard.past.clear();
    }
    let mut past = std::mem::take(&mut s.yard.past);
    past.retain(|id, _| stage.plants.iter().any(|w| w.site == *id));
    let mut dials = std::mem::take(&mut s.yard.dials);
    for st in &stage.plants {
        let own = past.entry(st.site).or_insert_with(|| Past {
            t: (st.p.0 * 7. + st.p.1 * 3.).abs() % 9. + 0.01,
            glow: f32::from(u8::from(st.run)),
            ..Past::default()
        });
        let mut m = Rigged::new(s, st, &r.yard);
        let aim = aim_of(st, lag);
        match &aim {
            Some(a) => gear::pose(&mut m, a, own, &r.yard, s.dt),
            None => works::pose(&mut m, st.t - lag * st.power * if st.idle { 0. } else { 1. }, own),
        }
        let over = st.over || st.rush > 0.;
        let goal = if !st.run {
            0.
        } else if over {
            2.1
        } else {
            1.
        };
        own.glow += (goal * (1. + m.charge * 1.8) - own.glow) * (s.dt * 5.).min(1.);
        dials.extend([st.site as f32, m.poses.len() as f32, own.glow, m.hidden as f32]);
        for p in &m.poses {
            dials.extend(p.turn);
            dials.extend(mul(p.shift, m.size))
        }
        match &aim {
            Some(a) => gathers::draw(s, &m, a, over),
            None => works::draw(s, &m, st.t - lag * st.power),
        }
        if st.id == P06 {
            shield::draw(s, stage, st, r, step as f32 * DT - lag)
        }
    }
    s.yard.dials = dials;
    s.yard.past = past;
    for (k, line) in stage.fences.iter().enumerate() {
        fence(s, *line, k as i32)
    }
}
/// Three lines of current between every two posts, sagging and jumping.
fn fence(s: &mut Storm, (p, q): (P, P), k: i32) {
    let at = |s: &Storm, u: f32, up: f32| {
        let (x, z) = (p.0 + (q.0 - p.0) * u, p.1 + (q.1 - p.1) * u);
        [x, s.floor(x, z) + up, z]
    };
    let (a, b) = (at(s, 0., 4.25), at(s, 1., 4.25));
    s.arc(a, b, k * 31, 1.1, Glow(VOLT, 1.), 1.);
    for j in 0..2 {
        let up = j as f32 * 1.5;
        let m = at(s, 0.5, 1. + up);
        let (a, b) = (at(s, 0., 1.5 + up), at(s, 1., 1.5 + up));
        s.arc(a, m, k * 31 + j * 7 + 3, 0.65, Glow(VOLT, 0.9), 1.);
        s.arc(m, b, k * 31 + j * 7 + 5, 0.65, Glow(VOLT, 0.9), 1.)
    }
    for i in 1..7 {
        let c = at(s, i as f32 / 7., 0.);
        s.scorch([c[0], c[2]], 0.9, [0.35, 0.3, 0.], 0.3)
    }
}
/// Motes of light drawn in on `p` from `r` metres, faster and denser with `k`.
fn draw_in(s: &mut Storm, p: P3, r: f32, k: f32, seed: i32, tint: Hue) {
    if k <= 0. {
        return;
    }
    for i in 0..(8. + 26. * k).round() as i32 {
        let u = (s.time * (1.1 + 1.5 * k) + dice(seed + i, 31)) % 1.;
        let far = r * (1. - u).powf(1.5);
        let ((sa, ca), (sb, cb)) =
            ((dice(seed + i, 32) * TAU + u * 1.8).sin_cos(), ((dice(seed + i, 33) - 0.35) * 1.9).sin_cos());
        let (x, z) = (p[0] + ca * cb * far, p[2] + sa * cb * far);
        let y = (p[1] + sb * far).max(s.floor(x, z) + 0.1);
        s.glow([x, y, z], 0.22 + 0.34 * u, tint, 1.1 * k * (std::f32::consts::PI * (u + 0.12).min(1.)).sin())
    }
}

pub(super) fn omen(s: &mut Storm, n: &Mark, a: f32, kind: Omen, r: &Forge) {
    use Omen::*;
    match kind {
        Tracer => powder::tracer(s, n, a),
        Boom => powder::boom(s, n, a),
        Pock => powder::pock(s, n, a),
        Lift => powder::lift(s, n, a),
        Rail => volt::rail(s, n, a),
        Lance => volt::lance(s, n, a),
        Doom => volt::doom(s, n, a, r.yard.doom.lasts),
        Shock => volt::shock(s, n, a),
        Burst => shield::burst(s, n, a),
        // The shield itself rings.
        Dent => {}
        _ => unreachable!(),
    }
}
