//! The power plants at work: each runs its own loop on a clock that the supply speeds up or stops, with the fire, steam
//! and current it lets off.
use super::*;

const VAPOUR: Hue = [0.46, 0.48, 0.5];
const LEAF: Hue = [0.3, 1.5, 0.75];
const O: P3 = [0.; 3];
/// Seconds of the station's round over its three spots, and those spots, one for each arm.
const REPAIR: f32 = 7.5;
const SPOTS: [[P3; 2]; 3] =
    [[[1.5, 3., 0.5], [1.2, 3.1, -0.8]], [[0.3, 3.4, 0.6], [2.3, 2.7, -0.6]], [[-0.8, 3., 0.6], [0.2, 3.3, -0.7]]];
/// The bright end of each coil of the overloader, in its own axes.
const COIL: [P3; 6] =
    [[1.6, 0.9, 0.], [0.8, 1.1, 1.3], [-0.8, 1.1, 1.4], [-1.7, 1.1, 0.], [-0.7, 1.1, -1.4], [0.8, 1., -1.8]];
const COILS: [&str; 6] = ["coil0", "coil1", "coil2", "coil3", "coil4", "coil5"];

/// How brightly the current that walks round the six coils stands in coil `k`.
fn lit(t: f32, k: usize, over: f32) -> f32 {
    let u = (t * 1.6 - k as f32 + 9.).rem_euclid(6.);
    over.max(1. - (u - 1.).abs().min(1.))
}
fn spare(m: &Rigged) -> f32 {
    sat((m.st.power - 1.05) / 0.7)
}
/// A crane arm of two joints: turn of its foot, lean, and bend of the elbow, so that its tool comes to `to`.
fn reach(m: &mut Rigged, names: [&str; 2], tool: P3, bend: &mut P3, to: P3) {
    let own = 1. / m.size;
    let (foot, elbow) = (mul(m.w.parts[m.index(names[0])].at, own), mul(m.w.parts[m.index(names[1])].at, own));
    let miss = |b: &P3| {
        let fore = add(turned(tool, [b[2], 0., 0.]), elbow);
        let p = add(turned(turned(fore, [b[1], 0., 0.]), [0., b[0], 0.]), foot);
        let d = less(p, to);
        dot(d, d) + 0.02 * (b[0] * b[0] + b[1] * b[1] + b[2] * b[2])
    };
    let mut step = 0.12;
    for _ in 0..26 {
        if step <= 0.002 {
            break;
        }
        let mut better = false;
        for k in 0..3 {
            for by in [step, -step] {
                let now = miss(bend);
                bend[k] += by;
                if miss(bend) < now { better = true } else { bend[k] -= by }
            }
        }
        if !better {
            step *= 0.5
        }
    }
    // The client turns about y last but one, the arm leans about x first.
    m.pose(names[0], [bend[1], bend[0], 0.], O);
    m.pose(names[1], [bend[2], 0., 0.], O)
}
pub fn pose(m: &mut Rigged, t: f32, own: &mut Past) {
    let run = m.run();
    match m.w.id {
        P01 => {
            let a = t * 2.6;
            m.pose("wheel", [a, 0., 0.], O);
            m.pose("piston", O, [0., a.sin() * 0.3, 0.])
        }
        P02 => {
            m.pose("ring", [t * 0.9, 0., 0.], O);
            m.pose("core", [0., t * 2., t * 0.7], [0., (t * 1.7).sin() * 0.1, 0.]);
            m.charge = (1. - (t * 0.7).rem_euclid(1.) * 4.).max(0.) * run
        }
        P03 => {
            let u = t.rem_euclid(REPAIR) / REPAIR * 3.;
            let k = (u as usize).min(2);
            let ([a, b], [c, d]) = (SPOTS[k], SPOTS[(k + 1) % 3]);
            // It works at one spot, then lifts off and swings to the next.
            let go = eased((u - k as f32 - 0.72) / 0.28);
            let up = (std::f32::consts::PI * go).sin() * 1.1;
            let jig = if go > 0. { 0. } else { (t * 11.).sin() * 0.1 };
            let sag = 1.4 * (0.3 - m.st.power).max(0.);
            let (p, q) = (part(a, c, go), part(b, d, go));
            let to = [p[0] + jig, p[1] + up - sag, p[2]];
            reach(m, ["armR", "foreR"], [1., -2.1, -2.7], &mut own.arms[0], to);
            let to = [q[0], q[1] + up * 0.8 - sag, q[2] + jig];
            reach(m, ["armL", "foreL"], [2.1, -1.9, 1.35], &mut own.arms[1], to)
        }
        P04 => {
            // Past full supply the whole crown opens and stays lit.
            let over = spare(m);
            for (k, name) in COILS.iter().enumerate() {
                let (d, c) = (k as f32 * TAU / 6.).sin_cos();
                let out = 0.12 * lit(t, k, over) * run + over * 0.55;
                m.pose(name, [d * over * 0.3, 0., -c * over * 0.3], [c * out, 0.25 * over, d * out])
            }
            m.pose("lever", [over * 0.7 - 0.25, 0., 0.], O);
            m.pose("crystal", [0., t * (0.8 + over * 5.), 0.], [0., over * 0.9 + (t * 1.4).sin() * 0.06, 0.]);
            m.charge = over
        }
        P05 => {
            let grip = 0.14 * run + (t * 1.5).sin() * 0.05 * run;
            m.pose("clawR", [grip, 0., 0.], O);
            m.pose("clawL", [-grip, 0., 0.], O)
        }
        _ => m.pose("orb", [0., t * 0.7, 0.], [0., (t * 1.3).sin() * 0.12 * run, 0.]),
    }
}
/// A column of vapour, `n` puffs drifting up at `speed` and swelling to `size`.
#[allow(clippy::too_many_arguments)]
fn plume(s: &mut Storm, p: P3, n: i32, speed: f32, size: f32, seed: i32, k: f32) {
    if k <= 0.05 {
        return;
    }
    for i in 0..(n as f32 * k.min(1.)).ceil() as i32 {
        let u = (s.time * speed * 0.16 + i as f32 / n as f32) % 1.;
        let sway = (s.time * 0.4 + u * 3. + seed as f32).sin() * u * 0.8;
        let q = add(p, [sway + u * 1.1, u * (3. + speed * 1.6), sway * 0.4]);
        s.puff(q, size * (0.35 + u), seed + i * 3, 0.08 + u * 0.9, VAPOUR)
    }
}
/// A white point, a fan of sparks that fall, a breath of smoke.
fn weld(s: &mut Storm, p: P3, seed: i32, k: f32) {
    if k <= 0. {
        return;
    }
    let beat = 0.6 + 0.4 * dice((s.time * 24.) as i32, seed);
    s.glow(p, 1.5 * beat, [0.7, 1.2, 2.], 1.6 * k);
    s.glow(p, 0.4, [2., 2., 2.], 2. * k);
    for i in 0..26 {
        let life = 0.45 + 0.45 * dice(i + seed, 41);
        let clock = s.time + dice(i + seed, 42) * 3.;
        let a = clock % life;
        let (d, c) = (dice(i + seed + (clock / life) as i32 * 7, 43) * TAU).sin_cos();
        let v = 1. + 2.6 * dice(i + seed, 44);
        let q = add(p, [c * v * a, (1.6 + dice(i, 45)) * a - 6. * a * a, d * v * a]);
        s.spark(q, 0.08, 3.4 * k * (1. - a / life), 0.9, 1.4)
    }
    plume(s, p, 4, 3., 0.7, seed, 0.7 * k)
}
pub fn draw(s: &mut Storm, m: &Rigged, t: f32) {
    let k = m.st.power;
    if k <= 0.02 {
        return;
    }
    let run = m.run();
    match m.w.id {
        P01 => steam_plant(s, m, t, k),
        P02 => {
            let c = m.tip("core", O);
            s.glow(c, 2.6 + 3.4 * m.charge, BLUE, run * (0.5 + m.charge));
            for i in 0..5 {
                let (d, e) = (i as f32 * 1.257 + t * 0.9).sin_cos();
                let rim = m.spot([0., 6.75 + d * 2.1, 0.12 + e * 2.1]);
                if dice((s.time * 7.) as i32 + i * 5, 55) < 0.6 * run {
                    s.arc(rim, c, i * 9, 0.6, 0.9 * run, VOLT, 1.)
                }
            }
            for side in [-1., 1.] {
                let post = m.spot([0., 7.6, side * 4.3]);
                s.crawl(post, 0.6, side as i32, 3, run * 0.7, VOLT);
                if m.charge > 0.4 {
                    s.arc(post, m.spot([0., 6.75, side * 2.3]), side as i32 * 5, 1., m.charge, PALE, 1.)
                }
            }
        }
        P03 => {
            let on = (t.rem_euclid(REPAIR) / REPAIR * 3.) % 1. < 0.72;
            if m.st.idle || k <= 0.3 || !on {
                return;
            }
            weld(s, m.tip("foreL", [2.2, -2., 1.4]), 9, run);
            let p = m.tip("foreR", [1.05, -2.3, -2.9]);
            s.crawl(p, 0.45, 3, 5, run, VOLT);
            s.glow(p, 1.4, LEAF, 0.8 * run)
        }
        P04 => overloader(s, m, t, run),
        P05 => {
            let (a, b) = (m.tip("clawR", [0., 1.75, -0.05]), m.tip("clawL", [0., 1.75, 0.05]));
            s.arc(a, b, 3, 0.7, run, VOLT, 1.);
            s.crawl(m.spot([0., 6.2, 0.]), 0.75, 5, 5, run, VOLT);
            s.glow(m.spot([0., 6., 0.]), 2.4, BLUE, 0.5 * run)
        }
        _ => {
            let p = m.tip("orb", [0., 0.5, 0.]);
            s.glow(p, 4.4, BLUE, 0.45 * run);
            s.crawl(p, 2.1, 5, 4, 0.6 * run, VOLT);
            if m.st.shut() {
                s.beam(p, [p[0], m.foot[1] + 9.4, p[2]], 1.1, BLUE, 4., 0.55)
            }
        }
    }
}
fn steam_plant(s: &mut Storm, m: &Rigged, t: f32, k: f32) {
    let top = m.spot([-3.65, 7.35, 0.6]);
    if k > 0.05 {
        for i in 0..14 {
            let u = (s.time * 0.3 * k.min(1.5) + i as f32 / 14.) % 1.;
            let q = add(top, [u * u * 3.4, u * 6.5, (i as f32 * 2. + u * 3.).sin() * u]);
            s.smoke(q, 1. + u * 3.4, i * 7, 0.3 + u * 0.68)
        }
    }
    plume(s, m.spot([-3.65, 6.65, -1.3]), 14, 3.4 + k, 4.2, 33, k);
    for (i, x) in [-1.35, 0.85, 3.15].into_iter().enumerate() {
        // The valves blow off in turn.
        let u = (t * 0.55 + i as f32 / 3.).rem_euclid(1.);
        if u > 0.3 || k < 0.1 {
            continue;
        }
        let p = m.spot([x, 5.6, 0.]);
        s.jet(p, [0., 1., 0.], 2.2 * k, 0.7, VAPOUR, i as i32, u / 0.3);
        for j in 0..3 {
            let q = add(p, [0., 1. + u * 6. + j as f32 * 0.4, 0.]);
            s.puff(q, 0.7 + u * 3., i as i32 * 7 + j, 0.2 + u * 2., VAPOUR)
        }
    }
    for x in [-1.2, 1.55] {
        for side in [-1., 1.] {
            let p = m.spot([x, 0.55, side * 2.3]);
            s.glow(p, 1.9, CINDER, m.run() * (0.5 + 0.15 * (s.time * 9. + x).sin()));
            s.flame(add(p, [0., -0.35, 0.]), 0.8 * m.run(), 0.7, x + side, 0.6, None)
        }
    }
}
fn overloader(s: &mut Storm, m: &Rigged, t: f32, run: f32) {
    let over = m.charge;
    let c = m.tip("crystal", [0., 0.5, 0.]);
    s.glow(c, 1.8 + 3.4 * over, if over > 0.3 { [0.8, 1.2, 2.] } else { BLUE }, run * (0.4 + 0.7 * over));
    for (k, name) in COILS.iter().enumerate() {
        let now = lit(t, k, over);
        let p = m.tip(name, COIL[k]);
        s.glow(p, 1.6, BLUE, now * run * 0.9);
        if now > 0.55 {
            s.arc(p, c, k as i32 * 7, 0.5 + over * 0.5, now * run, if over > 0.5 { PALE } else { VOLT }, 1.)
        }
    }
    if over < 0.3 {
        return;
    }
    s.crawl(c, 2.7, 60, 12, over, PALE);
    let beat = (t * 0.55).rem_euclid(1.);
    s.ring(m.spot(O), 3. + beat * 8., BLUE, 2, beat);
    s.beam(c, add(c, [0., 15., 0.]), 1.3 * over, BLUE, 5., 0.25 + 0.4 * beat)
}
