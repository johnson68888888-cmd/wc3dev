//! The wings feed the sword before the verdict falls.
use super::*;
use crate::deeds::show::forms::{Axis, Glow};

fn feathers(s: &mut Storm, b: &Wearer, t: f32, h: P3) {
    // The four wings give up their light, feather by feather.
    let fed = way(t, 0.35, 1.5);
    for (k, name) in TIPS.iter().enumerate() {
        let p = b.on(name);
        s.crawl(p, 1.1, k as i32 * 31, 2, 0.8 * (1. - fed), STARLIGHT);
        for i in 0..9 {
            let j = i + k as i32 * 9;
            let v = (s.time * 0.95 + i as f32 / 9. + k as f32 * 0.13) % 1.;
            // Slow off the wing, fast into the hilt.
            let u = v * v * (1.6 - 0.6 * v);
            let bow = [dice(j, 51) - 0.5, 0.9 + dice(j, 52), dice(j, 53) - 0.5];
            let at = |u: f32| add(part(p, h, u), mul(bow, 2.6 * (std::f32::consts::PI * u.clamp(0., 1.)).sin()));
            let here = fed * (v * 8.).min(1.);
            let size = 1.05 * here * (1. - 0.55 * u);
            let next = at(u + 0.02);
            s.put(Relic::Feather, at(u), Axis(less(next, at(u - 0.02)), v * 9. + j as f32, size, size), 1.2 + 1.6 * u);
            wake(s, |d| at((u - 0.2 * d).max(0.)), 0.07, STARLIGHT, 0.9 * here)
        }
    }
}
pub(super) fn verdict(s: &mut Storm, b: &Wearer, felt: &mut Felt) {
    let t = b.t;
    let w = &b.rules.verdict;
    let h = part(b.on("hand0"), b.on("hand1"), 0.5);
    if t < 1.9 {
        feathers(s, b, t, h)
    }
    let broken = way(t, 2.85, 3.15);
    if t < w.drawn || broken >= 1. {
        return;
    }
    let long = w.blade * way(t, w.drawn, 1.45).powf(0.6);
    let (fx, fz) = b.way();
    let high = h[1] - s.floor(b.p[0], b.p[2]);
    // Radians up from straight ahead: back over his head, then down until the point is in the ground.
    let back = 1.62 + 0.42 * way(t, 1.5, 1.98);
    let low = -((high - 0.4) / w.blade).min(0.9).asin();
    let (sn, cs) = (back + (low - back) * way(t, 1.99, w.falls).powf(1.7)).sin_cos();
    let dir = [fx * cs, sn, fz * cs];
    let tip = |d: f32| add(h, mul(dir, d));
    let heat = 0.55 + 1.3 * (1. - way(t, 1.3, 1.7)) + 1.2 * way(t, 1.9, 2.1) * (1. - way(t, 2.3, 2.7));
    let spin = b.st.yaw + std::f32::consts::FRAC_PI_2;
    s.put(Relic::Sword, tip(long * 0.42), Axis(mul(dir, -1.), spin, long, 0.6 * long * (1. - broken)), heat);
    if t < 1.5 {
        s.crawl(tip(long), 1.8, 7, 3, 1., STARLIGHT);
        s.arc(h, tip(long), 5, 1.6, Glow(STARLIGHT, 0.9), 1.)
    }
    for (i, d) in [0.96, 0.86, 0.76, 0.66, 0.56].into_iter().enumerate() {
        trail(s, b, PALM + 2 + i, tip(long * d), 3.4 * d, if t > 1.99 && t < 2.2 { 1. } else { 0. }, 0.13)
    }
    for i in 0..if broken > 0. { 44 } else { 0 } {
        // It goes out in motes that rise off it.
        let o = [(dice(i, 43) - 0.5) * 3., broken * (1. + 5. * dice(i, 42)), (dice(i, 44) - 0.5) * 3.];
        s.glow(add(tip(long * dice(i, 41)), o), 0.5 + 0.7 * dice(i, 45), STARLIGHT, 1.7 * (1. - broken))
    }
    if t < 2. {
        felt.shake(b.p, 0.025 * way(t, 1.2, 1.95))
    }
}
