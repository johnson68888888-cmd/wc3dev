//! How the horde camp looks at work, placed anew every frame from the seconds of its moves.
mod aftermath;
mod aura;
mod blows;
mod body;
mod brood;
mod crowd;
mod elites;
mod father;
mod ground;
mod jailer;
mod king;
mod kit;
mod laments;
mod lords;
pub(crate) mod passing;
mod prelate;
mod regalia;
mod rewinding;
mod troops;
mod vision;
mod weaver;
mod wyrm;
use super::storm::{Figure, P3, TAU, add, unit};
use crate::{
    deeds::horde::{After, Kin, Left, Legion, Look, Prey, Stage, Stance},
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
    k.alone = stage.stances.len() == 1;
    let rigs = std::mem::take(&mut k.rigs);
    for st in &stage.stances {
        let Some(kin) = l.kin(st.k) else { continue };
        let fig = Figure::new(&st.row, rigs.get(&(st.k.index() as u16)), back);
        one(k, l, kin, st, fig, back)
    }
    for a in stage.after.iter().filter(|a| a.kind == Left::Soul) {
        // Each head drinks from the wound, as long as the dragon stands.
        let age = (step - a.from) as f32 * DT - lag;
        let jaws = stage
            .stances
            .iter()
            .find(|st| st.id == a.owner())
            .map_or(vec![], |st| Figure::new(&st.row, rigs.get(&(st.k.index() as u16)), back).set("Maw"));
        let (p, t) = ([a.p.0, k.floor(a.p.0, a.p.1) + 0.054, a.p.1], tone("F06"));
        wyrm::soul(k, p, age, a.r, &jaws, t.hue, t.lamp)
    }
    k.rigs = rigs;
    aftermath::draw(k, stage, step, l, lag)
}
fn one(k: &mut Kit, l: &Legion, kin: &Kin, st: &Stance, fig: Figure, back: f32) {
    let root = fig.p;
    let mut mood =
        Mood { t: 0., age: 0., duration: kin.clips[0], clip: 0, dead: false, wound: st.wound, stage: st.stage };
    if st.fell >= 0. {
        let age = (st.fell - back * DT).max(0.);
        (mood.t, mood.duration, mood.clip) = (sat(age / kin.clips[4]), kin.clips[4], 4);
        (mood.dead, mood.age) = (true, age);
        if kin.id == "father" {
            if !passing::vigil(k, st, &fig, kin.height) {
                aura::draw(k, &kin.id, &fig, kin.height, st.yaw, &mood);
            }
            return;
        }
        let p = [root[0], k.floor(root[0], root[2]) + 0.03, root[2]];
        k.debris(p, kin.height * 0.34, age - 0.748 * kin.clips[4], 24, 0.1, false);
        fallen(k, kin, st, p, age - 0.773 * kin.clips[4])
    } else if let Some(n) = st.act {
        let act = &kin.moves[n];
        let s = (st.t - back * DT).max(0.);
        let clip = 2 + act.clip;
        if s > act.seconds {
            // What it left in the ground outlasts its body's part in the move.
            mood.t = (k.time / kin.clips[0] + st.id as f32 * 0.37).fract()
        }
        let Some(b) = Body::moving(kin, st, fig, k, n, s) else { return };
        if s <= act.seconds {
            (mood.t, mood.duration, mood.clip) = (b.t, b.duration, clip)
        }
        if matches!(act.look, Look::Rewind) {
            rewinding::cast(&b, k, st);
            // The clock between his wings becomes the great clock, never two dials at once.
            if let Some(wind) = act.events.first()
                && s >= wind.time
            {
                return;
            }
        } else {
            perform(&b, k, l, st);
        }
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
fn perform(b: &Body, k: &mut Kit, l: &Legion, st: &Stance) {
    let prey: &[Prey] = &st.prey;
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
        Look::Drag => elites::drag(b, k, st),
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
        Look::Ridges => lords::ridges(b, k),
        Look::Crownfall | Look::Boils => lords::volley(b, k),
        Look::Eclipse => lords::eclipse(b, k),
        Look::Shackle => jailer::shackle(b, k),
        Look::Jail => jailer::jail(b, k, prey),
        Look::Needles | Look::Tethers => weaver::threads(b, k, prey),
        Look::Prison => weaver::prison(b, k, prey),
        Look::Lance => wyrm::breath(b, k, false),
        Look::Hoarfrost => wyrm::breath(b, k, true),
        Look::Abyss => wyrm::abyss(b, k, prey),
        Look::Weep | Look::Ribs | Look::Harvest | Look::Knell => father::cast(b, k),
        Look::Rewind => unreachable!(),
        Look::Heave => king::windup(b, k),
        Look::Bellow => king::bellow(b, k, false),
        Look::Muster => king::bellow(b, k, true),
        Look::Rush => king::rush(b, k),
        Look::Nova => king::gather(b, k),
        Look::Chore => thud(b, k),
    }
}
/// Dust under a helper's blow.
fn thud(b: &Body, k: &mut Kit) {
    for e in &b.act.events {
        let age = b.s - e.time;
        let p = b.floor(b.local(b.h * 0.6, 0., 0.));
        for i in 0..if (0. ..0.8).contains(&age) { 5 } else { 0 } {
            let n = i as f32;
            let q = k.around(p, n * 2.4, b.h * 0.13 * (0.4 + age), 0.1 + 0.3 * age);
            k.dust(q, b.h * (0.12 + 0.24 * age), n + 9., age / 0.8, EARTH)
        }
    }
}
/// A leader falls like a wall: the ground gives under him and soil flies.
fn fallen(k: &mut Kit, kin: &Kin, st: &Stance, p: P3, age: f32) {
    if !kin.great() || !(0. ..1.68).contains(&age) {
        return;
    }
    let ahead = if matches!(kin.id.as_str(), "F02" | "F08") { kin.height * 0.343 } else { 0. };
    let (way, _) = facing(st.yaw);
    let q = add(p, [way[0] * ahead, 0., way[2] * ahead]);
    let q = [q[0], k.floor(q[0], q[2]) + 0.05, q[2]];
    k.debris(q, kin.height * 0.36, age, 61, 0.12, true);
    k.billow(q, age, kin.height * 0.42, EARTH);
    k.strike(q[0], q[2], kin.height * 0.27, 0.5, 1. - ease((age - 0.8) / 0.8));
    k.jolt([q[0], q[2], 0.35 * (-age * 8.).exp()])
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
        if kin.great() && kin.id != "F04" {
            let p = add(root, [forward[0] * ahead + side[0] * z, 0., forward[2] * ahead + side[2] * z]);
            footfall(k, [p[0], k.floor(p[0], p[2]) + 0.04, p[2]], h, u, at)
        }
        for i in 0..if h > 3.4 { 5 } else { 2 } {
            let off = z + (noise(7. + i as f32) - 0.5) * h * (0.14 + 0.14 * u);
            let p = add(root, [forward[0] * ahead + side[0] * off, 0., forward[2] * ahead + side[2] * off]);
            let q = [p[0], k.floor(p[0], p[2]) + 0.04 + 0.053 * u * h, p[2]];
            k.dust(q, h * (0.058 + 0.132 * u), i as f32 + 16., u, EARTH)
        }
    }
}
/// The ground jumps under a leader's foot: dust all round it and stones.
fn footfall(k: &mut Kit, p: P3, h: f32, u: f32, seed: f32) {
    for i in 0..k.many(8, 3) {
        let n = i as f32;
        let q = k.around(p, n * 2.399 + seed, h * (0.05 + 0.1 * u), 0.05 + 0.04 * h * u);
        k.dust(q, h * (0.075 + 0.19 * u), n + 40., u, EARTH)
    }
    for i in 0..k.many(9, 0) {
        k.toss(
            Stone::Clod,
            p,
            i,
            31,
            u * 0.41,
            Toss { reach: h * 0.17, up: h * 0.07, size: h * 0.02 * (1. - u * u), wet: 0.1 },
        )
    }
}
