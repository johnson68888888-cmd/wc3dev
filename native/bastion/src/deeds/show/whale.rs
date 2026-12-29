//! The leviathan rises through a rift, strikes the lane and dives.
use super::{queen::spot, *};
use crate::deeds::show::forms::{Life, Spray, Stamp};
/// Second after the lock at which the snout breaks the surface, and at which the dive shuts the water over it.
const BREACH: f32 = 0.28;
const DIVE: f32 = 3.05;

pub fn depths(s: &mut Ink, w: &Tide, c: &Cast, t: f32) {
    let lock = w.beat(Move::Depths, 0);
    let v = t - lock;
    warn(s, w, c, t, v, lock);
    rift(s, w, c, t, v, lock);
    if c.cut {
        return;
    }
    ebb(s, w, c, t, v, lock);
    if v <= 0. {
        return;
    }
    let at = w.whale.at(v);
    if v < w.whale.seconds {
        let [x, y, z] = spot(s, c, at[0], 0.);
        s.whale = [x, y + at[1], z, c.yaw, at[2], v]
    }
    breach(s, c, v);
    inhale(s, w, c, v, at);
    furrow(s, w, c, v);
    bite(s, w, c, v);
    slap(s, w, c, v);
    dive(s, c, v);
    let glow = 0.5 * (-(v - BREACH).abs() * 6.).exp() + 0.6 * (-(v - w.whale.bite).abs() * 8.).exp();
    let [x, y, z] = spot(s, c, if v < 1. { 0. } else { 18. }, 0.);
    s.halo(x, y + 3., z, 16., glow, LUME)
}
fn warn(s: &mut Ink, w: &Tide, c: &Cast, t: f32, v: f32, lock: f32) {
    let (d, k) = (&w.depths, &w.whale);
    let long = d.to - d.from;
    let [mx, _, mz] = spot(s, c, d.from + long / 2., 0.);
    let fade = if c.cut { 1. - sat((t - c.end) / 0.3) } else { sat(t / 0.3).min(1. - sat((v - k.bite + 0.12) / 0.25)) };
    s.zone(Shape::Strip, Stamp([mx, mz], d.half, c.yaw), long / 2., t / (lock + k.lunge), fade, 1.);
    let tail = sat((v - k.lunge) / 0.25).min(1. - sat((v - k.slap) / 0.25));
    let [sx, _, sz] = spot(s, c, d.slap_at, 0.);
    s.zone(Shape::Disc, Stamp([sx, sz], d.slap_r, 0.), 0., (v - k.lunge) / (k.slap - k.lunge), tail, 0.)
}
/// Runnels drawn back over the whole lane into the rift, faster and faster.
fn ebb(s: &mut Ink, w: &Tide, c: &Cast, t: f32, v: f32, lock: f32) {
    if v > w.whale.lunge {
        return;
    }
    let pull = glide(t / lock);
    let (sin, cos) = c.yaw.sin_cos();
    for i in 0..110 {
        let life = (dice(i + c.serial as i32, 31) + t * (0.35 + pull * 0.75)) % 1.;
        let a = w.depths.to * (1. - life).powf(1.25);
        let b = (dice(i, 32) - 0.5) * 2. * w.depths.half * (0.35 + 0.65 * (1. - life));
        let [x, y, z] = spot(s, c, a, b + (life * 9. + i as f32).sin() * 0.25);
        // While it inhales the water leaves the ground.
        let lift = if v > 0.75 { sat((v - 0.75) * 1.4) * life * life * 3.6 * dice(i, 33) } else { 0. };
        let speed = 6. + pull * 9.;
        let size = (0.13 + 0.3 * dice(i, 34).powi(3)) * sat(t * 1.4) * (0.5 + pull * 0.7);
        s.gob([x, y + 0.08 + lift, z], [-sin * speed, lift, -cos * speed], size, 0.8 - life * 0.3);
        if i % 5 == 0 {
            s.wet(x, z, 0., 0.55, 0.4 + pull * 0.35, 0.5)
        }
    }
}
fn rift(s: &mut Ink, w: &Tide, c: &Cast, t: f32, v: f32, lock: f32) {
    let [x, y, z] = spot(s, c, -0.4, 0.);
    let open = if c.cut {
        1. - sat((t - c.end) / 0.5)
    } else {
        (glide(t / lock) * 0.72 + glide((v + 0.15) / 0.4) * 0.38).min(1.1)
    };
    let shut = 1. - glide((v - w.whale.lunge - 0.25) / 1.6);
    // What swims below is small and slow at first, then it fills the rift and comes up.
    let rise = sat(t / lock);
    let far = 21. * (1. - glide(rise * 1.15));
    let [sx, _, sz] = spot(s, c, far, (rise * 5.).sin() * 1.6 * (1. - rise));
    let seen = ((t - 0.3) * 1.6).clamp(0., 1.).min(1. - sat((v + 0.45) / 0.4));
    let (sin, cos) = c.yaw.sin_cos();
    let dark = if c.cut { 0. } else { seen * 0.9 };
    s.rift = [x, z, sin, cos, 5.4, open * shut, sx, sz, 8. + rise * 5., dark];
    if c.cut || v > 0.6 {
        return;
    }
    let boil = glide((t - 0.5) / 1.4);
    for i in 0..26 {
        let (b, a) = (i as f32 * 2.4 + t * 2.2).sin_cos();
        let r = (0.6 + 3.8 * dice(i, 35)) * open;
        let u = (dice(i, 36) + t * 1.6) % 1.;
        let p = [x + a * r, y + (u * std::f32::consts::PI).sin() * 1.1 * boil, z + b * r];
        s.gob(p, [0., 1. - u * 2., 0.], 0.24 * boil * (1. - u * 0.5), 0.8);
        if i % 6 == 0 {
            s.mist(p[0], y + 0.6, p[2], 2.6, i as f32, u)
        }
    }
}
fn breach(s: &mut Ink, c: &Cast, v: f32) {
    let a = v - BREACH;
    if a <= 0. || a > 1.8 {
        return;
    }
    let [x, y, z] = spot(s, c, 0., 0.);
    let seed = c.serial as f32;
    let crown = Curtain { x, z, yaw: c.yaw, age: a, rise: 0.22, hang: 0.22, fall: 0.62, ..Curtain::default() };
    s.curtain(Curtain { rx: 4., rz: 3.2, high: 5.6, out: 3.6, seed, ..crown });
    s.curtain(Curtain { rx: 3., rz: 2.4, high: 8.8, out: 1.5, rise: 0.3, seed: seed + 3., ..crown });
    s.curtain(Curtain {
        rx: 5.2,
        rz: 4.6,
        high: 2.2,
        out: 3.4,
        rise: 0.14,
        hang: 0.08,
        fall: 0.4,
        seed: seed + 6.,
        ..crown
    });
    s.scatter([x, y + 2., z], a, Spray(90, 9., 0.62, c.serial as i32), 17.);
    for i in 0..9 {
        let (sin, cos) = (i as f32 * 0.7).sin_cos();
        let u = (a - dice(i, 37) * 0.1) / 0.95;
        s.gout([x + cos * 3.4, y, z + sin * 3.4], [4.2, 6.5], i + c.serial as i32, u);
        s.mist(x + cos * 4., y + 2. + a * 2., z + sin * 4., 5. + a * 3., i as f32 * 5., a / 1.8)
    }
    if a < 0.35 {
        s.wet(x, z, 0., 3. + a * 14., 1., 1.)
    }
}
/// Air and spray torn into the open mouth: a funnel with depth, not a disc.
fn inhale(s: &mut Ink, w: &Tide, c: &Cast, v: f32, at: [f32; 3]) {
    let k = sat((v - 0.72) / 0.25).min(1. - sat((v - w.whale.lunge + 0.06) / 0.1));
    if k <= 0. {
        return;
    }
    let jaw = at[0] + w.whale.nose * 0.9 * at[2].cos();
    let high = at[1] + 1.9 + w.whale.nose * 0.9 * at[2].sin();
    let (sin, cos) = c.yaw.sin_cos();
    let way = [-sin * 16., 3., -cos * 16.];
    for i in 0..70 {
        let life = (dice(i, 38) + v * 1.9) % 1.;
        let far = (1. - life).powf(1.4);
        let turn = (i % 5) as f32 * 1.257 + far * 5. + v * 6.;
        let r = 0.5 + far * 4.6;
        let [x, y, z] = spot(s, c, jaw + far * 11., turn.cos() * r);
        let h = high * (1. - far * 0.75) + turn.sin() * r * 0.55;
        if h < 0.05 {
            continue;
        }
        if i % 2 == 1 {
            s.gob([x, y + h, z], way, 0.26 * k * (0.4 + far), 0.6)
        } else {
            s.drop([x, y + h, z], way, 0.24, k)
        }
    }
    for i in 0..6 {
        let life = (i as f32 / 6. + v * 1.3) % 1.;
        let [x, y, z] = spot(s, c, jaw + (1. - life) * 9., 0.);
        let size = 1.6 + (1. - life) * 4.5;
        s.mist(x, y + high * (0.35 + life * 0.6), z, size, i as f32 * 7., 0.15 + life * 0.45)
    }
}
/// Two walls of water stand up beside the body as it comes down the lane.
fn furrow(s: &mut Ink, w: &Tide, c: &Cast, v: f32) {
    let a = v - w.whale.lunge;
    if a <= 0. || a > 2. {
        return;
    }
    for k in 0..6 {
        let far = 4. + k as f32 * 3.7;
        let age = a - 0.045 * k as f32 - 0.05;
        for side in [-1, 1] {
            let [x, y, z] = spot(s, c, far, side as f32 * (w.depths.half - 0.5 + age.max(0.) * 1.1));
            let high = 4.2 + 1.9 * (k as f32 * 0.62).sin();
            s.curtain(Curtain {
                x,
                z,
                yaw: c.yaw,
                rx: 0.5,
                rz: 2.3,
                high,
                out: 1.9,
                age,
                rise: 0.13,
                hang: 0.16,
                fall: 0.55,
                seed: (c.serial as i32 + k * 3 + side) as f32,
            });
            s.scatter([x, y + high * 0.6, z], age, Spray(9, 5., 0.42, c.serial as i32 + k * 7 + side), 9.);
            s.gout([x, y, z], [3.4, high * 1.35], k + side, age / 0.8)
        }
        let [x, _, z] = spot(s, c, far, 0.);
        if age > 0. && age < 0.25 {
            s.wet(x, z, 0., w.depths.half + 0.6, 1., 1.)
        }
    }
}
/// The snout goes into the ground at the end of the lane.
fn bite(s: &mut Ink, w: &Tide, c: &Cast, v: f32) {
    let hit = v - w.whale.bite;
    if hit <= 0. {
        return;
    }
    let [x, y, z] = spot(s, c, 21.5, 0.);
    s.curtain(Curtain {
        x,
        z,
        yaw: c.yaw,
        rx: 4.4,
        rz: 2.,
        high: 7.6,
        out: 4.2,
        age: hit,
        rise: 0.16,
        hang: 0.14,
        fall: 0.6,
        seed: c.serial as f32 + 90.,
    });
    s.burst([x, y, z], hit, 5.2, c.serial as i32 + 91, true);
    if hit > 1.5 {
        return;
    }
    for i in 0..20 {
        let turn = i as f32 * 2.4;
        let speed = 3. + 8. * dice(i, 39);
        let h = (6. + 8. * dice(i, 40)) * hit - 8.5 * hit * hit;
        if h > 0. {
            let p = [x + turn.cos() * speed * hit, y + h, z + turn.sin() * speed * hit];
            s.stone(p, 0.3 + 0.6 * dice(i, 41), [turn, hit * 7., hit * 5.])
        }
    }
}
fn slap(s: &mut Ink, w: &Tide, c: &Cast, v: f32) {
    let a = v - w.whale.slap;
    if a <= 0. {
        return;
    }
    let [x, y, z] = spot(s, c, w.depths.slap_at, 0.);
    let seed = c.serial as f32;
    s.burst([x, y, z], a, 5.6, c.serial as i32 + 30, true);
    s.ring([x, z], Life(a, 0.3), [2., w.depths.slap_r + 1.6], 3.4, seed + 31.);
    s.curtain(Curtain {
        x,
        z,
        yaw: c.yaw,
        rx: 4.8,
        rz: 1.,
        high: 6.6,
        out: 2.4,
        age: a,
        rise: 0.12,
        hang: 0.12,
        fall: 0.5,
        seed: seed + 32.,
    })
}
/// It goes under where the lane ends. Swell and foam run out over the ground and thin away.
fn dive(s: &mut Ink, c: &Cast, v: f32) {
    let a = v - DIVE;
    if a <= 0. {
        return;
    }
    let [x, y, z] = spot(s, c, 22., 0.);
    let seed = c.serial as f32;
    s.ring([x, z], Life(a, 0.55), [2.4, 7.5], 2., seed + 50.);
    s.ring([x, z], Life(a - 0.75, 0.7), [1.4, 8.5], 1., seed + 51.);
    if a < 1.3 {
        s.wet(x, z, 0., 4.6, 0.85, 1.);
        for i in 0..18 {
            let u = (dice(i, 42) + a * 1.5) % 1.;
            let (b, k) = (i as f32 * 2.4).sin_cos();
            let r = 3.4 * dice(i, 43);
            let p = [x + k * r, y + (u * std::f32::consts::PI).sin() * 0.9, z + b * r];
            s.gob(p, [0., 1. - 2. * u, 0.], 0.42 * (1. - a / 1.3), 0.7)
        }
    }
    for i in 0..12 {
        let [mx, my, mz] = spot(s, c, 2. + i as f32 * 1.9, (i as f32 * 2.1).sin() * 3.);
        s.mist(mx, my + 0.8 + a * 0.25, mz, 4.4 + a, i as f32 * 3., (a + dice(i, 44) * 0.5) / 3.6)
    }
}
