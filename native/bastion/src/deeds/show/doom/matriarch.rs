//! The rift crown matriarch: bites that gush, a tail that peels the ground, bile, her breath, and the holes and furrows
//! of her way below.
use crate::deeds::show::forms::{Axis, Life, Spray, Stamp};
mod tunnel;
use super::*;
pub(super) use tunnel::{breach, fall, plunge, ridge};

pub fn chomp(s: &mut Storm, o: &Mark, a: f32) {
    let [x, y, z] = o.p;
    s.gush(Wet::Gore, o, a, 34, 11. * o.size, [1.5, 0.6]);
    s.gush(Wet::Bile, &o.seeded(50), a, 9, 6., [2.6, 0.3]);
    s.dust_wall([x, z], [1.2, 3.6], a, 18, 1.1, o.seed);
    s.plates([x, z], 2.5, a, 11, 1.8, o.seed);
    s.hurl([x, z], 1., a, Fragments { n: 9, speed: 8., size: 1. }, o.seed);
    for i in 0..7 {
        let (dx, dz) = turned(dice(o.seed + i, 7) * TAU, a * 5.);
        s.clod([x + dx, y + a * 2., z + dz], 0.8 + a * 3., o.seed + i, 0.1 + a * 1.5, OFFAL)
    }
}
/// The tail comes round from her right to her left: the ground peels up under it as it passes.
pub fn lash(s: &mut Storm, o: &Mark, a: f32) {
    let n = 30;
    for i in 0..n {
        let u = (i as f32 + 0.5) / n as f32;
        let b = a - (u - 0.45) * 0.2;
        if b <= 0. || b > 1.6 {
            continue;
        }
        let j = o.seed + i;
        let turn = o.yaw + TAU * 0.5 + (u - 0.5) * 3.5;
        let (dx, dz) = turned(turn, 1.);
        let on = |r: f32| (o.p[0] + dx * r, o.p[2] + dz * r);
        for k in 0..2 {
            let far = k as f32;
            let (x, z) = on(sweep::R * (0.6 + 0.3 * far) + 3.4 * spent(b * 5.) * (0.5 + dice(j, k)));
            let p = [x, s.floor(x, z) + 0.5 + b * (0.8 + far), z];
            s.clod(p, 1.3 + b * 2.5, j + k * 40, 0.05 + b * 0.62, CLOD)
        }
        if i % 5 == 0 {
            let (x, z) = on(sweep::R * 0.7);
            s.hurl([x, z], 0.5, b, Fragments { n: 3, speed: 10., size: 1.3 }, j)
        }
        if i % 2 > 0 {
            continue;
        }
        let (x, z) = on(sweep::R * (0.72 + 0.2 * dice(j, 5)));
        s.crust_cold(Stamp([x, z], 1.8 + 1.6 * dice(j, 6), TAU * 0.25 - turn), Life(b, 0.6), j);
        if i % 6 == 0 {
            s.throw_rock([x, z], b, Spray(5, 9., 0.42, j), 0.)
        }
    }
}
/// Bead `i` of a mouthful on its way: a clot in front, strings and drops behind.
fn bead(s: &mut Storm, o: &Mark, u: f32, i: i32) {
    let j = o.seed + i;
    let f = i as f32;
    let (tx, tz) = (o.path[0], o.path[2]);
    let ty = s.floor(tx, tz);
    let v = u - if i < 7 { 0.012 * f } else { 0.05 + f * 0.012 } * (0.7 + 0.6 * dice(j, 3));
    if !(0. ..=1.).contains(&v) {
        return;
    }
    let [x, y, z] = o.p;
    let p = [x + (tx - x) * v, y + (ty - y) * v + 10.4 * v * (1. - v), z + (tz - z) * v];
    let w = (dice(j, 1) - 0.5) * f.min(1.) * (1.5 + f * 0.02);
    let vy = (ty - y + 10.4 * (1. - 2. * v)) / o.size;
    let clot = if i < 7 { 1.35 } else { 0.85 - f * 0.014 };
    let size = if i > 0 { clot * (0.45 + 0.6 * dice(j, 2)) } else { 1.6 };
    let hop = (dice(j, 4) - 0.5) * 1.1;
    let speed = [(tx - x) * 0.5, vy * 0.45, (tz - z) * 0.5];
    s.drop(Wet::Bile, [p[0] + w, p[1] + hop, p[2] - w], speed, size, 1. - f * 0.03);
    if i % 4 == 2 {
        s.clod(p, 0.9 + f * 0.12, j, 0.25 + f * 0.05, FUME)
    }
}
pub fn glob(s: &mut Storm, o: &Mark, a: f32) {
    let u = a / o.size;
    if u < 1.5 {
        (0..34).for_each(|i| bead(s, o, u, i))
    }
    s.gush(Wet::Bile, o, a, 8, 7., [0.4, 0.3])
}
pub fn pool(s: &mut Storm, o: &Mark, a: f32) {
    let life = spit::LASTS + 0.9;
    let [x, y, z] = o.p;
    s.patch(Patch::Pool, x, z, o.size * 2.35, o.seed, a / life);
    if a < 0.9 {
        let crown = Curtain {
            x,
            z,
            rx: 1.3,
            rz: 1.3,
            high: 3.6,
            out: 2.4,
            age: a,
            rise: 0.09,
            hang: 0.05,
            fall: 0.34,
            seed: o.seed as f32,
            ..Curtain::default()
        };
        s.torn(Wet::Bile, crown, 0.);
        s.gush(Wet::Bile, o, a, 24, 9., [TAU * 0.5, 0.8])
    }
    if a > life - 0.6 {
        return;
    }
    for i in 0..6 {
        let j = o.seed + i * 9;
        let u = (a * (0.45 + 0.3 * dice(j, 1)) + dice(j, 2)).fract();
        let (dx, dz) = turned(dice(j, 3) * TAU, o.size * 0.75 * dice(j, 4));
        s.clod([x + dx, y + 0.3 + u * 2.6, z + dz], 0.6 + u * 1.5, j, 0.2 + u * 0.75, FUME)
    }
}
/// Air, dust and pebbles torn off the ground into her mouth, a gulp at a time.
pub fn draught(s: &mut Storm, o: &Mark, a: f32) {
    let stop = o.cut.unwrap_or(2.15);
    if a > stop + 0.25 {
        return;
    }
    let (dx, dz) = turned(o.yaw, 1.);
    let [ox, _, oz] = o.p;
    let (mx, mz) = (ox + dx * 7.4, oz + dz * 7.4);
    let my = s.floor(mx, mz) + 4.;
    for i in 0..125 {
        let j = o.seed + i * 3;
        let pace = 1. + 0.6 * dice(j, 1);
        let u = (a * pace + dice(j, 2)).fract();
        // Begun before the breath stopped.
        if a - u / pace > stop {
            continue;
        }
        let turn = o.yaw + (dice(j, 3) - 0.5) * 2.1 * siphon::FAN;
        let (fx, fz) = turned(turn, siphon::REACH * (0.55 + 0.55 * dice(j, 4)));
        let w = u.powf(2.2);
        let curl = (u * 5. + i as f32).sin() * 0.7 * (1. - w);
        let (sx, sz) = (ox + dx * 3. + fx, oz + dz * 3. + fz);
        let low = s.floor(sx, sz) + 0.25;
        let p = [
            sx + (mx - sx) * w + dz * curl,
            low + (my - low) * w.powf(1.4) + 0.5 * (TAU * 0.5 * u).sin(),
            sz + (mz - sz) * w - dx * curl,
        ];
        if i % 5 > 0 {
            s.clod(p, (2. - 1.3 * w) * (0.7 + 0.5 * dice(j, 5)), j, 0.16 + 0.5 * u, CLOD)
        } else {
            let size = (0.35 + 0.9 * dice(j, 6).powi(2)) * (1. - 0.5 * w);
            let (q, c) = (u * 11. + i as f32).sin_cos();
            s.from(o.p[0], o.p[2], j);
            s.put(Relic::Block, p, Axis([q, c, 0.], i as f32, size, size * 0.8), 0.)
        }
    }
}
/// Three beats of the scream, each cracks the ground further out.
pub fn rage(s: &mut Storm, o: &Mark, a: f32) {
    let (dx, dz) = turned(o.yaw, 1.);
    let (x, z) = (o.p[0] + dx * 3., o.p[2] + dz * 3.);
    for k in 0..3 {
        let f = k as f32;
        let b = a - f * 0.22;
        s.dust_wall([x, z], [2. + f * 1.5, 7.], b, 26, 1.7, o.seed + k * 100);
        s.plates([x, z], 3.6 + f * 2.3, b, 13 + k * 4, 2.2 - f * 0.4, o.seed + k * 70);
        s.hurl([x, z], 3. + f * 2., b, Fragments { n: 8, speed: 8., size: 1.1 }, o.seed + k * 40)
    }
    let mouth = [o.p[0] + dx * 4., o.p[1] + 8., o.p[2] + dz * 4.];
    s.gush(Wet::Gore, &o.at(mouth), a, 40, 13., [2.4, 0.65])
}
/// From her neck to the end of her tail.
const BACK: [&str; 9] = ["Neck", "Chest", "Waist", "Rise2", "Rise1", "Belly", "Tail1", "Tail3", "Tail5"];
/// Slaver, steam in a rage, earth that runs off her as she comes up.
pub fn breathe(s: &mut Storm, b: &Body) {
    use super::super::super::doom::Stunt;
    let act = b.of.act;
    if act == Stunt::Under {
        return;
    }
    let raging = b.of.raging > 0.;
    if act != Stunt::Death
        && let Some([x, y, z]) = b.on("Mouth")
    {
        let floor = s.floor(x, z);
        let wet = if raging { 9 } else { 4 };
        for i in 0..wet {
            let u = (s.time * 0.8 + i as f32 / wet as f32).fract();
            let drop = y - 1.2 - 8. * u * u;
            if drop > 0.05 {
                let p = [x + (dice(i, 1) - 0.5) * 1.6, floor + drop, z + (dice(i, 2) - 0.5) * 1.6];
                s.drop(Wet::Bile, p, [0., -16. * u, 0.], 0.13, 0.9 - u * 0.4)
            }
        }
    }
    let shed = act == Stunt::Breach && b.t < 2.2;
    if !raging && !shed {
        return;
    }
    for (k, name) in BACK.iter().enumerate() {
        let Some([x, y, z]) = b.on(name) else { continue };
        let k = k as i32;
        let u = (s.time * if shed { 1.6 } else { 0.9 } + dice(k, 3)).fract();
        let high = y + if shed { 0.4 - 4. * u * u } else { 1.2 + 2.6 * u };
        if high < 0. {
            continue;
        }
        let side = (dice(k, 5) - 0.5) * 2.4;
        let tint = if shed {
            CLOD
        } else if k % 2 > 0 {
            OFFAL
        } else {
            FUME
        };
        let p = [x + side, s.floor(x, z) + high, z - side];
        s.puff(p, 0.9 + u * 1.7, k * 31, 0.18 + u * 0.75, tint)
    }
}
