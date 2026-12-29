//! Blood pours down the stairs as the widow takes shape.
use super::*;

/// Metres out at which her stairs begin and end, and how high the door lies.
const STAIRS: [f32; 3] = [15., 28.5, 8.1];
impl Mark {
    /// A place `ahead` and `right` of the palace's middle, on the ground or on the stairs.
    fn stair(&self, s: &Storm, ahead: f32, right: f32) -> P3 {
        let (x, z) = self.from(ahead, right, 0.);
        let up = STAIRS[2] * sat((STAIRS[1] - ahead) / (STAIRS[1] - STAIRS[0]));
        [x, s.floor(x, z) + up, z]
    }
}
/// A flood of blood down the stairs, bats off every spire that become her in the air, roses of crystal along her way.
pub(super) fn court(s: &mut Storm, o: &Mark, a: f32, chest: Option<P3>) {
    const FORMS: f32 = 2.05;
    const FOOT: f32 = 1.15;
    const OPENS: f32 = 4.95;
    let (fx, fz) = o.from(34., 0., 0.);
    s.thud(o.p[0], o.p[2], a, 0.02, 0.04);
    s.thud(fx, fz, a, OPENS, 0.06);
    if a < 7. {
        flood(s, o, a, FOOT)
    }
    if let Some(body) = chest {
        swarm(s, o, a, body, OPENS);
        s.chips(body, a - FORMS, 22, 11., 1.8, 41);
        s.spray(body, a - FORMS, Fragments { n: 30, speed: 13., size: 0.8 }, 57, None)
    }
    garden(s, o, a);
    let b = a - OPENS;
    if b <= 0. {
        return;
    }
    let y = s.floor(fx, fz);
    s.crown([fx, fz], b, 3.4, 8., 71, 8.);
    s.spray([fx, y + 13., fz], b, Fragments { n: 34, speed: 15., size: 0.8 }, 73, None);
    for i in 0..70 {
        let j = 900 + i * 3;
        let u = (b - 0.12 * dice(j, 1)) / (0.9 + 0.5 * dice(j, 2));
        if u > 0. && u < 1. {
            let (dx, dz) = turned(dice(j, 3) * TAU, 18. + 16. * dice(j, 4));
            let to = [fx + dx, y + 12. + 20. * dice(j, 5), fz + dz];
            s.flit([[fx, y + 14., fz], to], u, 4., 2.1, j, (1. - u) * 3.)
        }
    }
}
fn flood(s: &mut Storm, o: &Mark, a: f32, foot: f32) {
    crests(s, o, a);
    // What it throws up as it leaps from step to step.
    for i in 0..340 {
        let j = i * 7;
        let own = a - 0.9 * dice(j, 1).powf(1.6);
        let v = 13. + 8. * dice(j, 2);
        let ahead = 12.5 + v * own;
        if own <= 0. || own > 2.1 || ahead > 42. {
            continue;
        }
        let [x, y, z] = o.stair(s, ahead, (dice(j, 3) - 0.5) * (7. + 0.4 * v * own));
        let beat = own * (6. + 4. * dice(j, 4)) + i as f32;
        let high = (1.6 + 2.6 * dice(j, 5)) * (-own * 0.7).exp();
        let size = (0.18 + 0.55 * dice(j, 6).powi(3)) * sat(own * 6.) * sat((2.1 - own) * 2.);
        let (dx, dz) = turned(o.yaw, v);
        let way = [dx, 7. * beat.cos() * beat.sin().signum() - 4., dz];
        s.gore([x, y + 0.2 + beat.sin().abs() * high, z], way, size, 0.85)
    }
    for i in 0..6 {
        let ahead = 29. + 2. * i as f32;
        let (x, z) = o.from(ahead, (dice(i, 5) - 0.5) * 4., 0.);
        s.spill(x, z, 3.4, 40 + i, (a - (ahead - 13.) / 17.) / 6.)
    }
    for i in 0..if a < 3.4 { 8 } else { 0 } {
        let p = o.stair(s, 12. + 19.6 * spent(a * 1.6) * dice(i, 7), (dice(i, 8) - 0.5) * 9.);
        s.clod(add(p, [0., 1.4 + a, 0.]), 2.2 + a * 1.4, i, 0.12 + a * 0.26, HAZE)
    }
    let (x, z) = o.from(30., 0., 0.);
    s.crown([x, z], a - foot, 5., 6.5, 13, 6.);
    for i in 0..5 {
        let p = [x, s.floor(x, z) + 0.6, z];
        s.spray(p, a - foot - 0.07 * i as f32, Fragments { n: 12, speed: 12., size: 0.9 }, 29 + i * 17, None)
    }
}
fn crests(s: &mut Storm, o: &Mark, a: f32) {
    // One crest behind the other, torn along its lip, down over the steps and out on the ground.
    for i in 0..14 {
        let f = i as f32;
        let own = a - 0.13 * f;
        let ahead = 13. + 17. * own;
        if own <= 0. || ahead > 40. {
            continue;
        }
        let p = o.stair(s, ahead, (dice(i, 1) - 0.5) * 2.);
        let w = Curtain {
            x: p[0],
            z: p[2],
            yaw: o.yaw,
            rx: 3.2 + 0.16 * (ahead - 13.),
            rz: 1.7,
            high: (4.2 - 0.18 * f) * (0.75 + 0.5 * dice(i, 2)) * sat((40. - ahead) / 9.),
            out: 1.9,
            age: 0.1 + 0.02 * f,
            rise: 0.09,
            hang: 0.5,
            fall: 0.5,
            seed: f * 19.,
        };
        let up = p[1] - s.floor(p[0], p[2]);
        s.torn_above(Wet::Vein, w, 0., up)
    }
}
/// Off the spires, once round, and together where she will be. A few go on circling her until she has landed.
fn swarm(s: &mut Storm, o: &Mark, a: f32, body: P3, lands: f32) {
    for i in 0..220 {
        let j = i * 5 + 3;
        let f = i as f32;
        let stays = i % 10 == 0;
        let spread = 2.4 * dice(j, 2);
        let home = add(body, [spread * (f * 2.4).sin(), 17. * (dice(j, 3) - 0.45), spread * (f * 2.4).cos()]);
        let (r, high, wind) = (15. + 9. * dice(j, 4), 21. + 21. * dice(j, 5), dice(j, 6) * TAU);
        let at = |s: &Storm, k: f32| {
            let w = wind + k * (3.6 + 0.9 * dice(j, 7));
            let (x, z) = o.from(w.sin() * r + 3., w.cos() * r, 0.);
            let u = glide((k - 1.05 - 0.35 * dice(j, 8)) / 0.8);
            let to = if stays {
                let w = k * 3.4 + f;
                let r = 4.5 + 1.8 * f.sin();
                add(body, [w.sin() * r, 6. * (k * 1.3 + f * 0.7).sin(), w.cos() * r])
            } else {
                home
            };
            let y = s.floor(x, z) + high * (0.55 + 0.45 * spent(k * 3.)) + 2. * (k * 5. + f).sin();
            part([x, y, z], to, u)
        };
        let own = a - 0.18 * dice(j, 1);
        let ends = if stays { lands } else { 1.85 + 0.35 * dice(j, 8) };
        let size = (1.9 + 1.1 * dice(j, 9)) * sat(own * 5.) * sat((ends - own) * 7.);
        if own > 0. && size > 0.1 {
            s.bat_along(at, own, size, j)
        }
    }
}
/// Roses on both sides of her way: each opens as she comes by, and they break when her umbrella has opened.
fn garden(s: &mut Storm, o: &Mark, a: f32) {
    const WITHERS: f32 = 5.75;
    for i in 0..8 {
        let side = if i % 2 > 0 { 1. } else { -1. };
        let row = (i >> 1) as f32;
        let (x, z) = o.from(27.5 + 3.6 * row, side * (6.2 + 1.3 * (row % 2.) + 0.5 * row), 0.);
        let own = a - 2.5 - 0.4 * row;
        if own <= 0. {
            continue;
        }
        let y = s.floor(x, z);
        let big = 0.8 + 0.4 * dice(i, 31);
        let b = a - WITHERS - 0.05 * row;
        if b > 0. {
            let w = Storms { n: 5, r: 0.8, high: 2., long: 2.4 * big, speed: 9. };
            s.petals([x, y + 0.6, z], b, w, i * 101);
            continue;
        }
        let (size, open) = (big * spent(own * 5.), glide((own - 0.12) / 0.7));
        for (k, n) in [6, 5].into_iter().enumerate() {
            let inner = k as f32;
            for m in 0..n {
                let turn = m as f32 / n as f32 * TAU + inner * 0.6 + i as f32;
                let (dx, dz) = turned(turn, (0.55 - 0.25 * inner) * size);
                let w = Petal {
                    yaw: turn + PI,
                    open: -0.15 + open * (1.15 - 0.5 * inner),
                    long: (3.1 - 0.7 * inner) * size,
                    wide: (2.7 - 0.6 * inner) * size,
                    heat: 0.5 + 0.4 * (1. - open),
                    ..Petal::default()
                };
                s.petal([x + dx, y - 0.1, z + dz], w)
            }
        }
        s.spray([x, y + 0.4, z], own, Fragments { n: 7, speed: 7., size: 0.45 }, i * 37, None)
    }
}
