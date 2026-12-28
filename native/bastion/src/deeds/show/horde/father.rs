//! The grieving father: which lament he sings (laments.rs draws them), and the clock and ruby he wears.
use super::{super::storm::Figure, aura::Mood, body::Body, kit::*, laments};
use crate::deeds::{
    horde::{Technique, Verse},
    show::{
        ink::place,
        storm::{P3, add, mul, spun},
    },
};
use std::f32::consts::PI;

pub const BLOOD: Hue = [1., 0.02, 0.045];
pub const SOUL: Hue = [0.5, 0.24, 1.];
const GOLD: Hue = [1., 0.53, 0.1];
pub const RED_LAMP: Hue = [0.85, 0.015, 0.02];
fn ribs(act: &Technique) -> f32 {
    act.events.last().map_or(1., |e| e.r)
}
pub fn cast(b: &Body, k: &mut Kit) {
    let Some(e) = b.act.events.last() else { return };
    let age = b.s - e.time;
    if age >= 0. {
        return;
    }
    let u = sat(b.s / e.time);
    let to = b.floor(b.local(b.reach, 0., 0.));
    match b.act.clip {
        0 => laments::weep(k, b, to, u),
        1 => {
            laments::brim(k, b, u, 0.6);
            laments::corridor(k, to, b.forward, b.reach, ribs(b.act), age)
        }
        2 => laments::harvest(k, to, e.r, u, b.anchor("Ruby")),
        _ => {
            laments::tolling(k, b, to, age);
            laments::vault(k, to, b.forward[0].atan2(b.forward[2]), e.r, age)
        }
    }
}
/// What a lament leaves where it came down, `age` seconds after.
pub fn verse(k: &mut Kit, v: &Verse, act: &Technique, age: f32) {
    let p = [v.p.0, k.floor(v.p.0, v.p.1) + 0.05, v.p.1];
    let r = ribs(act);
    let seed = ((v.p.0 * 7. + v.p.1 * 13.).round().abs() as i32) % 89;
    let way = [v.yaw.sin(), 0., v.yaw.cos()];
    match v.n {
        0 => laments::wept(k, p, way, v.reach, age, seed),
        1 => laments::corridor(k, p, way, v.reach, r, age),
        2 => laments::harvested(k, p, r, age, seed),
        4 => super::rewinding::returned(k, p, v.yaw, r, age, seed),
        _ => {
            laments::vault(k, p, v.yaw, r, age);
            laments::tolled(k, p, r, age, seed)
        }
    }
}
/// His clock as he goes down: the hands race back, its light flickers. `u` runs to the moment it bursts.
pub fn halt(k: &mut Kit, fig: &Figure, h: f32, u: f32) {
    let m = Mood { t: 0., age: 0., duration: 1., clip: 0, dead: true, wound: 0., stage: 1 };
    let time = k.time;
    k.time = time + 22. * u * u;
    regalia(k, fig, h, &m, 1. - 0.45 * u * (0.5 + 0.5 * (u * 40.).sin()));
    k.time = time
}
/// The clock he carries between his wings, its weights, and sand that runs upwards.
pub fn regalia(k: &mut Kit, fig: &Figure, h: f32, m: &Mood, alive: f32) {
    let (Some(right), Some(left)) = (fig.on("WingR"), fig.on("WingL")) else { return };
    let scale = h / 6.4 * 3.12;
    let yaw = (right[2] - left[2]).atan2(left[0] - right[0]);
    let (sn, cs) = yaw.sin_cos();
    let back = scale * 0.32;
    let mid = mix(right, left, 0.5);
    let p = add(mid, [-sn * back, scale * 0.47, -cs * back]);
    let r = 0.74 * scale;
    let gain = [0.23, 0.5, 0.23, 1.][m.clip.saturating_sub(2).min(3)];
    let power = if m.clip == 0 || m.clip == 1 || m.dead { 0. } else { sat(m.t * 3.2) * sat((0.85 - m.t) * 2.94) };
    let power = power * gain;
    k.hours(p, r, yaw, (0.59 + power * 0.34) * alive);
    k.dial(p, r, yaw, (0.62 + power * 0.34) * alive, -0.01 - k.time * 0.31);
    let across = [cs, 0., -sn];
    for j in -1..=1 {
        let long = if j == 0 { 1.04 } else { 0.57f32 };
        let swing = (k.time * 3.57 / long.sqrt() + j as f32 * 0.17).sin() * (0.105 + 0.077 * power);
        let top = add(add(p, mul(across, j as f32 * r * 0.53)), [0., -r * if j == 0 { 0.738 } else { 0.51 }, 0.]);
        let end = add(top, add(mul(across, r * long * swing.sin()), [0., -r * long * swing.cos(), 0.]));
        let w = r * if j == 0 { 0.093 } else { 0.058 } * alive;
        k.ribbon(top, end, 0.028, ink(GOLD, 0.8 * alive), 0.1, 0.2);
        k.gem(end, [w, w * 2.4, w], [yaw, 0., swing], (0.69 + power * 0.2) * alive, false);
        k.gem(end, [w * 1.12, w * 1.49, w * 1.12], [yaw + 0.785, 0., swing], (0.63 + power * 0.49) * alive, true)
    }
    for i in 0..k.many(24, 9) {
        let n = i as f32;
        let u = (n * 0.618 + k.time * (0.32 + 0.024 * (i % 5) as f32)).fract();
        let a = n * 2.4 + u * 2.1;
        let out = if i % 2 == 1 { 1. } else { -1. } * (0.63 + 0.17 * a.cos() + 0.16 * (1. - u)) * r;
        let deep = a.sin() * 0.22 * r;
        let q = add(p, [cs * out + sn * deep, -r * (2.49 - 2.31 * u), cs * deep - sn * out]);
        let w = 0.021 * r * (u * PI).sin() * (0.79 + 0.56 * power) * alive;
        let c = if i % 3 > 0 { ink(GOLD, 1.2) } else { ink(BLOOD, 1.6) };
        k.ribbon(q, add(q, [0., -6.3 * w, 0.]), 2. * w, c, 0.1, 0.95)
    }
    if let Some(ruby) = fig.on("Ruby") {
        let beat = 0.5 + 0.12 * (k.time * 4.6).sin() + power;
        k.spark(ruby, 0.34, 0.3 * beat * alive, BLOOD, 1.);
        if k.alone {
            k.light(add(ruby, mul([sn, 0., cs], 0.5)), RED_LAMP, 1.1 * beat * alive, h * 0.4)
        }
    }
}
impl Kit {
    /// A bone rooted at `p`; `gore` is how far up the blood reaches.
    pub fn bone(&mut self, p: P3, size: P3, turned: P3, gore: f32) {
        if size[1] > 0.02 {
            let [x, y, z] = spun(size, turned[0], turned[1], turned[2]);
            let seed = (p[0].abs() * 3.7 + p[2].abs() * 1.9) % 17.;
            self.stones[Stone::Bone as usize].push(place(p, x, y, z, [gore, seed, 0., 0.]))
        }
    }
    pub fn gem(&mut self, p: P3, size: P3, turned: P3, lit: f32, red: bool) {
        if size[0] > 0.001 && lit > 0.01 {
            let [x, y, z] = spun(size, turned[0], turned[1], turned[2]);
            let own = [lit, f32::from(red), 0., 0.];
            self.visions[Vision::Gem as usize].push(place(p, x, y, z, own))
        }
    }
    fn hours(&mut self, p: P3, r: f32, yaw: f32, lit: f32) {
        self.rim(p, r, [yaw, 0., 0.], lit)
    }
    pub fn rim(&mut self, p: P3, r: f32, turned: P3, lit: f32) {
        if lit > 0.05 {
            let [x, y, z] = spun([r; 3], turned[0], turned[1], turned[2]);
            self.visions[Vision::Hours as usize].push(place(p, x, y, z, [lit, 0., 0., 0.]))
        }
    }
    /// The open face of the clock, `r` metres about.
    fn dial(&mut self, p: P3, r: f32, yaw: f32, lit: f32, hands: f32) {
        self.vision(Vision::Dial, [p[0], p[1], p[2], r, yaw, lit, hands, 0.])
    }
}
