//! The camp's towers and their shots (fort-motion, fort-air, fort-plague, fort-bind, fort-siege, fort-marks). A shot is
//! told by the seconds since it left; `t` below counts from its landing.
use super::*;

const ACID: Hue = [0.46, 1.12, 0.021];
const SOUL: Hue = [0.023, 0.63, 1.27];
const FIRE: Hue = [1.7, 0.48, 0.072];
const BLUE: Hue = [0.08, 0.78, 1.25];
const GREEN: Hue = [0.81, 1.18, 0.035];
pub const LINES: [(&str, Line); 5] = [("sac", sac), ("crystal", crystal), ("D03", acid), ("D04", bind), ("D05", siege)];
/// What a landing leaves on the ground: seconds, and how wide it opens.
const SCARS: [[f32; 2]; 3] = [[2.35, 0.762], [2.19, 0.73], [1.4, 0.654]];

fn travel(l: &Shot, t: f32, arc: f32) -> P3 {
    let p = add(l.from, mul(less(l.hit, l.from), t));
    [p[0], p[1] + 4. * arc * t * (1. - t), p[2]]
}
/// Lights and pieces of a shot stand in the world, not in the tower.
impl Spot<'_> {
    fn shine(&mut self, p: P3, c: Hue, k: f32, wide: f32) {
        if k > 0. {
            // Held before what it lights, or the ground would cut it in half.
            let q = add(p, mul(unit(less(self.air.eye, p)), wide * 0.55));
            self.air.face(Of::Halo, q, wide, wide, 0., 0., mul(c, k))
        }
    }
    fn flare(&mut self, p: P3, c: Hue, power: f32) {
        if power > 0.01 {
            self.air.lamps.push([p[0], p[1], p[2], c[0], c[1], c[2], power, 3.5])
        }
    }
    #[allow(clippy::too_many_arguments)]
    fn along(&mut self, of: Of, p: P3, w: f32, h: f32, way: P3, seed: f32, u: f32, c: Hue) {
        self.air.push(of, card(p, w, way, h, seed, c, u))
    }
    fn gob(&mut self, p: P3, v: P3, size: f32, heat: f32) {
        if size >= 0.02 {
            let speed = v.map(|k| k * k).iter().sum::<f32>().sqrt();
            let long = 1. + (speed * 0.11).min(1.6);
            let way = if speed > 0.001 { unit(v) } else { [0., 1., 0.] };
            self.air.push(Of::Drop, rod(p, way, size / long.sqrt(), size * long, [heat, 0., 0., 0.]))
        }
    }
    /// Sparks thrown out of the landing.
    fn burst(&mut self, p: P3, n: i32, t: f32, c: Hue, speed: f32, fall: f32) {
        if !(0. ..=0.84).contains(&t) {
            return;
        }
        for i in 0..n {
            let q = t / (0.18 + dice(i, 6) * 0.59);
            if q > 1. {
                continue;
            }
            let (sn, cs) = (dice(i, 4) * std::f32::consts::TAU).sin_cos();
            let r = speed * (0.21 + 0.79 * dice(i, 7));
            let v = [cs * r, (dice(i, 9) - 0.22) * speed, sn * r];
            let at = add(p, [v[0] * t, v[1] * t - fall * t * t, v[2] * t]);
            if at[1] < self.air.floor(at[0], at[2]) {
                continue;
            }
            let way = unit([v[0], v[1] - 2. * fall * t, v[2]]);
            let f = 1. - q;
            self.along(Of::Spark, at, 0.024 + dice(i, 2) * 0.048, 0.09 + f * 0.32, way, 0., 0., mul(c, f))
        }
    }
    fn scar(&mut self, k: usize, t: f32) {
        let age = t - if k == 0 { 0.112 } else { 0. };
        let [end, wide] = SCARS[k];
        let power = ramp(0., 0.073, age) * (1. - ramp(end * 0.42, end, age));
        if power > 0. {
            let p = self.h.shot.hit;
            let open = ramp(-0.07, 0.33, age) * wide;
            let mut row = [0.; 16];
            row[..5].copy_from_slice(&[p[0], p[2], power, open, k as f32]);
            self.air.push(Of::Scar, row)
        }
    }
}
/// The swollen sac behind the sting.
fn sac(s: &mut Spot) {
    let charge = 1. - ramp(0.18, 0.48, s.h.shot.age);
    s.halo([0., 0.583, 0.99], GREEN, 0.7 + 0.65 * charge, 0.12 + 0.66 * charge)
}
fn crystal(s: &mut Spot) {
    let (t, q) = (s.h.now, s.h.shot.age);
    let burst = ramp(-0.08, 0.08, q) * (1. - ramp(0.37, 1.39, q));
    let pulse = (t * 2.1).sin() + burst * 3.7;
    s.halo([0., 0., 0.22], BLUE, 1.48, 0.45 + 0.075 * pulse);
    s.light([0.; 3], BLUE, 0.48 + 0.13 * pulse, 1.46);
    for i in 0..s.few(14, 4) {
        let u = wrap(t * (0.36 + 0.04 * (i % 3) as f32) + i as f32 * 0.618);
        let (sn, cs) = (t * 1.9 + i as f32 * 2.4 + u * 2.4).sin_cos();
        let r = 0.44 + 0.09 * (u * 5. + i as f32).sin();
        s.glow([r * cs, u * 1.17 - 0.57, r * sn], BLUE, 0.087, (u * PI).sin(), 1.)
    }
}
/// A strand follows the sting, then spatters and steams.
fn acid(s: &mut Spot) {
    let l = s.h.shot;
    stream(s, &l);
    let t = l.age - l.fly;
    if !(0. ..=2.55).contains(&t) {
        return;
    }
    s.scar(0, t);
    let [x, hit, z] = l.hit;
    let power = ramp(0., 0.085, t) * (1. - ramp(0.34, 1.9, t));
    s.flare(l.hit, ACID, 2.4 * power);
    s.shine(l.hit, ACID, 0.3 * power, 1.56);
    s.burst(l.hit, 21, t, ACID, 3.85, 6.1);
    if t > 0.09 && t < 0.09 + 0.115 + 0.033 + 0.39 + 0.092 {
        let row = [x, z, 0.11, 0.34, 0.24, 0.8, 1.14, t - 0.09, 0.115, 0.033, 0.39, 15., 0.092, 0., 0., 0.];
        s.air.push(Of::Curtain, row)
    }
    for i in 0..s.few(63, 24) {
        let v = t - dice(i, 52) * 0.23;
        if !(0. ..=0.96).contains(&v) {
            continue;
        }
        let (sn, cs) = (i as f32 * 2.41).sin_cos();
        let rad = 0.77 + 2.58 * dice(i, 53);
        let vy = 4.82 * dice(i, 50);
        let p = [x + v * rad * sn, hit + v * vy - 8.7 * v * v, z + v * rad * cs];
        if p[1] > s.air.floor(p[0], p[2]) {
            let size = 0.044 + 0.127 * dice(i, 54).powi(3);
            s.gob(p, [rad * sn, vy - 17.4 * v, rad * cs], size, 0.88 - 0.73 * v)
        }
    }
    for i in 0..s.few(26, 8) {
        let v = t - 0.11 - 1.16 * dice(i, 62);
        if !(0. ..=1.).contains(&v) {
            continue;
        }
        let r = 0.21 + 1.01 * dice(i, 61);
        let (sn, cs) = (i as f32 * 7.).sin_cos();
        let y = s.air.floor(x + sn * r, z + cs * r);
        let w = 0.53 + 0.73 * v;
        let p = [x + sn * r, y + 0.15 + v * 0.79, z + cs * r];
        s.air.face(Of::Mist, p, w, w, i as f32, v, [0.28, 0.5, 0.037]);
        if v < 0.38 {
            s.gob([p[0], y + 0.07, p[2]], [0., 0.07, 0.], 0.15 * (v / 0.38 * PI).sin(), 1.17)
        }
    }
}
fn stream(s: &mut Spot, l: &Shot) {
    let charge = ramp(-0.52, 0., l.age) * (1. - ramp(0.26, 0.46, l.age));
    s.shine(l.from, ACID, 0.74 * charge, 1.04);
    s.flare(l.from, ACID, charge * 0.84);
    let n = s.few(36, 19);
    for i in 0..n {
        let f = i as f32 / n as f32;
        let u = (l.age - f * 0.31_f32.min(l.fly * 0.97)) / l.fly;
        if !(0. ..=1.).contains(&u) {
            continue;
        }
        let spread = 0.015 + 0.136 * f * u;
        let p = add(travel(l, u, 1.16), [(i as f32 * 11.5).sin() * spread, (i as f32 * 3.2).cos() * spread, 0.]);
        let mut way = less(l.hit, l.from);
        way[1] += 4.64 * (1. - 2. * u);
        let w = if i == 0 { 0.346 } else { (0.158 + 0.076 * dice(i, 1)) * (1. - 0.32 * f) };
        s.gob(p, way, w, 0.68 + 0.35 * dice(i, 31));
        if i % 5 == 0 {
            s.shine(p, ACID, 0.27, 0.84)
        }
    }
}
/// Three strands twist to the target, then close about it.
fn bind(s: &mut Spot) {
    let l = s.h.shot;
    let t = l.age - l.fly;
    let time = s.h.now;
    let charge = ramp(-1.08, -0.26, t) * (1. - ramp(0.08, 0.31, t));
    if charge > 0. {
        s.shine(l.from, SOUL, charge * 0.83, 2.08);
        for i in 0..s.few(11, 4) {
            let u = wrap(i as f32 * 0.618 + time * 1.31);
            let a = i as f32 * 2.38 + u * 2.67;
            let way = unit([a.cos(), 0.38 * (2. * a).sin(), a.sin()]);
            let p = add(l.from, mul(way, 0.94 * (1. - u)));
            s.along(Of::Wisp, p, 0.142, 0.57, way, i as f32, charge * (u * PI).sin(), [0.072, 0.7, 1.2])
        }
    }
    let c = [l.hit[0], s.air.floor(l.hit[0], l.hit[2]), l.hit[2]];
    let head = ramp(-l.fly, 0., t);
    let life = head * (1. - ramp(1., 1.29, t));
    let trap = ramp(0., 0.21, t) * (1. - ramp(1.36, 1.82, t));
    if life > 0. || trap > 0. {
        let (f, h) = (l.from, l.hit);
        s.air.push(Of::Cord, [f[0], f[1], f[2], head, h[0], h[1], h[2], life, c[0], c[1], c[2], trap, 0., 0., 0., 0.])
    }
    if !(0. ..=2.15).contains(&t) {
        return;
    }
    s.scar(1, t);
    let power = ramp(-0.23, 0.005, t) * (1. - ramp(0.93, 1.82, t));
    let f = (-t * 12.).exp();
    if t < 1.29 {
        for j in 0..s.few(14, 6) {
            let u = wrap(time * 1.03 + j as f32 * 0.618);
            s.shine(travel(&l, u, 1.18), SOUL, 0.151 * power, 0.68)
        }
    }
    s.flare(l.hit, SOUL, 2.5 * power + 4. * f);
    s.shine(l.hit, SOUL, 1.12 * f + 0.18 * power, 1.51);
    s.burst(l.hit, 42, t, SOUL, 3.15, 2.14);
    for i in 0..s.few(13, 5) {
        let (sn, cs) = (i as f32 * 2.4 + time * 1.22).sin_cos();
        let r = 0.32 + dice(i, 4) * 0.34;
        let (x, z) = (c[0] + sn * r, c[2] + cs * r);
        let y = s.air.floor(x, z);
        let u = wrap(i as f32 * 0.564 + time * 0.79);
        let soul = power * (u * PI).sin();
        s.air.face(Of::Wisp, [x, y + 0.44 + u * 0.58, z], 0.21, 0.91, i as f32, soul, [0.018, 0.36, 0.9]);
        let fog = [x, y + 0.1 + 0.18 * u, z];
        s.air.face(Of::Mist, fog, 1., 0.66, i as f32, 1. - power * 0.71, [0.14, 0.43, 0.64])
    }
}
/// The burning giant's bone. The client draws the stone itself.
fn siege(s: &mut Spot) {
    let l = s.h.shot;
    let p = l.age / l.fly;
    if (0. ..1.).contains(&p) {
        trail(s, &l, p)
    }
    let t = l.age - l.fly;
    if !(0. ..=1.45).contains(&t) {
        return;
    }
    s.scar(2, t);
    let f = (-t * 14.).exp();
    let c = [l.hit[0], s.air.floor(l.hit[0], l.hit[2]), l.hit[2]];
    s.flare(l.hit, FIRE, f * 9.);
    s.shine(l.hit, FIRE, 1.68 * f, 2.16);
    let n = s.few(60, 23);
    s.burst(l.hit, n, t, [3.4, 1.39, 0.16], 5.75, 7.2);
    scatter(s, c, t);
    cinders(s, c, t);
    for i in 0..s.few(21, 10) {
        let v = (t - dice(i, 40) * 0.086) / (1.24 - 0.47 * dice(i, 41));
        if !(0. ..1.).contains(&v) {
            continue;
        }
        let (sn, cs) = (i as f32 * 2.4).sin_cos();
        let r = 0.13 + (1. - (1. - v).powi(3)) * (1.15 + dice(i, 43) * 1.42);
        let (x, z) = (c[0] + r * sn, c[2] + r * cs);
        let h = if i % 4 == 0 { 1.88 } else { 1. } * (0.43 + 0.96 * dice(i, 44)) * (0.45 + (PI * v).sin());
        let foot = [x, s.air.floor(x, z) - 0.04, z];
        s.air.stand(Of::Dust, foot, 1.15 + v * 2.1, h * 0.78, 0.26, i as f32, v, [0.53, 0.35, 0.2])
    }
}
fn trail(s: &mut Spot, l: &Shot, p: f32) {
    for i in 0..s.few(12, 5) {
        let k = i as f32;
        let u = p - k * 0.021;
        if u <= 0. {
            break;
        }
        let w = 0.46 + k * 0.047;
        s.air.face(Of::Mist, travel(l, u, 1.18), w, w, k, k * 0.078, [0.28, 0.196, 0.125])
    }
    let at = travel(l, p, 1.18);
    let power = ramp(0., 0.067, p);
    s.shine(at, FIRE, 0.39 * power, 1.58);
    s.flare(at, FIRE, 1.46 * power);
    let mut back = less(l.from, l.hit);
    back[1] -= 4.72 * (1. - 2. * p);
    let back = unit(back);
    for i in 0..s.few(9, 4) {
        let (sn, cs) = (i as f32 * 2.4).sin_cos();
        let r = 0.11 + 0.147 * dice(i, 31);
        let q = add(add(at, mul(back, 0.08)), [r * cs, r * sn, 0.16 * sn]);
        let high = power * (0.65 + 1.01 * dice(i, 32));
        s.along(Of::Flame, q, 0.32 + 0.29 * dice(i, 42), high, back, i as f32, 0.57 + 0.26 * dice(i, 41), [1.; 3])
    }
    for i in 0..s.few(37, 13) {
        let f = wrap(i as f32 * 0.618 + s.h.now * 2.43);
        if p < 0.32 * f {
            continue;
        }
        let (sn, cs) = (i as f32 * 2.4).sin_cos();
        let r = 0.14 + f * dice(i, 9) * 0.48;
        let q = add(travel(l, p - f * 0.32, 1.18), [r * cs, r * sn + f * 0.15, 0.]);
        let c = [2.7 * (1. - f), 0.68 * (1. - f), 0.03];
        s.along(Of::Spark, q, 0.036, 0.175 * (1. - f), back, 0., 0., c)
    }
}
/// Broken bone and stone leave the crater, roll and sink.
fn scatter(s: &mut Spot, c: P3, t: f32) {
    for i in 0..s.few(30, 15) {
        let angle = std::f32::consts::TAU * dice(i, 11);
        let rad = (0.57 + dice(i, 13) * 2.15) * 1.35;
        let (h, g) = (0.37, 10.2);
        let vy = 1.3 + 4.9 * dice(i, 12);
        let flight = (vy + (vy * vy + 4. * g * h).sqrt()) / (2. * g);
        let v = t.min(flight);
        let (x, z) = (c[0] + angle.sin() * v * rad, c[2] + angle.cos() * v * rad);
        let size = 0.078 + 0.27 * dice(i, 17).powi(3);
        let k = size * (1. - ramp(flight + 0.05, flight + 0.35, t));
        if k <= 0. {
            continue;
        }
        let y = s.air.floor(x, z) + (h + vy * v - g * v * v).max(0.) + size * 0.076;
        let [a, b, d] =
            super::super::storm::spun([k, k * 0.63, k * 0.73], v * 8. + 13. * dice(i, 15), v * 12. + angle, v * 14.);
        s.air.push(Of::Stone, super::super::ink::place([x, y, z], a, b, d, [0.; 4]))
    }
}
fn cinders(s: &mut Spot, c: P3, age: f32) {
    let fade = 1. - ramp(0.37, 1.38, age);
    for i in 0..s.few(16, 7) {
        let t = age - dice(i, 7) * 0.105;
        let size = (0.41 + dice(i, 8) * 1.48) * (-t * 2.16).exp() * fade;
        if t <= 0. || size < 0.028 {
            continue;
        }
        let (sn, cs) = (i as f32 * 2.4).sin_cos();
        let r = (0.14 + 1.24 * dice(i, 14)) * ramp(-0.07, 0.26, t);
        let (x, z) = (c[0] + cs * r, c[2] + sn * r);
        let foot = [x, s.air.floor(x, z) - 0.015, z];
        s.air.stand(Of::Flame, foot, 0.57 * size + 0.26, size * 1.18, 0.34, i as f32, 0.57 + 0.43 * fade, [1.; 3])
    }
    s.shine(c, FIRE, 0.43 * fade, 2.6)
}
