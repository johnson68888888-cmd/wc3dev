//! The field he turns upside down: the ground itself comes out by the roots and hangs in lumps over the pit it left, all
//! of it turning, tighter and faster, until he drives it back in.
use super::super::Curtain;
use super::fallen::round;
use super::*;
use crate::war::Lift;
const DEEP: f32 = 10.;

/// Every lump `a` seconds after it came loose. Returns where they are.
fn isles(s: &mut Storm, n: &Mark, a: f32, lasts: f32, spin: f32) -> Vec<P3> {
    let mut out = vec![];
    // From the middle out: how many, how far (share), how big (m), how high (share).
    for (k, (many, share, big, high)) in
        [(3, 0.24, 3.6, 0.35), (6, 0.66, 3., 0.75), (9, 1.08, 2.5, 1.45)].into_iter().enumerate()
    {
        for i in 0..many {
            let j = n.seed + k as i32 * 29 + i;
            let f = j as f32;
            let turn = (i as f32 + 0.4 * dice(j, 1)) / many as f32 * TAU - spin * (1.25 - 0.2 * k as f32);
            let far = n.size * share * (1. - 0.14 * way(a, 0.6, lasts)) + 0.5 * dice(j, 2);
            let size = big * (0.6 + 0.8 * dice(j, 3));
            let hung = Lift::hang(0, lasts, j as u32).aloft(a, lasts + 0.1);
            let p = [n.p[0] + turn.cos() * far, n.p[1] - size * 0.3 + hung * high, n.p[2] + turn.sin() * far];
            // It rocks as it hangs, the outer ones far over.
            let lean = k as f32 * 1.3 * dice(j, 5);
            let rock = 0.34 * way(a, 0.1, 0.9) * (1. - way(a, lasts, lasts + 0.08));
            let up =
                [rock * ((a * 1.3 + f).sin() + lean * f.sin()), 1., rock * ((a * 1.1 + f * 2.).cos() + lean * f.cos())];
            let bed = turn + spin * (1.25 - 0.2 * k as f32);
            s.from(n.p[0] + bed.cos() * n.size * share, n.p[2] + bed.sin() * n.size * share, j);
            lump(s, p, up, turn + dice(j, 4) * 6., 0., size, 0.4 * way(a, 0.8, lasts));
            out.push(p)
        }
    }
    out
}
/// A block of ground with its paving towards `up`, turned `own` about it.
fn lump(s: &mut Storm, p: P3, up: P3, own: f32, dip: f32, size: f32, heat: f32) {
    let up = unit(up);
    let top = unit(cross(cross(up, [own.cos(), dip, own.sin()]), up));
    s.pose(Relic::Block, p, up, top, size, heat)
}
pub fn weightless(s: &mut Storm, n: &Mark, a: f32, lasts: f32, turns: f32) {
    if a > lasts + 0.1 {
        return;
    }
    let spin = turns * way(a, 0., lasts).powf(1.8);
    let wide = n.size * 1.06 * (0.55 + 0.45 * out3(a * 2.6));
    let light = [1.6 * fade(a, 0.9) + 0.35, 0.4 + 1.1 * way(a, 0.3, lasts), 0.];
    s.lay(Sheet::Pit, n.p[0], n.p[2], wide, DEEP * way(a, 0., 0.45), light);
    let at = isles(s, n, a, lasts, spin);
    let on = way(a, 0.05, 0.5);
    // Earth running off the lumps back into the pit, and grit drawn up in a coil round them.
    for (i, p) in at.iter().enumerate() {
        let i = i as i32;
        for k in 0..2 {
            let v = (a * 1.1 + dice(i, k + 5)) % 1.;
            let o = [2. * (dice(i, k + 7) - 0.5), -1.2 - v * 3.4, 2. * (dice(i, k + 9) - 0.5)];
            s.dust(add(*p, o), 1.1 + 1.3 * v, i * 3 + k, 0.35 + 0.6 * v)
        }
    }
    for i in 0..90 {
        let j = n.seed + i;
        let v = (a * (0.28 + 0.3 * way(a, 0., lasts)) + dice(j, 12)) % 1.;
        let (d, c) = (i as f32 * 2.4 - spin * 2.2 - v * 3.4).sin_cos();
        let far = n.size * (1.12 - 0.5 * v) * (0.8 + 0.3 * dice(j, 13));
        let p = add(n.p, [c * far, 0.4 + v * 12., d * far]);
        let arch = (std::f32::consts::PI * (v * 1.4 + 0.1).min(1.)).sin();
        let big = (0.2 + 0.55 * dice(j, 14).powi(2)) * on * arch;
        if i % 3 > 0 {
            let size = [big, big * 0.8, big];
            s.from(n.p[0] + i as f32 * 0.1, n.p[2], j);
            s.rubble(Relic::Rock, p, size, j as f32 + a * 2., a * dice(j, 8) * 3., a, 0.1)
        } else {
            s.glow(p, 0.5, STARLIGHT, 1.5 * on * (std::f32::consts::PI * v).sin())
        }
    }
    // It comes out with a jerk.
    for i in 0..if a < 1.2 { 24 } else { 0 } {
        let (x, z, _) = round(n, n.seed, i, 24, n.size * (0.95 + 0.4 * out3(a * 2.)));
        s.dust([x, s.floor(x, z) + 0.8 + a * 1.4, z], 2.4 + a * 2.6, n.seed + i, 0.1 + a * 0.75)
    }
    let taut = way(a, 0.7, lasts);
    for i in 0..7usize {
        let flick = 0.4 + 0.6 * dice(i as i32, (s.time * 9.) as i32);
        let (p, q) = (at[i * 5 % at.len()], at[(i * 5 + 3) % at.len()]);
        s.arc(p, q, 60 + i as i32 * 11, 0.8, taut * flick, if i % 2 == 1 { PALE } else { VOLT }, 1.)
    }
    s.glow(add(n.p, [0., 1.5, 0.]), n.size * 0.6, BLUE, 0.22 * taut)
}
/// He drives it back in: the pit shuts, what lay in it has nowhere to go but out round the edge.
pub fn slam(s: &mut Storm, n: &Mark, a: f32) {
    let [x, y, z] = n.p;
    let deep = DEEP * (1. - way(a, 0., 0.14));
    if deep > 0.05 {
        s.lay(Sheet::Pit, x, z, n.size * 1.06, deep, [1.8 * fade(a, 0.14), 1.4, 0.])
    }
    if a < 0.1 {
        s.scorch(x, z, n.size * 1.05, 1., 0., 1., 1.)
    }
    s.glow([x, y + 1.5, z], n.size * 0.9, STARLIGHT, 1.1 * fade(a, 0.12));
    // What is left in the pit: lumps on their sides, sinking.
    for i in 0..14 {
        let j = n.seed + i * 5;
        let (px, pz, turn) = round(n, n.seed, i, 14, n.size * (0.12 + 0.75 * dice(j, 1).sqrt()));
        let tip = 0.25 + 0.75 * dice(j, 2);
        let size = 2.8 + 2.6 * dice(j, 3);
        let hop = 1.5 * dice(j, 4) * (std::f32::consts::PI * way(a, 0., 0.36)).sin();
        let up = hop - size * 0.2 - size * 0.75 * way(a, 1.3, 2.7).powi(2);
        let p = [px, s.floor(px, pz) + up, pz];
        s.from(px, pz, j);
        lump(s, p, [(turn * 3.).cos() * tip, 1., (turn * 3.).sin() * tip], turn, 0.2, size, 1.3 * (-a * 1.6).exp())
    }
    let r = n.size * (0.75 + 0.35 * out3(a * 4.));
    let ring = Curtain { x, z, rise: 0.12, seed: n.seed as f32, ..Curtain::default() };
    s.wall(Melt::Night, Curtain { rx: r, rz: r, high: 8., out: 4.4, age: a, hang: 0.16, fall: 0.5, ..ring }, 0.);
    let inner = Curtain { rx: r * 0.5, rz: r * 0.5, high: 5.5, out: 1.6, age: a - 0.03, ..ring };
    s.wall(Melt::Night, Curtain { hang: 0.12, fall: 0.42, seed: ring.seed + 5., ..inner }, 0.);
    // The ground beyond the rim goes up in two rings, and the dust rolls out over it.
    for k in 0..2 {
        let f = k as f32;
        let many = 20 + k * 4;
        for i in 0..many {
            let j = n.seed + 200 + k * 40 + i;
            let (px, pz, turn) = round(n, j, i, many, n.size * (1.12 + 0.27 * f));
            let size = (3.9 - 1.3 * f) * (0.6 + 0.7 * dice(j, 2));
            let b = a - 0.05 - 0.09 * f;
            s.crust(px, pz, turn + 0.8 * (dice(j, 1) - 0.5), b, size, j, 0.3 + 0.25 * dice(j, 3))
        }
    }
    for i in 0..34 {
        let (px, pz, _) = round(n, n.seed, i, 34, n.size * (0.8 + 1.05 * out3(a * 1.8)));
        s.dust([px, s.floor(px, pz) + 0.8 + 2.4 * a, pz], 3. + 4.4 * a, n.seed + i, 0.03 + a * 0.6)
    }
    s.ring(n.p, n.size * (0.6 + 0.8 * out3(a * 6.)), GREY, n.seed, a / 0.3);
    s.throw_rock(x, z, a, 46, 0.8, 15., n.seed, 0.);
    s.throw_sparks(x, z, a, 30, 15., n.seed)
}
