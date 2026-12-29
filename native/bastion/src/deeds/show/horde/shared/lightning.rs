//! Lightning strokes and forks, including short arcs over a body.
use super::*;

/// Shapes of a bolt a second.
const BEAT: f32 = 19.;
struct Stroke {
    wide: f32,
    rough: f32,
    alpha: f32,
    ink: Hue,
    reach: f32,
}
impl Storm {
    /// One point of a ribbon and half its width as a vector. The first begins a new one.
    pub fn point(&mut self, first: bool, p: P3, d: P3, ink: Hue, alpha: f32) {
        if !first
            && let Some((a, w)) = self.last
            && self.ribbons.len() < 4800
        {
            self.ribbons.push([
                a[0], a[1], a[2], p[0], p[1], p[2], w[0], w[1], w[2], d[0], d[1], d[2], ink[0], ink[1], ink[2], alpha,
            ])
        }
        self.last = Some((p, d))
    }
    fn stroke(&mut self, a: P3, b: P3, k: i32, style: Stroke) {
        let Stroke { wide, rough, alpha, ink, reach } = style;
        let d = less(b, a);
        let far = dot(d, d).sqrt();
        if far < 0.05 || alpha < 0.02 {
            return;
        }
        let n = ((far / (0.1 + 0.035 * far)).ceil() as i32).clamp(6, 34);
        // A thread, however strong: near the eye it would be a bar.
        let to = less(self.eye, a);
        let wide = wide.min(0.0045 * dot(to, to).sqrt());
        let s = unit(cross(d, to));
        let up = unit(cross(s, d));
        // Kinks within kinks: each finer run of them half as wide.
        let bend = |u: f32, c: i32| {
            let (mut sum, mut many, mut high) = (0., 2.6, 1.);
            for o in 0..4 {
                let x = u * many + 0.37 * o as f32;
                let i = x as i32;
                let at = |i: i32| dice(k.wrapping_mul(57) + i * 7 + o, c) - 0.5;
                sum += (at(i) + (at(i + 1) - at(i)) * x.fract()) * high;
                (many, high) = (many * 2.3, high * 0.52)
            }
            sum
        };
        let at = |i: i32| {
            let u = reach.min(i as f32 / n as f32);
            let slack = (6. * u * (1. - u)).min(1.) * rough * 1.7;
            add(add(a, mul(d, u)), add(mul(s, bend(u, 201) * slack), mul(up, bend(u, 202) * slack * 0.7)))
        };
        let end = ((reach * n as f32).ceil() as i32).min(n);
        let (mut old, mut q) = (at(0), at(0));
        for i in 0..=end {
            let next = at((i + 1).min(end));
            let v = i as f32 / end.max(1) as f32;
            let w = wide * (0.55 + 0.45 * dice(i + k, 203)) * (1.15 - 0.9 * v * v) * (v * 9. + 0.35).min(1.);
            // Square to its own way here, so that a kink does not pinch it. Above 4 the ribbon knows it for a bolt.
            let across = unit(cross(less(next, old), less(self.eye, q)));
            self.point(i == 0, q, mul(across, w * 2.6), ink, 4. + alpha);
            (old, q) = (q, next)
        }
    }
    /// A bolt of `power` (1: a tower's) that jumps to a new shape many times a second. Limbs fork off a strong one.
    #[allow(clippy::too_many_arguments)]
    pub fn arc(&mut self, a: P3, b: P3, seed: i32, power: f32, alpha: f32, ink: Hue, reach: f32) {
        if alpha <= 0.02 {
            return;
        }
        let k = (self.time * BEAT) as i32 * 31 + seed;
        let d = less(b, a);
        let far = dot(d, d).sqrt();
        let rough = (far * 0.09).min(1.5) * (0.7 + 0.3 * power);
        self.stroke(a, b, k, Stroke { wide: 0.17 * power, rough, alpha, ink, reach });
        self.stroke(a, b, k + 5, Stroke { wide: 0.06 * power, rough: rough * 1.5, alpha: alpha * 0.75, ink, reach });
        if power < 0.7 {
            return;
        }
        for i in 0..(3. + power * 2.).ceil() as i32 {
            let u = 0.15 + 0.75 * dice(k + i, 211);
            if u > reach {
                continue;
            }
            let from = add(a, mul(d, u));
            let long = far * (0.12 + 0.2 * dice(k + i, 212));
            let (z, x) = (dice(k + i, 213) * TAU).sin_cos();
            let to = add(from, [x * long, -long * dice(k + i, 214), z * long]);
            self.stroke(
                from,
                to,
                k + 9 + i,
                Stroke { wide: 0.05 * power, rough: rough * 0.6, alpha: alpha * 0.6, ink, reach: 1. },
            )
        }
    }
    /// Short arcs crawling over a body `r` metres round `p`.
    pub fn crawl(&mut self, p: P3, r: f32, seed: i32, n: i32, alpha: f32, ink: Hue) {
        let k = (self.time * 13.) as i32 * 17 + seed;
        for i in 0..n {
            if dice(k + i, 221) > 0.62 {
                continue;
            }
            let (a, b) = (dice(k + i, 222) * TAU, dice(k + i, 223) * 3. - 1.5);
            let c = a + 0.5 + dice(k + i, 224) * 1.1;
            let e = b + (dice(k + i, 225) - 0.5) * 1.6;
            let on = |u: f32, v: f32| add(p, mul([u.cos() * v.cos(), v.sin(), u.sin() * v.cos()], r));
            self.stroke(
                on(a, b),
                on(c, e),
                k + i * 3,
                Stroke { wide: 0.045 + r * 0.012, rough: r * 0.28, alpha, ink, reach: 1. },
            )
        }
    }
}
