//! The kneeling father loses his clock, his body and finally his ruby.
use super::{father, ground::Wave, kit::*};
use crate::deeds::show::{
    dice,
    storm::{Figure, P3, TAU, add, mul},
};

/// Seconds until his knees are down, his clock bursts and his body starts to crumble, and how long that takes.
const DOWN: f32 = 0.75;
const BURST: f32 = 0.95;
const CRUMBLES: f32 = 1.35;
const LASTS: f32 = 1.8;
/// Share of his height that is left when he kneels.
const KNELT: f32 = 0.62;
const ASH: Hue = [0.13, 0.115, 0.11];
const EMBER: Hue = [1., 0.36, 0.08];
use super::father::GOLD;
use crate::model::DT;
const KNEEL: f32 = 1.5;
const HELD: f32 = 0.55;
const FIRST: f32 = 40.;
const LENGTH: f32 = 19.;

#[derive(Default)]
pub(super) struct Vigil {
    id: u32,
    began: f32,
    last: f32,
    released: bool,
}

/// Only the father of the last wave stays at age one while his kneeling pose advances (unsealed/rewind.rs).
/// After six seconds the corpse clock starts again. Let him crumble then, without a second dial or impact.
pub(super) fn vigil(k: &mut Kit, st: &super::Stance, fig: &Figure, h: f32) -> bool {
    let pose = (st.row[12] - FIRST) / LENGTH;
    let held = st.fell == DT && (pose - DT / KNEEL).abs() > 0.001 && pose >= 0.;
    let same = k.vigil.id == st.id && k.time >= k.vigil.last && k.time - k.vigil.last < 1.;
    if !held && !same {
        return false;
    }
    if !same {
        k.vigil = Vigil { id: st.id, began: k.time - pose.min(HELD) * KNEEL, last: k.time, released: false };
    }
    k.vigil.last = k.time;
    if st.fell != DT {
        k.vigil.released = true;
    }
    let root = [fig.p[0], k.floor(fig.p[0], fig.p[2]) + 0.04, fig.p[2]];
    if k.vigil.released {
        crumble(k, root, h, st.fell);
        ruby(k, fig, h, st.fell);
        return true;
    }
    let age = (k.time - k.vigil.began).max(0.);
    let mut row = [0.; 16];
    row[..6].copy_from_slice(&[1., root[0], root[2], age, h, st.id as f32]);
    k.borrowed.push(row);
    knees(k, root, h, age);
    ruby(k, fig, h, age);
    true
}

/// Share of his dying clip that is shown `a` seconds after his last breath, and how much of him has gone to ash.
pub fn kneeling(a: f32, crumbles: bool) -> (f32, f32) {
    // Whoever is only called back later stays on his knees with his head up.
    let share = (a / KNEEL).min(if crumbles { 1. } else { HELD });
    (share, if crumbles { sat((a - CRUMBLES) / LASTS) } else { 0. })
}
/// Where a chip thrown from `p` with `v` is after `t` seconds; it bounces once and lies.
fn thrown(k: &Kit, p: P3, v: P3, t: f32) -> P3 {
    let floor = k.floor(p[0], p[2]) + 0.05;
    let land = (v[1] + (v[1] * v[1] + 2. * 12. * (p[1] - floor).max(0.)).sqrt()) / 12.;
    let flown = t.min(land + 0.35 * (1. - (-(t - land).max(0.) * 4.).exp()));
    let y = if t < land {
        p[1] + v[1] * t - 6. * t * t
    } else {
        let b = t - land;
        floor + (1.6 * b - 6. * b * b).max(0.)
    };
    [p[0] + v[0] * flown, y, p[2] + v[2] * flown]
}
pub fn draw(k: &mut Kit, fig: &Figure, h: f32, yaw: f32, a: f32) {
    let root = [fig.p[0], k.floor(fig.p[0], fig.p[2]) + 0.04, fig.p[2]];
    let (sn, cs) = yaw.sin_cos();
    let clock = add(root, [-sn * 0.2 * h, 0.66 * h, -cs * 0.2 * h]);
    if a < BURST {
        father::halt(k, fig, h, a / BURST);
    } else {
        clock_bursts(k, clock, h * 0.36, yaw, a - BURST);
    }
    knees(k, root, h, a);
    crumble(k, root, h, a);
    ruby(k, fig, h, a)
}
fn knees(k: &mut Kit, root: P3, h: f32, a: f32) {
    let struck = a - DOWN;
    if struck > 0. {
        k.debris(root, h * 0.24, struck, 31, 0.05, true);
        k.skirt(root, [0.3, h * 0.42], struck, DustRing { count: 16, size: 1.3, tint: ASH, seed: 5 });
        k.jolt([root[0], root[2], 0.3 * (-struck * 7.).exp()]);
        let w = Wave { age: struck, pace: 9., hold: 1.6, heat: 0., wet: 0., tip: 0.5 };
        k.heave(root, [0.5, h * 0.27], 14, 0.4, w, 8)
    }
}
/// Arcs, hours and splinters of brass fly from where they were.
fn clock_bursts(k: &mut Kit, p: P3, r: f32, yaw: f32, t: f32) {
    let fade = 1. - ease((t - 1.6) / 1.);
    if fade <= 0. {
        return;
    }
    let (sn, cs) = yaw.sin_cos();
    k.spark(p, r * 1.5, 1.1 * (-t * 14.).exp(), GOLD, 1.);
    k.light(p, GOLD, 26. * (-t * 7.).exp(), r * 5.);
    for i in 0..k.many(64, 24) {
        let id = i + 300;
        let turn = i as f32 / 64. * TAU + 0.2 * dice(id, 1);
        let out = r * if i % 3 == 0 { 0.35 + 0.4 * dice(id, 2) } else { 0.92 };
        let (x, y) = (turn.cos() * out, turn.sin() * out);
        let from = add(p, [cs * x, y, -sn * x]);
        let fast = 1.2 + 3.4 * dice(id, 3);
        let deep = 3.4 * (dice(id, 4) - 0.6);
        let v = [
            cs * turn.cos() * fast + sn * deep,
            1.2 + 2.2 * dice(id, 5) + turn.sin(),
            cs * deep - sn * turn.cos() * fast,
        ];
        let q = thrown(k, from, v, t);
        let still = q[1] <= k.floor(q[0], q[2]) + 0.051;
        let spin = if still { 0. } else { t * (4. + 9. * dice(id, 6)) } + dice(id, 7) * TAU;
        let big = if i % 3 == 0 { 0.05 } else { 0.1 } * (0.6 + 0.8 * dice(id, 8)) * fade;
        k.gem(
            q,
            [big, big * (1. + 2.2 * dice(id, 9)), big * 0.35],
            [spin, spin * 0.7 + 1.5, turn],
            0.35 + 0.5 * (-t * 2.).exp(),
            i % 16 == 5,
        )
    }
}
/// Ash from the crown down: a dense cloud where he goes to pieces, flakes above it that the wind draws out.
fn crumble(k: &mut Kit, root: P3, h: f32, a: f32) {
    let u = (a - CRUMBLES + 0.25) / (LASTS + 0.35);
    if !(0. ..1.6).contains(&u) {
        return;
    }
    let wind = [0.9, 0., 0.45];
    ash(k, root, h, u, wind);
    for i in 0..k.many(120, 40) {
        let id = i + 700;
        let born = dice(id, 1);
        let own = (u - born) * (LASTS + 0.35);
        let life = 0.8 + 1.1 * dice(id, 2);
        if !(0. ..life).contains(&own) {
            continue;
        }
        let w = own / life;
        // It comes off him where he still stands at that moment.
        let from = h * KNELT * (1. - born);
        let turn = dice(id, 4) * TAU + own;
        let wide = h * 0.13 * (0.6 + 0.6 * dice(id, 5)) + own * 0.5;
        let up = from + own * (0.5 + 1.5 * dice(id, 6));
        let drift = mul(wind, own * own * 1.5 + own * 0.3);
        let q = add(add(root, [turn.sin() * wide, up.max(0.1), turn.cos() * wide]), drift);
        let size = (0.035 + 0.07 * dice(id, 7)) * (1. - w * w);
        if i % 5 == 0 {
            k.spark(q, size * 1.6, 1.3 * (1. - w), EMBER, 1.)
        } else {
            k.lump(q, q, size, [turn * 3., own * 5., turn], id, [if i % 4 == 0 { 0.5 * (1. - w) } else { 0. }, 0.])
        }
    }
    // The souls he sang about leave him.
    for i in 0..3 {
        let n = i as f32;
        let t = (a - CRUMBLES - 0.3 - 0.4 * n) / 1.5;
        if (0. ..1.).contains(&t) {
            let turn = n * 2.2 + t * 1.6;
            let q = add(root, [turn.sin() * (0.5 + t), 0.3 * h + t * 0.5 * h, turn.cos() * (0.5 + t)]);
            k.wail(q, 1.5 * (std::f32::consts::PI * t).sin(), 1.1 + 0.6 * t, [turn, 0.1, 0.], 0.25 + 0.65 * t)
        }
    }
}
fn ash(k: &mut Kit, root: P3, h: f32, u: f32, wind: P3) {
    for i in 0..k.many(46, 18) {
        let id = i + 500;
        let born = dice(id, 1);
        let own = (u - born) * (LASTS + 0.35);
        let life = 0.9 + 0.7 * dice(id, 2);
        if born > 1. || !(0. ..life).contains(&own) {
            continue;
        }
        let w = own / life;
        let turn = dice(id, 3) * TAU;
        let r = h * 0.16 * (0.5 + 0.6 * dice(id, 4)) * (1. + 0.7 * w);
        let q = add(
            k.around(root, turn, r, (0.2 + h * KNELT * (1. - born) + 0.6 * own - 1.1 * own * own).max(0.2)),
            mul(wind, own * own * 0.9),
        );
        k.dust(q, 0.9 + 1.1 * dice(id, 6) + 1.3 * w, id as f32, 0.08 + 0.9 * w, ASH)
    }
}
/// The stone on his breast falls last. It beats a few times more.
fn ruby(k: &mut Kit, fig: &Figure, h: f32, a: f32) {
    let Some(on) = fig.on("Ruby") else { return };
    let floor = k.floor(on[0], on[2]) + 0.12;
    let left = 1. - ease((a - 2.75) / 0.62);
    if left <= 0. {
        return;
    }
    let beat = 0.45 + 0.55 * (a * 7.).sin().max(0.).powi(3);
    let q = [on[0], on[1].max(floor), on[2]];
    if on[1] < floor {
        k.gem(q, [0.14, 0.2, 0.14], [0.6, 1.3, 0.2], left, true)
    }
    k.spark(q, 0.4, 0.5 * beat * left, father::BLOOD, 1.);
    k.light(add(q, [0., 0.3, 0.]), father::RED_LAMP, 1.6 * beat * left, h * 0.4);
}

#[test]
fn only_a_pinned_corpse_gets_the_great_clock() {
    let (r, _) = crate::tests::setup();
    let kin = r.legion.kin.iter().find(|k| k.id == "father").unwrap();
    let mut g = crate::deeds::tests::staged(&r, kin.unit, None);
    g.step(&r);
    let mut scene = crate::deeds::Scene::default();
    g.s.scene(&r, &mut scene);
    let mut kit = Kit::default();
    let mut sample = |step, age, pose| {
        let st = &mut scene.camp.stances[0];
        st.fell = age;
        st.row[12] = FIRST + LENGTH * pose;
        kit.begin([0.; 3], 0., 0., 0.);
        super::draw(&mut kit, &scene.camp, step, &r.legion, 0.);
        kit.borrowed.rows.len()
    };
    assert_eq!(sample(1, DT, kneeling(DT, true).0), 0);
    assert_eq!(sample(2, DT * 2., kneeling(DT * 2., true).0), 0);
    assert_eq!(sample(3, DT, kneeling(DT * 2., false).0), 1);
    assert_eq!(sample(4, DT, HELD), 1);
    assert_eq!(sample(5, 0., 0.), 0);
}
