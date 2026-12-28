//! How the horde camp looks at work, placed anew every frame from the seconds of its moves.
mod aura;
mod blows;
mod body;
mod brood;
mod crowd;
mod elites;
mod kit;
mod prelate;
mod troops;
use super::storm::{Figure, P3, TAU, add, unit};
use crate::{
    deeds::horde::{After, Kin, Left, Legion, Look, Stage, Stance},
    model::{DT, P},
};
use aura::Mood;
use body::{Body, Tips, facing, tone};
use kit::*;
pub use kit::{Kit, Lamp};
use std::{collections::BTreeMap, sync::OnceLock};

/// For every fighter the tips of its limbs through the swing and through the cast.
type Paths = BTreeMap<String, [Tips; 2]>;
fn paths() -> &'static Paths {
    static ALL: OnceLock<Paths> = OnceLock::new();
    ALL.get_or_init(|| {
        let text = include_str!("../../../../data/bake/horde-paths.json");
        let raw: BTreeMap<String, [BTreeMap<String, Vec<f32>>; 2]> = serde_json::from_str(text).unwrap_or_default();
        let points = |v: Vec<f32>| v.as_chunks::<3>().0.iter().map(|p| p.map(|n| n * 0.001)).collect();
        let tips = |m: BTreeMap<String, Vec<f32>>| m.into_iter().map(|(k, v)| (k, points(v))).collect();
        raw.into_iter().map(|(id, clips)| (id, clips.map(tips))).collect()
    })
}
/// Draws `back` steps before the step the stage was set in.
pub fn draw(k: &mut Kit, stage: &Stage, step: u32, l: &Legion, back: f32) {
    let lag = back * DT;
    k.time = step as f32 * DT - lag;
    k.solo = stage.stances.len() + stage.scars.len() < 5;
    let rigs = std::mem::take(&mut k.rigs);
    for st in &stage.stances {
        let Some(kin) = l.kin(st.k) else { continue };
        let fig = Figure::new(&st.row, rigs.get(&(st.k.index() as u16)), back);
        one(k, l, kin, st, fig, back)
    }
    k.rigs = rigs;
    for a in &stage.after {
        let age = (step - a.from) as f32 * DT - lag;
        let left = a.at as f32 * DT - k.time;
        match a.kind {
            Left::Wisp => wisp(k, a.p, left),
            Left::Pool if a.last && age >= 0. => pool(k, a, age, 1. - ease(-left / 0.45)),
            Left::Fire if a.last && age >= 0. => prelate::embers(k, a, age, 1. - ease(-left / 0.45)),
            Left::Pool | Left::Fire => {}
        }
    }
    for s in &stage.scars {
        crowd::draw(k, s, ((step - s.at) as f32 * DT - lag).max(0.))
    }
    for c in &stage.cries {
        let at = [c.p.0, k.floor(c.p.0, c.p.1), c.p.1];
        let s = (step - c.at) as f32 * DT - lag;
        elites::cry(k, at, s.max(0.), l.passive.cry.r, tone("E06").hue)
    }
}
fn one(k: &mut Kit, l: &Legion, kin: &Kin, st: &Stance, fig: Figure, back: f32) {
    let root = fig.p;
    let mut mood = Mood { t: 0., duration: kin.clips[0], clip: 0, wound: st.wound };
    if st.fell >= 0. {
        let age = (st.fell - back * DT).max(0.);
        (mood.t, mood.duration, mood.clip) = (sat(age / kin.clips[4]), kin.clips[4], 4);
        let p = [root[0], k.floor(root[0], root[2]) + 0.03, root[2]];
        k.debris(p, kin.height * 0.34, age - 0.748 * kin.clips[4], 24, 0.1, false)
    } else if let Some(n) = st.act {
        let act = &kin.moves[n];
        let s = (st.t - back * DT).max(0.);
        let clip = if act.cast { 3 } else { 2 };
        let (forward, side) = facing(st.yaw);
        let Some(tips) = paths().get(&kin.id) else { return };
        // A rush is crossed at an even pace, so its place between two steps follows from the body's own.
        let b = Body {
            kin,
            act,
            tips: &tips[usize::from(act.cast)],
            land: k.heights.clone(),
            tone: tone(&kin.id),
            root,
            forward,
            side,
            h: kin.height,
            s,
            t: act.phase(s),
            duration: kin.clips[clip],
            reach: st.reach,
            leap: st.leap,
            fig,
        };
        (mood.t, mood.duration, mood.clip) = (b.t, b.duration, clip);
        perform(&b, k, l);
        return aura::draw(k, &kin.id, &b.fig, kin.height, st.yaw, &mood);
    } else if st.walks {
        let t = (st.stride.0 - st.stride.1 * back).rem_euclid(1.);
        (mood.t, mood.duration, mood.clip) = (t, kin.clips[1], 1);
        steps(k, kin, st, root, t)
    } else {
        mood.t = (k.time / kin.clips[0] + st.id as f32 * 0.37).fract()
    }
    aura::draw(k, &kin.id, &fig, kin.height, st.yaw, &mood)
}
fn perform(b: &Body, k: &mut Kit, l: &Legion) {
    match b.act.look {
        Look::Blow => blows::draw(b, k),
        Look::Shake => troops::shake(b, k),
        Look::Spew => troops::spew(b, k),
        Look::Dive => troops::dive(b, k),
        Look::Burrow => troops::burrow(b, k),
        Look::Sew => troops::sew(b, k),
        Look::Lure => troops::lure(b, k),
        Look::Rend => troops::rend(b, k),
        Look::Tackle => troops::tackle(b, k),
        Look::Twin => troops::twin(b, k),
        Look::Behead => elites::behead(b, k),
        Look::Drag => elites::drag(b, k),
        Look::Quake => elites::quake(b, k),
        Look::Maul => elites::maul(b, k),
        Look::Pounce => elites::pounce(b, k),
        Look::Howl => elites::howl(b, k),
        Look::Wail => elites::wail(b, k),
        Look::Sever => elites::sever(b, k, &l.blades),
        Look::Dirge => elites::dirge(b, k),
        Look::Sunstrike => prelate::sunstrike(b, k),
        Look::Sunfall => prelate::sunfall(b, k),
        Look::Firewave => prelate::firewave(b, k),
        Look::Pyre => prelate::pyre(b, k),
        Look::Pierce => brood::pierce(b, k),
        Look::Flurry => brood::flurry(b, k),
        Look::Snarl => brood::snarl(b, k),
        Look::Descend => brood::descend(b, k),
    }
}
/// Dust where each foot came down. It stays there while the body goes on.
fn steps(k: &mut Kit, kin: &Kin, st: &Stance, root: P3, t: f32) {
    let gone = (st.p.dist2(st.prev)).sqrt();
    if st.stride.1 <= 0. {
        return;
    }
    let (long, lasts) = (gone / st.stride.1, DT / st.stride.1);
    let (forward, side) = facing(st.yaw);
    let h = kin.height;
    for &(at, x, z) in &kin.feet {
        let since = (t - at).rem_euclid(1.);
        let u = since * lasts / 0.41;
        if u >= 1. {
            continue;
        }
        let ahead = x - since * long - 0.114 * u * h;
        for i in 0..if h > 3.4 { 5 } else { 2 } {
            let off = z + (noise(7. + i as f32) - 0.5) * h * (0.14 + 0.14 * u);
            let p = add(root, [forward[0] * ahead + side[0] * off, 0., forward[2] * ahead + side[2] * off]);
            let q = [p[0], k.floor(p[0], p[2]) + 0.04 + 0.053 * u * h, p[2]];
            k.dust(q, h * (0.058 + 0.132 * u), i as f32 + 16., u, EARTH)
        }
    }
}
/// A shallow slick that spreads, breathes and spits. It is flat on the ground, so men stand in it.
fn pool(k: &mut Kit, a: &After, age: f32, left: f32) {
    let P(x, z) = a.p;
    let open = ease(age / 0.35) * left;
    let r = a.r * open;
    let y = k.floor(x, z);
    k.strike(x, z, a.r * 0.85, 0.4, left);
    let seed = x * 7. + z;
    k.spill([x, y, z], a.r * 0.84, seed, age, left, BILE, 7);
    for i in 0..4 {
        let i = i as f32;
        let u = (age * 0.55 + i / 4.).fract();
        let at = [x + (noise(i + seed) - 0.5) * r, y + 0.4 + u, z + (noise(i + 4. + seed) - 0.5) * r];
        k.puff(at, 1.3 + 1.2 * u, i + seed, 0.25 + 0.75 * u, [0.2, 0.28, 0.05])
    }
    for n in 0..k.many(14, 6) {
        let i = n as f32;
        let v = (noise(i + 3.) + age * (0.8 + 0.5 * noise(i))).fract();
        let turn = i * 2.399;
        let rho = r * (0.2 + 0.7 * noise(i + 5.));
        let q = [x + turn.cos() * rho, y + 0.1 + v * 0.8, z + turn.sin() * rho];
        k.vapour(q, (0.35 + 0.7 * v) * open, i + 4., 0.1 + 0.85 * v, [0.2, 0.3, 0.045]);
        if n % 2 == 1 {
            k.drop([q[0], y + 0.12 + 1.6 * v * (1. - v), q[2]], 0.09 * open, v, [0.285, 0.42, 0.02])
        }
    }
    k.light([x, y + 0.5, z], tone("U02").lamp, 2.2 * left, 4.)
}
/// A ghost fire that finds its victim: it hangs, then falls.
fn wisp(k: &mut Kit, p: P, left: f32) {
    const FALL: f32 = 0.5;
    let own = tone("U06");
    let c = own.hue;
    if left > FALL + 0.45 {
        return;
    }
    let land = [p.0, k.floor(p.0, p.1) + 0.1, p.1];
    if left <= 0. {
        k.halo(land, 1.1, c, 1.8 * (left * 9.).exp());
        return k.spray(land, -left / 0.5, [0., 1., 0.], 1.5, c, 7, Spray::Spark, 26);
    }
    let seed = (p.0 * 7. + p.1 * 3.) % TAU;
    let path = |t: f32| {
        let up = (t / FALL).min(1.);
        let a = seed + t * 7.;
        let high = 3.1 * if t < FALL { up * up } else { 1. };
        add(land, [a.sin() * 0.6 * up, high, a.cos() * 0.6 * up])
    };
    let show = ease((FALL + 0.45 - left) / 0.25);
    k.halo(path(left), 0.42 * show, c, 1.5);
    k.curve(&|f| path(left + 0.3 * f), 0., 1., 8, 0.2 * show, ink(c, 1.5), 0., 0.95);
    k.light(path(left), own.lamp, 3. * show, 4.)
}
