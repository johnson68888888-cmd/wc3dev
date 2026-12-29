//! The runaway god: steel that cracks the ground cleanly and bone that tears it up, spikes with red sinews between
//! them, three passes, a storm of his own plates. Transcribed from engine-show, spikes-show, plates-show, engine-view.
use super::super::super::doom::{Stunt, pass_at, plates, spikes, spots};
use super::*;

const COLD: [f32; 3] = [0.22, 0.6, 1.];
/// The same cold, dimmer: many jets lie over each other.
const FLAME: [f32; 3] = [0.06, 0.2, 0.42];
const HOT: [f32; 3] = [1., 0.3, 0.05];
const STEAM: [f32; 3] = [0.36, 0.37, 0.4];

/// What a shower of sparks is made of: how many, how fast, how big, how hot, which way and how far up.
pub struct Shower {
    pub n: i32,
    pub speed: f32,
    pub size: f32,
    pub hot: f32,
    pub yaw: Option<f32>,
    pub up: f32,
}
const fn shower(n: i32, speed: f32) -> Shower {
    Shower { n, speed, size: 0.3, hot: 0.75, yaw: None, up: 0.8 }
}
impl Storm {
    pub fn sparkle(&mut self, [x, y, z]: P3, b: f32, w: Shower, seed: i32) {
        if b <= 0. || b > 1.5 {
            return;
        }
        for i in 0..w.n {
            let j = seed + i * 11;
            let life = 0.45 + 1.05 * dice(j, 1);
            if b > life {
                continue;
            }
            let turn = w.yaw.map_or(dice(j, 2) * TAU, |yaw| yaw + (dice(j, 2) - 0.5) * 1.3);
            let (vx, vz) = turned(turn, w.speed * (0.25 + 0.75 * dice(j, 3).powf(1.5)));
            let lift = w.speed * w.up * (dice(j, 4) - 0.12);
            let p = [x + vx * b, y + lift * b - 11. * b * b, z + vz * b];
            if p[1] < self.floor(p[0], p[2]) {
                continue;
            }
            let left = 1. - b / life;
            let tail = less(p, mul([vx, lift - 22. * b, vz], 0.035));
            let tint = [1., 0.28 + 0.5 * w.hot * left, 0.05 + 0.4 * w.hot * left];
            self.streak(tail, p, w.size * (0.4 + 0.6 * dice(j, 5)) * left, tint)
        }
    }
    /// White steam that rolls outwards and rises.
    #[allow(clippy::too_many_arguments)]
    pub fn steam(&mut self, [x, y, z]: P3, b: f32, n: i32, far: f32, size: f32, seed: i32) {
        if b <= 0. || b > 1.9 {
            return;
        }
        for i in 0..n {
            let j = seed + i * 5;
            let turn = (i as f32 + dice(j, 1)) / n as f32 * TAU;
            let (dx, dz) = turned(turn, far * spent(b * 4.5) * (0.45 + 0.6 * dice(j, 2)));
            let up = y + (dice(j, 3) - 0.4) * 3. + b * 2.4;
            let p = [x + dx, up.max(self.floor(x + dx, z + dz) + 0.5), z + dz];
            self.clod(p, size * (0.6 + 0.6 * dice(j, 4)) + b * 2.3, j, 0.3 + b * 0.36, STEAM)
        }
    }
    /// A sinew from a to b, `pull` 0..1 how taut.
    fn cord(&mut self, a: P3, b: P3, wide: f32, pull: f32, seed: i32) {
        let way = less(b, a);
        let long = dot(way, way).sqrt();
        if long >= 0.1 && wide >= 0.02 {
            let own = [pull, seed as f32, 0., 0.];
            self.iron(Iron::Cord, aligned(part(a, b, 0.5), unit(way), seed as f32, long, wide, own))
        }
    }
}
fn from(o: &Mark, far: f32, left: f32) -> (f32, f32) {
    let (s, c) = o.yaw.sin_cos();
    (o.p[0] + s * far + c * left, o.p[2] + c * far - s * left)
}
const QUARTER: f32 = TAU * 0.25;
/// The steel foot: the ground cracks in even plates and hardly any dust.
pub fn stamp(s: &mut Storm, o: &Mark, a: f32) {
    let [x, _, z] = o.p;
    s.dust_wall(x, z, 0.8 * o.size, 1.7 * o.size, a, 9, 0.55 * o.size, o.seed);
    for i in 0..6 {
        let turn = i as f32 / 6. * TAU + o.yaw;
        let (dx, dz) = turned(turn, 1.55 * o.size);
        s.crust_cold(x + dx, z + dz, QUARTER - turn, a, o.size, i, 0.5)
    }
}
/// The other is dragged after it, with a little fire in the furrow.
pub fn drag(s: &mut Storm, o: &Mark, a: f32) {
    let [x, y, z] = o.p;
    if a < 0.1 {
        s.sear(x, z, 1., 0.5, 0.8, 0.7)
    }
    s.dust_wall(x, z, 0.5, 1.4, a, 5, 0.5, o.seed);
    s.sparkle([x, y + 0.3, z], a, Shower { size: 0.2, yaw: Some(o.yaw), ..shower(5, 5.) }, o.seed)
}
/// The fist stops dead; what it drove before it goes on down the strip and lays the grass flat.
pub fn jab(s: &mut Storm, o: &Mark, a: f32) {
    s.sparkle(o.p, a, Shower { yaw: Some(o.yaw), up: 0.35, ..shower(16, 24.) }, o.seed);
    if a > 1.2 {
        return;
    }
    let run = spent(a * 9.);
    for i in 0..46 {
        let j = o.seed + i * 3;
        let u = dice(j, 1);
        let (sn, cs) = (dice(j, 2) * TAU).sin_cos();
        let wide = (0.5 + 2.6 * u) * (0.35 + run);
        let (x, z) = from(o, 0.6 + 9. * u * run, cs * wide);
        let y = (o.p[1] - 2.6 * u + sn * wide * 0.8).max(s.floor(x, z) + 0.4);
        let tint = if i % 3 > 0 { CLOD } else { [0.34, 0.35, 0.38] };
        s.clod([x, y, z], 0.6 + 0.9 * u + a * 2.2, j, 0.24 + a * 0.6, tint)
    }
    if a <= 0.34 {
        // Air torn along the strip: pale threads that outrun the dust.
        for i in 0..16 {
            let j = o.seed + i * 5;
            let b = a - 0.09 * dice(j, 4);
            if b < 0. {
                continue;
            }
            let (sn, cs) = (dice(j, 1) * TAU).sin_cos();
            let wide = 0.7 + 1.9 * dice(j, 2);
            let head = 1. + 42. * b * (0.6 + 0.5 * dice(j, 3));
            let long = (1.5 + 5. * dice(j, 5)) * (1. - b * 3.).max(0.);
            let ((x, z), (bx, bz)) = (from(o, head, cs * wide), from(o, head - long, cs * wide * 0.7));
            let y = o.p[1] + sn * wide * 0.9 - head * 0.14;
            s.streak([bx, y + long * 0.14, bz], [x, y, z], 0.1 + 0.12 * dice(j, 6), [0.13, 0.17, 0.22])
        }
        for i in 0..5 {
            let (x, z) = from(o, 1. + i as f32 * 2.6, 0.);
            s.hurl(x, z, 1.5, a - i as f32 * 0.02, 4, 8., 1., o.seed + i * 40)
        }
    }
    for i in 0..18 {
        let side = if i % 2 > 0 { 1. } else { -1. };
        let (x, z) = from(o, -5.5 + (i >> 1) as f32 * 1.9, side * (1.6 + 1.5 * run));
        let turn = QUARTER - o.yaw - side * QUARTER * 2.;
        s.crust_cold(x, z, turn, a - i as f32 * 0.01, 1.5 + 1.3 * dice(o.seed + i, 6), o.seed + i, 0.16)
    }
}
/// The claw comes up out of the ground and takes the turf with it.
pub fn upheave(s: &mut Storm, o: &Mark, a: f32) {
    let (near, to) = (2., 13.);
    let (x, z) = from(o, (near + to) * 0.5, -1.2);
    s.scar(x, z, (to - near) * 1.15, TAU * 0.5 - o.yaw, o.seed, a / 6.);
    for i in 0..30 {
        let j = o.seed + i * 3;
        let u = (i / 5) as f32 / 6.;
        let b = a - 0.1 * u;
        if b <= 0. {
            continue;
        }
        let (x, z) = from(o, near + (to - near) * u + dice(j, 1) * 1.4, ((i % 5) - 2) as f32 * 1.05 - 1.);
        if i % 5 != 2 {
            let size = 2.2 + 3.6 * u * (0.6 + 0.6 * dice(j, 4));
            s.crust_lit(x, z, -QUARTER - o.yaw + dice(j, 2) - 0.5, b, size, j, 0.24, 0.5)
        }
        if b < 1.3 {
            s.clod([x, s.floor(x, z) + 0.6 + b * 3., z], 1.2 + b * 2.3, j, 0.05 + b * 0.68, CLOD)
        }
    }
    for i in 0..4 {
        let f = i as f32;
        let (x, z) = from(o, near + 2. + f * 2.6, -1.);
        let b = a - 0.03 * f;
        s.hurl(x, z, 0.7, b, 7, 13. + 2.6 * f, 1.8, o.seed + i * 50);
        if b > 0. && b < 0.1 {
            s.sear(x, z, 1.5, 0.95, 0.9, 0.8)
        }
        let w = Curtain { x, z, rx: 0.7, rz: 1.9, yaw: o.yaw, high: 3. + 2.1 * f, out: 0.7, ..Curtain::default() };
        s.blaze(w, b, o.seed + i * 13)
    }
    let (x, z) = from(o, 8.2, 2.5);
    s.sparkle([x, s.floor(x, z) + 5., z], a, Shower { hot: 0.5, ..shower(34, 20.) }, o.seed)
}
/// Both fists: the ground bursts under them, with the fire that lies beneath.
pub fn hammer(s: &mut Storm, o: &Mark, a: f32) {
    let [x, y, z] = o.p;
    let k = o.size;
    if a < 0.1 {
        s.sear(x, z, 3.4 * k, 1., 0.9, 0.9)
    }
    s.hole(o, 1.5 * k, a / 5.);
    s.plates(x, z, 3. * k, a, 11, 3.7 * k, o.seed);
    s.plates(x, z, 5.4 * k, a - 0.06, 15, 2.5 * k, o.seed + 90);
    let ring =
        |r: f32, high: f32, out: f32| Curtain { x, z, rx: r * k, rz: r * k, high: high * k, out, ..Curtain::default() };
    s.blaze(ring(1.9, 7.5, 1.8), a, o.seed);
    s.blaze(ring(4.6, 3., 3.), a - 0.07, o.seed + 5);
    if a <= 0.4 {
        // The melt runs out along cracks from under the fists.
        for i in 0..7 {
            let j = o.seed + i;
            let r = k * (2.5 + 8. * sat(a / 0.3) * (0.6 + 0.5 * dice(j, 2)));
            let (dx, dz) = turned(o.yaw + i as f32 / 7. * TAU + 0.5 * dice(j, 1), r);
            s.sear(x + dx, z + dz, 0.85, 0.9, 0.9, 0.6)
        }
    }
    s.dust_wall(x, z, 2.4 * k, 6.2 * k, a, 26, 1.5, o.seed);
    s.hurl(x, z, 1.4, a, 14, 12. + 3. * k, 1.5 * k, o.seed);
    s.throw_rock(x, z, a, 22, 0.6, 9. * k, o.seed, 0.);
    s.sparkle([x, y + 1., z], a, shower(46, 22. * k), o.seed + 7)
}
/// The claw takes hold of the ground to swing him round: a trench full of sparks.
pub fn dig(s: &mut Storm, o: &Mark, a: f32) {
    // The sign lies at the claw itself, 4.4 m to his left.
    let (sn, cs) = o.yaw.sin_cos();
    let mid = (o.p[0] - sn, o.p[2] - cs);
    for i in 0..16 {
        let u = i as f32 / 15.;
        let b = a - 0.26 * u;
        if b <= 0. {
            continue;
        }
        let turn = o.yaw + TAU * 0.47 * u;
        let (x, z) = (mid.0 + turn.cos() * 4.6, mid.1 - turn.sin() * 4.6);
        if b < 0.1 {
            s.sear(x, z, 1.1, 0.9, 0.8, 0.8)
        }
        s.crust_lit(x, z, -turn, b, 1.2 + 1.5 * dice(o.seed + i, 1), o.seed + i, 0.2, 0.9);
        let y = s.floor(x, z);
        if i % 3 == 0 {
            s.sparkle([x, y + 0.4, z], b, Shower { up: 0.9, ..shower(6, 13.) }, o.seed + i * 31)
        }
        s.clod([x, y + 0.5 + b * 1.6, z], 1.3 + b * 2.3, i, 0.05 + b * 0.6, CLOD)
    }
}
/// One pass of the ram: turf is thrown up on both sides behind him and stays torn.
pub fn dash(s: &mut Storm, o: &Mark, a: f32) {
    let (long, over) = (o.path[0], o.path[1]);
    let n = ((long * 0.8).ceil() as i32).min(24);
    for i in 0..n {
        let u = (i as f32 + 0.5) / n as f32;
        let b = a - over * u;
        if b <= 0. || b > 2.2 || o.cut.is_some_and(|t| over * u > t) {
            continue;
        }
        let j = o.seed + i * 7;
        for side in [-1, 1] {
            let f = side as f32;
            let (x, z) = from(o, long * u, f * (1.9 + 1.3 * spent(b * 7.) + 0.8 * dice(j, side + 3)));
            if i % 2 > 0 {
                let size = 2. + 1.1 * o.size * dice(j, 5);
                s.crust_lit(x, z, QUARTER - o.yaw - f * QUARTER * 2., b, size, j + side, 0.28, 0.4)
            }
            s.clod([x, s.floor(x, z) + 0.6 + b * 1.7, z], 1.3 + b * 2.4, j + side, 0.06 + b * 0.55, CLOD)
        }
        let (x, z) = from(o, long * u, 0.);
        if b < 0.1 {
            s.sear(x, z, 1.3 + 0.6 * dice(j, 7), 0.65, 0.8, 0.7)
        }
        if i % 3 == 0 {
            s.hurl(x, z, 1.5, b, 4, 7. + 2. * o.size, 1., j)
        }
    }
}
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
    let (dx, dz) = ((x - o.p[0]) / spikes::R, (z - o.p[2]) / spikes::R);
    let lean = LEANS * (1. + 0.4 * dice(o.seed + i, 1)) - 1.25 * drawn;
    let up = [dx * lean.sin(), lean.cos(), dz * lean.sin()];
    let r = spikes::R * (1. - 0.42 * drawn);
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
        let lies = spikes::FLIGHT + f * 0.035;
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
    s.plates(x, z, 1.7, b, 8, 1.7, o.seed + i * 40);
    s.dust_wall(x, z, 1., 3.2, b, 12, 1., o.seed + i * 17);
    s.hurl(x, z, 0.6, b, 6, 10., 1., o.seed + i * 23);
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
        s.crust_lit(x, z, (-dz).atan2(-dx), a, 3. + 1.6 * dice(j, 1), j, 0.1, 0.8);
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
    s.hurl(cx, cz, 1.2, a, 18, 17., 1.9, o.seed);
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
const PLATES: i32 = 34;
/// Plate `i` when it is `out` 0..1 of its way from him, swept `round` radians about him.
fn plate_at(s: &Storm, o: &Mark, i: i32, out: f32, round: f32) -> (P3, f32) {
    let turn = (i as f32 * 0.618 + 0.13 * dice(o.seed + i, 1)).fract() * TAU + round;
    let high = 2.2 + 10. * dice(i, 2);
    let (dx, dz) = turned(turn, 1.6 + (plates::R * (0.62 + 0.42 * dice(i, 3)) - 1.6) * out);
    let (x, z) = (o.p[0] + dx, o.p[2] + dz);
    let hang = 1.5 + 5.5 * dice(i, 4);
    ([x, s.floor(x, z) + high + (hang - high) * out, z], turn)
}
pub fn blowoff(s: &mut Storm, o: &Mark, now: f32) {
    let gap = o.path[0];
    let a = o.cut.unwrap_or(now);
    let [x, y, z] = o.p;
    s.steam([x, y + 6., z], now, 34, plates::R, 1.7, o.seed);
    s.dust_wall(x, z, 3., plates::R - 2., now, 26, 1.2, o.seed);
    s.sparkle([x, y + 7., z], now, Shower { up: 0.6, ..shower(30, 24.) }, o.seed);
    let cut = o.cut.map(|t| now - t);
    if now > gap && cut.is_none() {
        return;
    }
    let back = gap - plates::RECALL;
    let home = if cut.is_some() { 0. } else { sat((a - back) / plates::RECALL).powf(2.2) };
    let out = spent(a.min(back) * 11.) * (1. - home);
    // It tumbles out, steadies, and turns its edge to him before it comes.
    let loose = (-a * 5.).exp();
    let heat = 0.25 + 0.4 * sat(a * 2.6) + 0.2 * home;
    for i in 0..PLATES {
        let (mut p, turn) = plate_at(s, o, i, out, 0.5 * spent(a * 3.) + 0.9 * home);
        let f = i as f32;
        let mut size = 1.5 + 1.3 * dice(i, 6);
        let mut hot = heat;
        if let Some(c) = cut {
            p[1] = (p[1] - 11. * c * c).max(s.floor(p[0], p[2]) + 0.2);
            size *= 1. - sat((c - 1.2) / 0.6);
            hot *= (-c * 1.5).exp()
        } else {
            p[1] += 0.15 * (a * 9. + f).sin()
        }
        if size >= 0.05 {
            let pitch = 1.35 * sat((a - 0.2) * 4.) + loose * 8.;
            let [ax, ay, az] = spun([size; 3], turn + loose * 9. * dice(i, 5), pitch, loose * 7. + f);
            s.iron(Iron::Plate, super::super::ink::place(p, ax, ay, az, [hot, 0., 0., 0.]))
        }
        if home > 0. {
            // Fire behind a plate on its way home.
            let (was, _) = plate_at(s, o, i, (out + 0.32).min(1.), 0.35);
            s.streak(was, p, 0.7, mul(HOT, 0.55))
        }
    }
}
/// The wing is on again: sparks where it was welded.
pub fn rearmed(s: &mut Storm, o: &Mark, a: f32) {
    s.sparkle(o.p, a, Shower { size: 0.45, ..shower(44, 25.) }, o.seed);
    s.steam(o.p, a, 14, 4., 1.2, o.seed);
    if a < 0.2 {
        s.glow(o.p, 3.4, HOT, 0.6 * (1. - a / 0.2))
    }
}
/// He roars: the ground cracks away from him in three beats.
pub fn uproar(s: &mut Storm, o: &Mark, a: f32) {
    let [x, y, z] = o.p;
    for k in 0..3 {
        let f = k as f32;
        let b = a - f * 0.2;
        s.dust_wall(x, z, 3. + f * 1.6, 7., b, 26, 1.5, o.seed + k * 90);
        s.plates(x, z, 4. + f * 2.4, b, 12 + k * 4, 2. - f * 0.35, o.seed + k * 60);
        s.sparkle([x, y + 9., z], b, shower(18, 22.), o.seed + k * 40)
    }
}
/// They strike him from all sides at once.
pub fn homing(s: &mut Storm, o: &Mark, a: f32) {
    let [x, y, z] = o.p;
    for i in 0..9 {
        let turn = i as f32 / 9. * TAU;
        let (dx, dz) = turned(turn, 1.8);
        let p = [x + dx, y + 2.5 + 9. * dice(o.seed + i, 1), z + dz];
        let w = Shower { yaw: Some(turn), up: 0.7, ..shower(7, 18.) };
        s.sparkle(p, a - 0.012 * i as f32, w, o.seed + i * 90)
    }
    s.dust_wall(x, z, 3., 5., a, 18, 1.1, o.seed);
    s.steam([x, y + 5., z], a, 14, 4., 1.1, o.seed)
}
/// Blue flames at the root of the steel wing, molten drops off the bone, a thin trail behind each eye.
pub fn breathe(s: &mut Storm, b: &Body) {
    if b.of.act == Stunt::Death {
        return;
    }
    let ground = s.floor(b.p[0], b.p[2]);
    let up = |p: P3| [p[0], p[1] + ground, p[2]];
    let (sn, cs) = b.yaw.sin_cos();
    if let (Some(root), Some(chest)) = (b.on("WRh").map(up), b.on("Chest").map(up)) {
        let power = if b.of.act == Stunt::Ram && pass_at(b.t).is_some() { 1.7 } else { 0.2 };
        let d = unit([-sn, -0.15, -cs]);
        for i in 0..if power > 0.5 { 7 } else { 2 } {
            let f = i as f32;
            let v = 0.5 * dice(i, (s.time * 24.) as i32) + 0.75;
            let p = add(root, [(chest[0] - root[0]) * 0.15 * f, -0.25 * f, (chest[2] - root[2]) * 0.15 * f]);
            s.jet(p, d, (4.4 * power + 0.6) * v, 0.7 + power * 1.3, FLAME, i * 13, 0.3)
        }
    }
    for (i, name) in ["HandL", "WLb", "ForeL", "WLc"].into_iter().enumerate() {
        let Some([x, y, z]) = b.on(name).map(up) else { continue };
        let every = 1.7 / (1. + 0.67 * b.of.count as f32);
        let clock = s.time + i as f32 * 0.43;
        let u = clock.rem_euclid(every) / 0.8;
        let j = (clock / every) as i32 % 997 * 7 + i as i32;
        let y = y - 9. * u * u;
        if u < 1. && y > s.floor(x, z) {
            let p = [x + dice(j, 1) - 0.5, y, z + dice(j, 2) - 0.5];
            s.gob(p, [0., -14. * u, 0.], 0.2 + 0.16 * dice(j, 3), 0.8)
        }
    }
    // The eyes in the frame of the head, metres of the model; the trail is there only while the head moves.
    for (side, tint) in [(0.18, COLD), (-0.35, HOT)] {
        let eye = |t: f32| {
            let p = b.at("Head", t).map(up)?;
            Some(add(p, [sn * 0.85 + cs * side, 0.35, cs * 0.85 - sn * side]))
        };
        let path: Vec<P3> = (0..5).filter_map(|i| eye(b.t - i as f32 * 0.035)).collect();
        for (k, w) in path.windows(2).enumerate() {
            let d = less(w[0], w[1]);
            let far = dot(d, d);
            if far > 0.01 && far < 9. {
                s.streak(w[1], w[0], 0.2 * (1. - k as f32 / 5.), tint)
            }
        }
    }
}
