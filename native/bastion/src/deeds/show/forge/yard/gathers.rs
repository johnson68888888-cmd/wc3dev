//! What gathers on a tower before it speaks, and what hangs about it after: current on the rods, light pulled into the
//! mouth, steam off a hot barrel. Read from the tower's own clock, so it always peaks at the shot.
use super::*;
use crate::deeds::show::forms::Glow;

/// The tower's points turn with its barrel.
struct Sight<'a> {
    m: &'a Rigged<'a>,
    a: &'a Aim,
}
impl Sight<'_> {
    /// A spot given ahead, up and to the right of its foot, in metres of the model.
    fn spot(&self, p: P3, pitch: f32) -> P3 {
        self.at(mul(p, self.m.size), pitch)
    }
    fn at(&self, q: P3, pitch: f32) -> P3 {
        let h = self.m.w.hinge;
        let ((s, c), (sp, cp)) = (self.a.yaw.sin_cos(), pitch.sin_cos());
        let (a, u) = (q[0] - h[0], q[1] - h[1]);
        let ahead = h[0] + a * cp - u * sp;
        let f = self.m.foot;
        [f[0] + s * ahead - c * q[2], f[1] + h[1] + a * sp + u * cp, f[2] + c * ahead + s * q[2]]
    }
    fn aimed(&self, p: P3) -> P3 {
        self.spot(p, self.a.pitch)
    }
    fn mouth(&self, k: usize) -> P3 {
        self.at(self.m.w.mouths[k], self.a.pitch)
    }
    /// 0..1 towards the shot at `at`, 0 after it.
    fn rise(&self, from: f32, at: f32) -> f32 {
        let t = self.a.shown;
        if t < from || t >= at { 0. } else { eased((t - from) / (at - from)) }
    }
}
fn steam(s: &mut Storm, p: P3, a: f32, seed: i32, n: i32) {
    if !(0. ..=1.8).contains(&a) {
        return;
    }
    for i in 0..n {
        let b = a - i as f32 * 0.12;
        if b > 0. {
            s.puff(add(p, [0., 0.2 + b * 1.5, 0.]), 0.5 + b * 1.5, seed + i, 0.25 + b * 0.55, STEAM)
        }
    }
}
pub fn draw(s: &mut Storm, m: &Rigged, a: &Aim, over: bool) {
    if !m.st.run {
        return;
    }
    let w = Sight { m, a };
    let (t, at) = (a.shown, m.w.fire[0]);
    match m.w.id {
        T02 if t >= 0. => steam(s, w.mouth(0), t - m.w.fire[1], 3, 5),
        T03 => {
            let k = w.rise(0.1, at);
            let p = w.mouth(0);
            if k > 0. {
                draw_in(s, p, 3.4, k, 40, BLUE);
                s.glow(p, 1. + 2.6 * k, BLUE, 1.2 * k);
                s.crawl(p, 0.5 + 0.2 * k, 9, (7. * k).round() as i32, k, VOLT)
            }
            for u in [0.2, 0.55] {
                steam(s, w.aimed([1.4 + u * 2.6, 2.95, 0.]), t - at - 0.12, 5 + (u * 10.) as i32, 4)
            }
        }
        T04 => rods(s, &w, at),
        T05 => {
            for (i, &at) in m.w.fire.iter().enumerate() {
                let k = w.rise(at - 0.34, at);
                let p = w.mouth(i);
                let j = i as i32;
                s.crawl(p, 0.55 + 0.25 * k, j * 11, 1 + (8. * k).round() as i32, 0.3 + 0.7 * k, VOLT);
                if k > 0. {
                    s.glow(p, 1.2 + 2. * k, BLUE, 1.2 * k);
                    // The crown hands the charge round between its three balls.
                    s.arc(w.mouth((i + 2) % 3), p, j * 5, 0.55, Glow(VOLT, k * 0.8), 1.)
                }
            }
        }
        T06 => rings(s, &w, at),
        T09 => motor(s, &w, w.rise(1.2, at)),
        T10 => dragon(s, &w, at),
        _ => {}
    }
    if over {
        // Overload spills over the housing.
        s.crawl(add(m.foot, [0., 1.5, 0.]), 1.6, 90 + m.foot[0] as i32, 5, 0.7, PALE)
    }
}
fn rods(s: &mut Storm, w: &Sight, at: f32) {
    let k = w.rise(0., at);
    let o = add(w.mouth(0), [0., k * 0.3, 0.]);
    s.crawl(o, 0.75 + 0.35 * k, 4, 2 + (9. * k).round() as i32, 0.35 + 0.65 * k, VOLT);
    s.glow(o, 2. + 3. * k, BLUE, 0.3 + 1.1 * k);
    // Arcs climb the four horns to the ball.
    for i in 0..4 {
        if k <= 0.1 {
            break;
        }
        let (d, c) = (i as f32 * 1.571 + 0.785 + w.a.yaw).sin_cos();
        let low = (2.6 + 1.6 * ((s.time * 2.2 + i as f32 * 0.27) % 1.)) * w.m.size;
        let r = 1.15 * w.m.size;
        s.arc(add(w.m.foot, [c * r, low, d * r]), o, i * 9, 0.5, Glow(VOLT, k * 0.9), 1.)
    }
}
fn rings(s: &mut Storm, w: &Sight, at: f32) {
    let t = w.a.shown;
    for (i, (x, r)) in [(1.06, 1.05), (2.32, 0.95), (3.2, 0.6)].into_iter().enumerate() {
        // Ring after ring takes up the charge, from the breech to the mouth.
        let from = i as f32 * 0.42;
        let on = if t >= from + 0.7 && t < at { 1. } else { w.rise(from, from + 0.7) };
        if on <= 0. {
            continue;
        }
        let up = 3.45 - x * 0.09;
        for j in 0..4 {
            let (d, c) = (j as f32 * 1.571 + w.a.spin * TAU * (1. + i as f32 * 0.6)).sin_cos();
            let rim = w.aimed([x, up + d * r, c * r]);
            s.arc(rim, w.aimed([x + 0.5, up - 0.05, 0.]), i as i32 * 13 + j, 0.45, Glow(PALE, on * 0.9), 1.)
        }
        s.glow(w.aimed([x, up, 0.]), 2.4 * r, BLUE, 0.8 * on)
    }
    let k = w.rise(0.7, at);
    let p = w.mouth(0);
    draw_in(s, p, 4., k, 60, BLUE);
    s.glow(p, 1. + 3.4 * k, BLUE, 1.5 * k);
    steam(s, w.aimed([1.8, 4.4, 0.]), t - at - 0.2, 8, 6)
}
/// The missile's motor lights before it is let go.
fn motor(s: &mut Storm, w: &Sight, k: f32) {
    if k <= 0. {
        return;
    }
    let tail = w.spot([-1.4, 1.95, 0.], 0.);
    s.jet(add(tail, [0., 0.6, 0.]), [0., -1., 0.], [1.6 * k, 1.1], AMBER, 3, 0.);
    s.glow(tail, 3.5 * k, AMBER, 1.1 * k);
    for i in 0..9 {
        let u = (s.time * 1.2 + i as f32 / 9.) % 1.;
        let (d, c) = (i as f32 * 2.4).sin_cos();
        let r = 0.8 + u * 3.2;
        s.puff(add(tail, [c * r, u * 0.5 - 0.2, d * r]), 0.8 + u * 1.5, i, 0.15 + u * 0.8, STEAM)
    }
}
/// First the wings feed the breech, then the bore lights, then everything runs to the lens.
fn dragon(s: &mut Storm, w: &Sight, at: f32) {
    let t = w.a.shown;
    let k = w.rise(0.5, at);
    if k <= 0. {
        steam(s, w.aimed([4., 6.6, 0.]), t - at - 1.4, 12, 8);
        return steam(s, w.aimed([5.4, 6.3, 0.]), t - at - 1.6, 32, 8);
    }
    let feed = if t >= 1.7 { 1. } else { w.rise(0.7, 1.7) };
    for side in [-1., 1.] {
        for i in 0..3 {
            let f = i as f32;
            let tip = w.spot([-0.2, 7. + f * 0.8, side * (3.2 + f * 0.75)], 0.);
            let on = feed * (0.5 + 0.5 * dice((s.time * 9.) as i32 + i, 35));
            s.arc(tip, w.spot([0.6, 5.7, side * 0.9], 0.), i * 7 + side as i32, 0.75, Glow(VOLT, on), 1.)
        }
    }
    let lit = if t >= 2.5 { 1. } else { w.rise(1.6, 2.5) };
    if lit > 0. {
        for i in 0..5 {
            let u = (s.time * 1.9 + i as f32 / 5.) % 1.;
            let p = w.aimed([2.6 + u * 3.6, 5.44, 0.]);
            s.glow(p, 2.9, VOLT, 0.55 * lit * (u * std::f32::consts::PI).sin());
            s.crawl(p, 1.15, i * 3, 4, lit * 0.8, VOLT)
        }
    }
    let p = w.mouth(0);
    draw_in(s, p, 5. + 4. * k, k, 80, BLUE);
    draw_in(s, p, 4. + 3. * k, k * 0.8, 180, AMBER);
    let swell = k * k;
    s.glow(p, 1.5 + 7. * swell, BLUE, 1.5 * swell);
    s.glow(p, 0.6 + 2.4 * swell, [1.4, 1.7, 2.], 1.4 * swell);
    s.crawl(p, 0.6 + 0.9 * swell, 71, (14. * k).round() as i32, k, PALE)
}
