//! The stakes and the cords that close the noose.
use super::*;
use crate::deeds::show::forms::{Life, Stamp};

/// Metres a spike is long, how deep it stands, and how it leans outwards.
const LONG: f32 = 10.5;
const DEEP: f32 = 2.4;
const LEANS: f32 = 0.2;
/// Seconds after the throw at which the sinews start out, and how long they take to the next spike.
const SPROUT: f32 = 0.24;
const GROW: f32 = 0.16;
struct Stake {
    middle: P3,
    way: P3,
    head: P3,
}
/// Spike `i` as it stands; `drawn` 0..1: how far it has been pulled in, `sunk` metres it is gone.
fn stake(s: &Storm, o: &Mark, (x, z): (f32, f32), i: i32, drawn: f32, sunk: f32) -> Stake {
    let (dx, dz) = ((x - o.p[0]) / stakes::R, (z - o.p[2]) / stakes::R);
    let lean = LEANS * (1. + 0.4 * dice(o.seed + i, 1)) - 1.25 * drawn;
    let up = [dx * lean.sin(), lean.cos(), dz * lean.sin()];
    let r = stakes::R * (1. - 0.42 * drawn);
    let foot = [o.p[0] + dx * r, s.floor(x, z) - sunk, o.p[2] + dz * r];
    let off = LONG * 0.5 - DEEP;
    Stake { middle: add(foot, mul(up, off)), way: mul(up, -1.), head: add(foot, mul(up, off + 3.6)) }
}
pub fn nailed(s: &mut Storm, o: &Mark, now: f32) {
    let throw = [o.path[0], o.path[1] + s.floor(o.path[0], o.path[2]), o.path[2]];
    let gap = o.path[3];
    let cut = o.cut.map(|t| now - t);
    let a = o.cut.unwrap_or(now);
    let over = cut.unwrap_or((now - gap).max(0.));
    let sunk = 13. * sat((over - if cut.is_some() { 0.3 } else { 1.9 }) / 1.1).powi(2);
    if sunk >= 13. {
        return;
    }
    // The jerk: tight in a twentieth of a second.
    let drawn = if cut.is_some() { 0. } else { sat((now - gap + 0.05) / 0.09).powi(2) };
    let places = spots(o.p[0], o.p[2], o.yaw);
    let stakes: [Stake; 3] = std::array::from_fn(|i| stake(s, o, places[i], i as i32, drawn, sunk));
    for (i, q) in stakes.iter().enumerate() {
        let f = i as f32;
        let lies = stakes::FLIGHT + f * 0.035;
        let u = sat(a / lies);
        if u < 1. {
            let at = part(throw, q.middle, u);
            let fly = less(q.middle, [throw[0], throw[1] + 2., throw[2]]);
            s.nail(at, fly, LONG, a * 9. + f, 0.3);
            s.streak(throw, at, 0.9, [0.35, 0.6, 1.]);
            continue;
        }
        let b = now - lies;
        let shiver = 0.05 * (-b * 9.).exp() * (b * 85.).sin();
        let heat = 0.3 * (-a * 5.).exp() + 0.22 * drawn * (-over * 3.).exp();
        s.nail(q.middle, add(q.way, [shiver, 0., 0.]), LONG, f * 2., heat);
        lands(s, o, places[i], b, i as i32)
    }
    if cut.is_none() && now < gap + 0.03 {
        bind(s, o, &stakes, a, gap)
    }
}
impl Storm {
    /// A spike with its middle at `p`, its point along `way`. It is modelled point down.
    fn nail(&mut self, p: P3, way: P3, long: f32, spin: f32, heat: f32) {
        self.iron(Iron::Spike, aligned(p, unit(mul(way, -1.)), spin, long, long * 1.15, [heat, 0., 0., 0.]))
    }
}
fn lands(s: &mut Storm, o: &Mark, (x, z): (f32, f32), b: f32, i: i32) {
    if b <= 0. {
        return;
    }
    let y = s.floor(x, z);
    s.hole(&o.at([x, y, z]).seeded(i), 1.1, b / 5.);
    s.plates([x, z], 1.7, b, 8, 1.7, o.seed + i * 40);
    s.dust_wall([x, z], [1., 3.2], b, 12, 1., o.seed + i * 17);
    s.hurl([x, z], 0.6, b, Fragments { n: 6, speed: 10., size: 1. }, o.seed + i * 23);
    s.sparkle([x, y + 0.6, z], b, shower(9, 13.), o.seed + i * 29)
}
/// Three cords a side, thrown from spike to spike; taut and trembling before the jerk.
fn bind(s: &mut Storm, o: &Mark, stakes: &[Stake; 3], a: f32, gap: f32) {
    let grown = sat((a - SPROUT) / GROW);
    if grown <= 0. {
        return;
    }
    let pull = sat((a - SPROUT - GROW) / (gap - SPROUT - GROW).max(0.05));
    for (i, q) in stakes.iter().enumerate() {
        let next = &stakes[(i + 1) % 3];
        for (k, h) in [0.98, 0.55, 0.2].into_iter().enumerate() {
            let (p, to) = (part(q.middle, q.head, h * 1.5 - 0.6), part(next.middle, next.head, h * 1.5 - 0.6));
            let shiver = 0.13 * pull * (a * 71. + (i * 2 + k) as f32).sin();
            let far = part(p, to, grown);
            // Slack at first: it hangs in the middle.
            let low = add(part(p, far, 0.5), [shiver, -(1. - pull) * 1.3 * grown, shiver]);
            let wide = 0.62 - 0.12 * k as f32 - 0.16 * pull;
            let seed = o.seed + (i * 3 + k) as i32;
            s.cord(p, low, wide, pull, seed);
            s.cord(low, far, wide, pull, seed + 9)
        }
    }
}
/// The triangle shut: its edges stand up and fall inwards, and what was in it goes up.
pub fn noose(s: &mut Storm, o: &Mark, a: f32) {
    let [cx, cy, cz] = o.p;
    let places = spots(cx, cz, o.yaw);
    for i in 0..24 {
        let (p, q) = (places[i / 8], places[(i / 8 + 1) % 3]);
        let u = ((i % 8) as f32 + 0.5) / 8.;
        let j = o.seed + i as i32 * 3;
        let (dx, dz) = (p.0 + (q.0 - p.0) * u - cx, p.1 + (q.1 - p.1) * u - cz);
        let k = 0.72 - 0.2 * sat(a * 6.);
        let (x, z) = (cx + dx * k, cz + dz * k);
        s.shard(Stamp([x, z], 3. + 1.6 * dice(j, 1), (-dz).atan2(-dx)), Life(a, 0.1), 0.8, j);
        if a < 1.4 {
            let tint = if i % 5 > 0 { CLOD } else { OFFAL };
            s.clod([x, s.floor(x, z) + 1. + a * 2.6, z], 1.8 + a * 2.6, j, 0.05 + a * 0.62, tint)
        }
    }
    if a < 0.1 {
        s.sear(cx, cz, 3.6, 1., 0.9, 0.9)
    }
    let w = Curtain { x: cx, z: cz, rx: 1.7, rz: 1.7, high: 7.5, out: 1.2, ..Curtain::default() };
    s.blaze(w, a - 0.03, o.seed);
    s.hurl([cx, cz], 1.2, a, Fragments { n: 18, speed: 17., size: 1.9 }, o.seed);
    s.sparkle([cx, cy + 1.5, cz], a, Shower { up: 1.1, ..shower(30, 18.) }, o.seed);
    if a > 0.5 {
        return;
    }
    // The sinews snap and whip away.
    for i in 0..9 {
        let (dx, dz) = turned(i as f32 / 9. * TAU + o.seed as f32, 2. + 14. * a);
        let at = [cx + dx, cy + 4. + 9. * a - 26. * a * a, cz + dz];
        let c = a * 19. + i as f32;
        let end = add(at, [c.cos() * 1.8, c.sin() * 1.8, (c + 1.).cos() * 1.8]);
        s.cord(at, end, 0.42 * (1. - a * 1.8), 0.4, i)
    }
}
