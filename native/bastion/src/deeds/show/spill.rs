//! Water that is nobody's cast: the splash of every hit, tide marks, drips, footfalls and the foot of the veil.
use super::*;

const DUST: Hue = [0.42, 0.34, 0.25];
const MUD: Hue = [0.25, 0.27, 0.25];
fn between(p: P, prev: P, back: f32) -> P {
    P(p.0 + (prev.0 - p.0) * back, p.1 + (prev.1 - p.1) * back)
}
pub fn splashes(s: &mut Ink, scene: &Scene, lag: f32) {
    let mut seen = s.seen;
    for e in &scene.splashes {
        let a = (scene.step - e.at) as f32 * DT - lag;
        if a <= 0. {
            continue;
        }
        if e.serial > s.seen {
            seen = seen.max(e.serial);
            let power = match e.kind {
                Drip::Burst => 0.07 * e.size,
                Drip::Boom => 0.09 * e.size,
                Drip::Step => 0.05,
                _ => 0.,
            };
            if power > s.jolt[2] {
                s.jolt = [e.p.0, e.p.1, power]
            }
        }
        let (x, z, k) = (e.p.0, e.p.1, e.serial as i32);
        let y = s.floor(x, z);
        match e.kind {
            Drip::Burst => {
                let ground = e.size >= 1.;
                s.burst(x, y + if ground { 0. } else { e.y }, z, a, e.size * 1.25, k, ground)
            }
            Drip::Ring => s.ring(x, z, a, 0.8, e.size, 1.2, 0.3, k as f32),
            Drip::Heal => heal(s, e, a, y),
            Drip::Sunder => sunder(s, e, a, y),
            Drip::Block => {
                let (b, c) = e.yaw.sin_cos();
                let (x, z) = (x + b * 2.4, z + c * 2.4);
                s.scatter(x, y + 1.9, z, a, 7, 4., 3., 0.16, k);
                s.halo(x, y + 1.9, z, 1.8, 0.45 * (-a * 9.).exp(), LUME)
            }
            Drip::Step => stamp(s, e, a, y),
            Drip::Boom => {}
        }
    }
    s.seen = seen
}
fn heal(s: &mut Ink, e: &Splash, a: f32, y: f32) {
    s.ring(e.p.0, e.p.1, a, 0.25, 0.9, 0.7, 0.22, e.serial as f32);
    for i in 0..9 {
        let u = a * 0.9 - i as f32 * 0.05;
        if u <= 0. || u > 1. {
            continue;
        }
        let (b, c) = (i as f32 * 2.4 + u * 4.).sin_cos();
        let p = [e.p.0 + c * 0.55, y + u * 2.3, e.p.1 + b * 0.55];
        s.gob(p, [0., 3., 0.], 0.15 * (1. - u), 0.6);
        s.halo(p[0], p[1], p[2], 0.7, 0.6 * (1. - u), BALM)
    }
}
/// Chips of the broken plate, and the light that stays on the crack.
fn sunder(s: &mut Ink, e: &Splash, a: f32, y: f32) {
    for i in 0..9 {
        let turn = e.yaw + i as f32 * 2.4;
        let v = 2.2 + (i % 4) as f32;
        let h = e.y + (3.5 + (i % 3) as f32 * 1.6) * a - 8.5 * a * a;
        if h > 0. && a < 0.9 {
            let p = [e.p.0 + turn.cos() * v * a, y + h, e.p.1 + turn.sin() * v * a];
            s.slab(p, [0.2, 0.09, 0.16], [turn, a * 9., a * 7.])
        }
    }
    s.halo(e.p.0, y + e.y, e.p.1, 2.4, 0.9 * (-a * 7.).exp(), RED)
}
/// A footfall of the drowned guard: a low lip of muddy water, dust from under the sole and pebbles that jump.
fn stamp(s: &mut Ink, e: &Splash, a: f32, y: f32) {
    if a > 1.25 {
        return;
    }
    let (x, z, k) = (e.p.0, e.p.1, e.serial as i32 * 17);
    let turned = |i: i32, step: f32| i as f32 * step + k as f32;
    if a < 0.16 {
        s.soak(x, z, [0., 0.45], 0.12, 0.7, 0.05)
    }
    s.curtain(Curtain {
        x,
        z,
        yaw: e.yaw,
        rx: 0.5,
        rz: 0.5,
        high: 0.34,
        out: 0.3,
        age: a,
        rise: 0.08,
        hang: 0.03,
        fall: 0.2,
        seed: k as f32,
    });
    s.scatter(x, y + 0.1, z, a, 9, 4.2, 2.6, 0.13, k);
    let out = 1. - (-a * 5.).exp();
    for i in 0..9 {
        let (b, c) = (turned(i, 0.698) + dice(i + k, 61) * 0.5).sin_cos();
        let r = 0.45 + out * (1.1 + 0.7 * dice(i + k, 62));
        let (px, pz) = (x + c * r, z + b * r);
        let size = 0.9 + 1.4 * out + 0.4 * dice(i + k, 63);
        let h = s.floor(px, pz) + size * 0.42 + a * 0.3;
        s.fume(px, h, pz, size, (i + k) as f32, a / (0.75 + 0.45 * dice(i + k, 64)), DUST)
    }
    for i in 0..4 {
        let (b, c) = (turned(i, 1.57) + 0.6).sin_cos();
        s.gout(x + c * 0.5, y, z + b * 0.5, 0.6, 0.75, i + k, a / 0.42)
    }
    s.fume(x, y + 0.65 + a * 0.8, z, 1.5 + a * 2., k as f32 + 40., a / 0.5, MUD);
    for i in 0..6 {
        let turn = turned(i, 2.4);
        let h = (3. + 2.4 * dice(i + k, 66)) * a - 8.5 * a * a;
        if h >= 0. {
            let size = 0.07 + 0.11 * dice(i + k, 67);
            let r = 0.55 + (1.2 + 1.8 * dice(i + k, 65)) * a;
            let p = [x + turn.cos() * r, y + h, z + turn.sin() * r];
            s.slab(p, [size, size * 0.7, size], [turn, a * 9., a * 6.])
        }
    }
}
/// One pearl of water per tide mark circles whoever carries it.
pub fn marks(s: &mut Ink, scene: &Scene, back: f32) {
    let t = s.time;
    for &(p, prev, r, high, n) in &scene.marks {
        let p = between(p, prev, back);
        let y = s.floor(p.0, p.1) + high + 0.75;
        for i in 0..n {
            let (b, c) = (t * 3. + i as f32 * std::f32::consts::TAU / n as f32).sin_cos();
            let (x, z) = (p.0 + c * (r + 0.32), p.1 + b * (r + 0.32));
            s.gob([x, y + (t * 5. + i as f32).sin() * 0.08, z], [0., 1., 0.], 0.2, 0.92);
            s.halo(x, y, z, 0.7, if n == 3 { 0.7 } else { 0.25 }, LUME)
        }
    }
}
/// The empress and her floating kin leave the ground damp.
pub fn trails(s: &mut Ink, scene: &Scene, back: f32) {
    let t = s.time;
    for &(p, prev, id, queen) in &scene.wet {
        let p = between(p, prev, back);
        if queen {
            s.soak(p.0, p.1, [0., 1.5], 0.16, 0.2, 0.4)
        }
        let y = s.floor(p.0, p.1);
        for i in 0..4 {
            let run = t * 0.55 + i as f32 / 4.;
            let u = run.fract();
            let (b, c) = (i as f32 * 2.4 + id as f32 * 1.3 + run.floor()).sin_cos();
            let h = if queen { 3.6 } else { 1.5 } * (1. - u * u);
            s.drop([p.0 + c * 0.7, y + h, p.1 + b * 0.7], [0., -2. - u * 5., 0.], 0.12, 0.8)
        }
    }
}
/// The shell itself, and the endless splash where it meets the ground.
pub fn veils(s: &mut Ink, scene: &Scene, back: f32) {
    let t = s.time;
    for v in &scene.veils {
        let p = between(v.p, v.prev, back);
        let y = s.floor(p.0, p.1);
        s.domes.push([p.0, y, p.1, v.age - back * DT, v.share, v.dents.len() as f32, 0., 0.]);
        for d in &v.dents {
            s.dents.push([d.0, d.1 - back * DT])
        }
        s.soak(p.0, p.1, [1.9, 3.5], 0.75, 0.7, 0.3);
        for i in 0..16 {
            let run = t * 1.5 + i as f32 / 16.;
            let (b, c) = (i as f32 * 2.4 + run.floor()).sin_cos();
            let (x, z) = (p.0 + c * 2.75, p.1 + b * 2.75);
            let h = s.floor(x, z);
            s.gout(x, h, z, 0.9, 0.8, i, run.fract())
        }
    }
}
