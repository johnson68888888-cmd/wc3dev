//! The towers' current at work: the piercing round's wake, the lance's cut, and the furrow of the dragon's cannon.
use super::*;
use crate::deeds::show::forms::Glow;

fn long(a: P3, b: P3) -> f32 {
    (b[0] - a[0]).hypot(b[2] - a[2])
}
/// A hard line of light, air folded behind it, dust ripped off the ground.
pub fn rail(s: &mut Storm, n: &Mark, a: f32) {
    let (from, to) = n.ends();
    let (dx, dz) = n.way();
    let long = long(from, to);
    let tip = part(from, to, a * 95. / long);
    s.beam(from, tip, 0.9, BLUE, n.seed as f32, 0.2 + a * 1.9);
    for (k, u) in midpoints(16) {
        let u = u * long;
        let b = a - u / 95.;
        if b <= 0. || b > 0.9 {
            continue;
        }
        let (x, z) = (from[0] + dx * u, from[2] + dz * u);
        let p = [x, s.floor(x, z) + 0.4 + b * 0.8, z];
        s.puff(p, 0.8 + b * 2.2, n.seed + k, 0.15 + b, if k % 3 > 0 { DUST } else { GREY })
    }
    s.glow(n.p, 7., BLUE, fade(a, 0.2) * 1.5)
}
/// Light the whole way at once, a cut left glowing in the ground, the air still sparking along it.
pub fn lance(s: &mut Storm, n: &Mark, a: f32) {
    let (from, to) = n.ends();
    let long = long(from, to);
    let (dx, dz) = n.way();
    s.shaft(from, to).layer(2.3 * (1. - a * 0.9), BLUE, n.seed as f32, a / 0.62).layer(
        0.8,
        [1.6, 1.8, 2.],
        n.seed as f32 + 3.,
        a / 0.1,
    );
    s.glow(from, 8., BLUE, 2. * fade(a, 0.22));
    for (k, u) in midpoints(22) {
        let (x, z) = (from[0] + dx * u * long, from[2] + dz * u * long);
        let g = s.floor(x, z);
        if a < 0.05 {
            s.scorch([x, z], 0.85, [0.9, 1., 0.85], 1.)
        }
        if k % 2 == 1 && a < 0.7 {
            let y = from[1] + (to[1] - from[1]) * u;
            let off = 0.5 + 0.9 * dice(n.seed + k, 14);
            let foot = [x + dz * off, g + 0.1, z - dx * off];
            s.arc([x, y, z], foot, n.seed + k, 0.5, Glow(VOLT, fade(a, 0.7) * 0.9), 1.)
        }
        s.dust([x, g + 0.4 + a, z], 1. + a * 2.4, n.seed + k, 0.1 + a * 1.1)
    }
}
/// The dragon's cannon, burning for over a second: the front ploughs out, plates of ground stand up along it.
pub fn doom(s: &mut Storm, n: &Mark, a: f32, lasts: f32) {
    let (from, to) = n.ends();
    let (dx, dz) = n.way();
    let front = (a / 0.3).min(1.);
    let tip = part(from, to, front);
    if a < lasts + 0.3 {
        let u = if a < lasts { 0.05 } else { (a - lasts) / 0.3 };
        let beat = 1. + 0.12 * (a * 60.).sin();
        let seed = n.seed as f32;
        s.shaft(from, tip).layer(5.4 * beat, BLUE, seed, u).layer(2.6, [1.1, 1.5, 2.], seed + 3., u).layer(
            3.6 * beat,
            AMBER,
            seed + 8.,
            (u + 0.35).min(0.99),
        );
        let flash = fade(a, 0.16);
        s.glow(from, (6. + 7. * flash) * beat, BLUE, (0.7 + 0.8 * flash) * (1. - u));
        s.glow(tip, 6. * beat, BLUE, 0.9 * (1. - u));
        let shake = 0.035 * (1. - u);
        if shake > s.jolt[2] {
            s.jolt = [n.p[0], n.p[2], shake]
        }
    }
    let foot = [from[0] + dx * 2., s.floor(from[0], from[2]), from[2] + dz * 2.];
    s.ring(foot, 3. + a * 22., BLUE, n.seed, a / 0.4);
    let long = long(from, to);
    for (k, u) in midpoints(30) {
        let b = a - u * 0.3;
        if b <= 0. || b > 3. {
            continue;
        }
        let (x, z) = (from[0] + dx * u * long, from[2] + dz * u * long);
        let p = [x, s.floor(x, z), z];
        blows::banks(s, n, b, k, p, dx, dz);
        if b < lasts {
            s.scorch([x, z], 1.7, [1., 1., 1.], 0.5);
            if k % 2 == 1 {
                let h = 2.2 + 2.6 * dice(n.seed + k + (b * 16.) as i32, 15);
                let d = [(dice(k, 16) - 0.5) * 0.7, 0.9, (dice(k, 17) - 0.5) * 0.7];
                s.jet(p, d, [h, 1.6], if k % 4 > 1 { BLUE } else { CINDER }, n.seed + k, 0.)
            }
        }
        if k % 5 == 2 {
            pillar(s, p, b - lasts * 0.55 - 0.03 * k as f32, n.seed + k)
        }
        if k % 2 == 1 {
            s.smoke(add(p, [0., 0.8 + b * 1.6, 0.]), 1.8 + b * 1.5, n.seed + k, 0.12 + b * 0.5)
        }
    }
}
/// The burnt ground lets go once the beam has passed: one torn column of fire, then only what is left of it.
fn pillar(s: &mut Storm, p: P3, t: f32, seed: i32) {
    let u = t / 1.25;
    if !(0. ..1.).contains(&u) {
        return;
    }
    let rise = (1. - (1. - (u / 0.22).min(1.)).powi(3)) * (1. - ((u - 0.45) / 0.55).max(0.).powi(2));
    for j in 0..4 {
        let turn = j as f32 * 1.57 + dice(seed, 21) * 6.;
        let off = if j == 0 { 0. } else { 0.55 };
        let q = [p[0] + turn.sin() * off, p[1] - 0.15, p[2] + turn.cos() * off];
        let tall = [8.4, 5.6, 4.4, 3.2][j as usize] * (0.8 + 0.4 * dice(seed + j, 22)) * rise;
        s.flame(q, [tall, [2.3, 1.9, 1.7, 1.5][j as usize]], (seed + j * 13) as f32, 1. - 0.45 * u, None)
    }
    s.glow(add(p, [0., 1.4 * rise, 0.]), 4.2, CINDER, 0.55 * rise * (1. - u));
    s.smoke(add(p, [0., 2.5 + 5.5 * u, 0.]), 2.4 + 2.2 * u, seed + 5, 0.15 + 0.85 * u)
}
/// A pylon's spark into whoever came too near.
pub fn shock(s: &mut Storm, n: &Mark, a: f32) {
    let to = n.at(3);
    s.arc(n.at(0), to, n.seed, 0.7, Glow(VOLT, fade(a, 0.3)), 1.);
    s.crawl(to, 0.7, n.seed, 7, fade(a, 0.35), PALE);
    s.glow(to, 2.2, BLUE, 1.2 * fade(a, 0.15))
}
