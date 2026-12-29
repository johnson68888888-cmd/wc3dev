//! What is alive on a machine while it only stands or walks: current that creeps over plates and into the ground, stones
//! that will not stay down round the heaviest, crystal that grows where the drake waits, steam, embers and wind.
use super::super::drake::ROSE;
use super::*;
const ICY: Hue = [0.5, 0.95, 1.9];

/// Where the body was `age` seconds ago, seen from where it is: what has come off it stays behind in the air.
fn behind(b: &Wearer, age: f32) -> P3 {
    let k = age / DT;
    [b.st.row[13] * k, 0., b.st.row[14] * k]
}
/// Current from one plate to another. It swells and dies within its turn of `long` seconds; not every turn has one.
#[allow(clippy::too_many_arguments)]
fn creep(s: &mut Storm, b: &Wearer, k: i32, long: f32, often: f32, power: f32, ends: impl Fn(i32) -> (P3, P3)) {
    let c = s.time / long + dice(k + b.st.id as i32, 801);
    let (turn, u) = (c.floor() as i32 * 7 + k, c.fract());
    if dice(turn, 802) > often {
        return;
    }
    let (from, to) = ends(turn);
    let on = (std::f32::consts::PI * u).sin();
    let ink = if turn % 3 == 0 { PALE } else { VOLT };
    s.arc(from, to, turn, power, on * 0.85, ink, (u * 5.).min(1.))
}
/// Motes that leave `from` and drift down or up `rise` metres a second.
#[allow(clippy::too_many_arguments)]
fn motes(s: &mut Storm, b: &Wearer, from: &[P3], n: i32, life: f32, rise: f32, size: f32, inks: [Hue; 2]) {
    if from.is_empty() {
        return;
    }
    for k in 0..n {
        let c = s.time / life + dice(k + b.st.id as i32, 811);
        let (own, u) = (c.floor() as i32 * 13 + k, c.fract());
        let p = from[(dice(own, 812) * from.len() as f32) as usize % from.len()];
        let sway = (s.time * 1.3 + k as f32 * 2.1).sin() * 0.35;
        let (dx, dz) = ((dice(own, 813) - 0.5) * 1.6, (dice(own, 814) - 0.5) * 1.6);
        let q = add(add(p, behind(b, u * life)), [dx * (0.3 + u) + sway * u, rise * u * life, dz * (0.3 + u)]);
        let y = q[1].max(s.floor(q[0], q[2]) + 0.05);
        let beat = 0.75 + 0.25 * (s.time * 7. + k as f32).sin();
        let power = 2.2 * (std::f32::consts::PI * u).sin() * beat;
        s.glow([q[0], y, q[2]], size * (0.6 + 0.8 * dice(own, 815)), inks[(own & 1) as usize], power)
    }
}
/// Current that finds the ground beside its feet and lingers in the cracks there.
fn earthed(s: &mut Storm, b: &Wearer, r: f32, many: i32, power: f32) {
    let feet: Vec<P3> = FEET.iter().filter(|f| b.has(f)).map(|f| b.on(f)).collect();
    if feet.is_empty() {
        return;
    }
    for k in 0..many {
        let c = s.time / 1.5 + dice(k + b.st.id as i32, 821);
        let (own, u) = (c.floor() as i32 * 11 + k, c.fract());
        let foot = feet[(own.unsigned_abs() as usize) % feet.len()];
        let (d, e) = (dice(own, 822) * TAU).sin_cos();
        let far = r * (0.45 + 0.55 * dice(own, 823));
        let (x, z) = (foot[0] + e * far, foot[2] + d * far);
        let g = [x, s.floor(x, z) + 0.08, z];
        if u < 0.34 {
            let from = add(foot, [0., 0.5 * power, 0.]);
            s.arc(from, g, own, 0.22 * power, (u * 9.27).sin(), VOLT, (u * 9.).min(1.));
            s.scorch(x, z, 0.7 * power, 0.75, 0., 0.25, 0.)
        }
    }
}
/// Loose ground that hangs about him: heavier pieces low, chips higher, all slowly turning.
fn afloat(s: &mut Storm, b: &Wearer) {
    let calm = if b.st.act.is_some() { 0.55 } else { 1. };
    for k in 0..13 {
        let f = k as f32;
        // Every piece rises out of the ground, hangs and sinks back in its own time.
        let c = s.time / (7. + 4. * dice(k, 831)) + dice(k, 832);
        let (own, u) = (c.floor() as i32 * 17 + k, c.fract());
        let up = super::super::super::glide(u * 5.) * super::super::super::glide((1. - u) * 5.);
        let turn = dice(own, 833) * TAU + 0.5 * u;
        let r = 2.7 + 2.9 * dice(own, 834);
        let off = behind(b, 0.5);
        let (x, z) = (b.p[0] + off[0] + turn.cos() * r, b.p[2] + off[2] + turn.sin() * r);
        let big = (0.2 + 0.62 * dice(own, 835).powi(3)) * calm;
        let y = s.floor(x, z) - 0.6 * big + up * (0.6 + 2.6 * dice(own, 836) * (1.1 - big)) + 0.1 * (s.time + f).sin();
        s.from(x - off[0], z - off[2], own);
        if big > 0.42 {
            let tilt = unit([0.4 * (turn * 3.).sin(), 1., 0.4 * (s.time * 0.4 + f).cos()]);
            let side = unit(cross(cross(tilt, [turn.cos(), 0., turn.sin()]), tilt));
            s.pose(Relic::Block, [x, y, z], tilt, side, big * 1.5, 0.)
        } else {
            s.rubble(Relic::Rock, [x, y, z], [big; 3], s.time * 0.5 + f, s.time * 0.3 + f, f, 0.)
        }
        if big > 0.3 && k % 2 == 0 {
            let g = [x, s.floor(x, z) + 0.05, z];
            let flick = (s.time * 1.7 + f * 1.9).sin().max(0.).powi(6);
            s.arc([x, y, z], g, own, 0.18, flick, VOLT, 1.)
        }
    }
}
/// Crystal that pushes out of the ground round the drake while he waits, and crumbles to light.
fn garden(s: &mut Storm, b: &Wearer) {
    for k in 0..9 {
        let c = s.time / (5. + 3. * dice(k, 841)) + dice(k, 842);
        let (own, u) = (c.floor() as i32 * 19 + k, c.fract());
        let turn = dice(own, 843) * TAU;
        let r = 1.7 + 1.9 * dice(own, 844);
        // It is left where it grew.
        let off = behind(b, u * 3.);
        let (x, z) = (b.p[0] + off[0] + turn.cos() * r, b.p[2] + off[2] + turn.sin() * r);
        let grow = out3(u * 9.) * (1. - way(u, 0.82, 1.));
        let long = (0.45 + 0.75 * dice(own, 845)) * grow;
        let dir = [turn.cos() * 0.5, 1., turn.sin() * 0.5];
        let heat = 0.5 + 0.3 * (s.time * 1.4 + k as f32).sin();
        let g = s.floor(x, z);
        s.from(x, z, own);
        s.put(Relic::Crystal, [x, g + long * 0.3, z], dir, own as f32, long, long, heat);
        if u > 0.8 {
            let v = (u - 0.8) * 5.;
            for i in 0..3 {
                let q =
                    [x + 0.3 * dice(own, i) - 0.15, g + 0.3 + v * (0.6 + dice(own, i + 4)), z + 0.3 * dice(own, i + 8)];
                s.glow(q, 0.3, VIOLET, 2. * (1. - v))
            }
        }
    }
}
/// Breath: a slow plume out of the jaws every few seconds.
fn breathe(s: &mut Storm, b: &Wearer, from: P3, every: f32, size: f32, tint: Hue) {
    let c = (s.time / every + dice(b.st.id as i32, 851)).fract() * every;
    let (dx, dz) = b.way();
    for k in 0..5 {
        let a = c - 0.13 * k as f32;
        let u = a / 1.7;
        if !(0. ..1.).contains(&u) {
            continue;
        }
        let far = size * (0.3 + 2.2 * out3(a * 1.6));
        let p = add(from, [dx * far, -0.25 * far + 0.5 * size * u * u, dz * far]);
        s.puff(p, size * (0.5 + 1.5 * u), k, 0.2 + 0.75 * u, tint)
    }
}
pub fn draw(s: &mut Storm, b: &Wearer) {
    if matches!(b.st.act, Some(Feat::Sleep | Feat::Wake | Feat::Ascend | Feat::Born)) {
        return;
    }
    let rest = b.st.act.is_none();
    match b.m.role {
        Role::Emperor | Role::Ascended => {
            // Off a body high in the air nothing reaches the ground.
            let high = b.p[1] - s.floor(b.p[0], b.p[2]) > 2.;
            let second = b.m.role == Role::Ascended;
            let tips: Vec<P3> = TIPS.iter().filter(|t| b.has(t)).map(|t| b.on(t)).collect();
            let heart = b.on("heart");
            for (k, tip) in tips.iter().enumerate() {
                // Along the bones of his wings, from the shoulder outwards.
                let root = add(heart, [0., 1.6, 0.]);
                creep(s, b, k as i32, 1.1, 0.75, 0.3, |turn| {
                    let u = 0.25 + 0.4 * dice(turn, 861);
                    let bow = |v: f32| add(part(root, *tip, v), [0., 1.1 * (std::f32::consts::PI * v).sin(), 0.]);
                    (bow(u), bow(u + 0.3))
                })
            }
            let from: Vec<P3> = tips.iter().flat_map(|t| [*t, part(*t, heart, 0.35)]).collect();
            motes(s, b, &from, if second { 34 } else { 22 }, 3.6, -0.85, 0.4, [BLUE, ICY]);
            if high {
                return;
            }
            earthed(s, b, if second { 3.4 } else { 2.6 }, if second { 6 } else { 4 }, 1.3);
            if second {
                afloat(s, b)
            } else if rest && b.has("maw") {
                breathe(s, b, b.on("maw"), 4.2, 0.9, [0.24, 0.32, 0.42])
            }
        }
        Role::Titan if rest => {
            motes(s, b, &[b.on("stack0"), b.on("stack1"), b.on("heart")], 14, 2.2, 1.1, 0.28, [MOLTEN, CINDER]);
            for name in FEET.iter().filter(|f| b.has(f)) {
                let p = b.on(name);
                s.scorch(p[0], p[2], 0.95, 0., 0.42, 0.06, 0.35)
            }
        }
        Role::Drake => {
            motes(s, b, &[b.on("heart"), b.on("maw")], 16, 2.6, 0.5, 0.34, [VIOLET, ROSE]);
            garden(s, b);
            if rest {
                breathe(s, b, b.on("maw"), 3.4, 0.55, [0.3, 0.12, 0.55])
            }
        }
        Role::Arbiter => motes(s, b, &[b.on("hub")], 12, 2.4, -0.7, 0.24, [GOLD, STARLIGHT]),
        Role::Guard | Role::Wolf | Role::Scorpion | Role::Healer => {
            for (k, name) in ["core0", "core1"].iter().enumerate().filter(|c| b.has(c.1)) {
                let p = b.on(name);
                let r = if b.m.role == Role::Healer { 0.36 } else { 0.24 };
                // It swells and dies away again, each core in its own time.
                let on = (s.time * 1.1 + k as f32 * 2.3 + b.st.id as f32).sin().max(0.);
                s.crawl(p, r, k as i32 * 9 + 3, 4, 0.9 * on, VOLT);
                s.glow(p, 0.8, BLUE, 0.3 + 0.35 * on)
            }
            if b.m.role == Role::Healer {
                motes(s, b, &[b.on("core0")], 8, 2., -0.5, 0.2, [[0.2, 1.1, 1.3], STARLIGHT])
            } else if b.m.role == Role::Wolf {
                earthed(s, b, 0.9, 2, 0.5)
            }
        }
        // It hangs on its jets: the air under it presses dust outwards.
        Role::Falcon if rest && !b.st.walks => {
            for i in 0..6 {
                let u = (s.time * 0.55 + i as f32 / 6.).fract();
                let turn = i as f32 * 2.4 + (s.time * 0.55 + i as f32 / 6.).floor() * 1.3;
                let (d, c) = turn.sin_cos();
                let far = 0.6 + 2.2 * u;
                let (x, z) = (b.p[0] + c * far, b.p[2] + d * far);
                s.dust([x, s.floor(x, z) + 0.25 + 0.3 * u, z], 0.7 + 1.1 * u, i, 0.35 + 0.6 * u)
            }
        }
        _ => {}
    }
}
