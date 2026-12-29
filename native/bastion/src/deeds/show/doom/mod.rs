//! What the calamities do to the world, drawn anew every frame from the age of each sign. Transcribed from the web
//! game's shows of the same names (games/bastion3d/src/calamity/*-show.ts). Each is told in the metres it was
//! choreographed in and brought to the world's size afterwards.
mod birth;
mod blood;
mod crimson;
mod eclipse;
mod engine;
mod god;
mod kit;
mod matriarch;
mod night;
mod ossuary;
mod retinue;
mod widow;
use super::super::doom::{Omen, Sign, Stage, Stance, Stunt, burrow, siphon, spit, sweep};
use super::ink::rod;
use super::storm::*;
use super::*;
use crate::model::UnitKind;
use kit::*;
use std::f32::consts::PI;

/// The liquids: torn walls and the drops off them.
#[derive(Clone, Copy)]
pub enum Wet {
    Bile,
    Gore,
    /// Her blood, brighter and wetter than what is torn out of the living.
    Vein,
    Pyre,
}
pub const WETS: usize = 4;
const WALLS: [usize; WETS] = [12, 8, 18, 28];
const DROPS: [usize; WETS] = [330, 150, 620, 700];
/// Ground that is something else for a while: a hole, a pool. Raw rows of place, size, seed and age.
#[derive(Clone, Copy)]
pub enum Patch {
    Hole,
    Pool,
    Groove,
    /// Spilt blood, and the dusk over the floor of her dance.
    Spill,
    Gloom,
}
pub const PATCHES: usize = 5;
/// Steel and sinew of the runaway god.
#[derive(Clone, Copy)]
pub enum Iron {
    Spike,
    Plate,
    Cord,
}
pub const IRONS: usize = 3;
const IRON: [usize; IRONS] = [12, 96, 60];
#[derive(Default)]
pub struct Works {
    pub walls: [Vec<[f32; 16]>; WETS],
    pub drops: [Vec<[f32; 16]>; WETS],
    pub patches: [Vec<[f32; 16]>; PATCHES],
    /// The four joints of the bone emperor's finger.
    pub bones: [Vec<[f32; 16]>; 4],
    pub irons: [Vec<[f32; 16]>; IRONS],
    pub night: night::Night,
    pub blood: blood::Blood,
    /// Pieces of the ground they broke (show/sod.rs).
    pub sods: Vec<[f32; 16]>,
    /// What stands about them (show/dread.rs), in the world's own metres.
    pub dreads: Vec<[f32; 16]>,
}
impl Works {
    pub fn clear(&mut self) {
        self.walls
            .iter_mut()
            .chain(&mut self.drops)
            .chain(&mut self.patches)
            .chain(&mut self.bones)
            .chain(&mut self.irons)
            .chain(&mut self.night.lists)
            .chain(&mut self.blood.lists)
            .chain([&mut self.dreads, &mut self.sods])
            .for_each(Vec::clear)
    }
    pub fn lists(&self) -> impl Iterator<Item = &Vec<[f32; 16]>> {
        self.walls
            .iter()
            .chain(&self.drops)
            .chain(&self.patches)
            .chain(&self.bones)
            .chain(&self.irons)
            .chain(&self.night.lists)
            .chain(&self.blood.lists)
    }
}
/// Which numbers of a row are metres.
#[derive(Clone, Copy)]
enum Row {
    Card,
    Solid,
    Ribbon,
    Wall,
}
impl Row {
    fn grow(self, row: &mut [f32; 16], k: f32) {
        let own: &[usize] = match self {
            Row::Card => &[0, 1, 2, 3, 7],
            Row::Solid | Row::Ribbon => &[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
            Row::Wall => &[0, 1, 3, 4, 5, 6],
        };
        for &i in own {
            row[i] *= k
        }
    }
}
/// Every list a show may add to, with the kind of its rows.
fn lists(s: &mut Storm) -> impl Iterator<Item = (Row, &mut Vec<[f32; 16]>)> {
    let cards = [&mut s.beams, &mut s.jets, &mut s.rings, &mut s.dusts, &mut s.smokes, &mut s.sparks];
    let w = &mut s.works;
    cards
        .into_iter()
        .chain(&mut w.patches)
        .chain(&mut s.loom.cards)
        .map(|l| (Row::Card, l))
        .chain(
            s.relics
                .iter_mut()
                .chain([&mut s.gobs, &mut w.sods])
                .chain(&mut w.drops)
                .chain(&mut w.bones)
                .chain(&mut w.irons)
                .map(|l| (Row::Solid, l)),
        )
        .chain(s.walls.iter_mut().chain(&mut w.walls).map(|l| (Row::Wall, l)))
        .chain([(Row::Ribbon, &mut s.ribbons)])
        .chain(w.night.rows())
        .chain(w.blood.rows())
}
/// Rock and slabs of the floor, as pieces of the very ground they came out of.
pub fn torn_ground(s: &mut Storm, kind: Relic, row: &[f32; 16]) {
    let p = [row[3], row[7], row[11]];
    let k = s.lens;
    let rest = s.lay.unwrap_or([p[0], p[2]]).map(|v| v * k);
    let seed = ((rest[0] * 31.).abs() + (rest[1] * 17.).abs() + (row[0] + row[6]).abs() * 900.) as i32;
    let own = sod::axes(row);
    let (axes, yaw) = match kind {
        Relic::Slab => {
            let axes = sod::plate(row);
            (axes, sod::lay(&axes))
        }
        Relic::Crust => ([mul(own[0], 0.5), mul(own[1], 0.24), mul(own[2], 0.5)], 0.),
        // A lump is as thick as it is wide.
        _ => ([mul(own[0], 0.55), mul(own[1], 0.72), mul(own[2], 0.5)], 0.),
    };
    let heat = row[12].min(1.4);
    sod::put(&mut s.works.sods, p, axes, sod::Piece { rest, yaw, seed, heat, wet: 0. }, k)
}
/// Draws `f` through a lens of `k`: what it adds in its own metres comes out in the world's.
fn through(s: &mut Storm, k: f32, f: impl FnOnce(&mut Storm)) {
    let before: Vec<usize> = lists(s).map(|(_, l)| l.len()).collect();
    let eye = s.eye;
    s.lens = k;
    s.eye = eye.map(|v| v / k);
    f(s);
    s.lens = 1.;
    s.eye = eye;
    for ((kind, list), from) in lists(s).zip(before) {
        list[from..].iter_mut().for_each(|row| kind.grow(row, k))
    }
}
/// A sign with its height brought down to the world's, all in its own metres.
pub struct Mark {
    pub p: P3,
    pub yaw: f32,
    pub size: f32,
    pub seed: i32,
    pub path: Vec<f32>,
    /// Seconds after it at which its maker was broken off, if it was.
    pub cut: Option<f32>,
}
impl Mark {
    fn of(s: &Storm, o: &Omen) -> Self {
        let p = [o.p[0], o.p[1] + s.floor(o.p[0], o.p[2]), o.p[2]];
        let cut = (o.cut > 0).then(|| (o.cut - o.at) as f32 * DT);
        Self { p, yaw: o.yaw, size: o.size, seed: o.seed, path: o.path.clone(), cut }
    }
    fn at(&self, p: P3) -> Self {
        Self { p, path: vec![], ..*self }
    }
    fn seeded(&self, by: i32) -> Self {
        Self { seed: self.seed + by, path: vec![], ..*self }
    }
}
/// How hard the ground shakes as each one begins.
fn shake(kind: Sign) -> f32 {
    use Sign::*;
    match kind {
        Chomp | Prick | Dash => 0.045,
        Stamp => 0.02,
        Jab => 0.06,
        Upheave => 0.065,
        Hammer => 0.095,
        Dig | Spikes => 0.05,
        Noose => 0.1,
        Blowoff => 0.09,
        Homing => 0.085,
        Toll => 0.05,
        Rake => 0.035,
        Knell => 0.095,
        Lash => 0.03,
        Plunge => 0.05,
        Breach => 0.08,
        Fall => 0.075,
        Rage => 0.03,
        Draught | Ridge => 0.012,
        Cleft | Rift | Flash => 0.05,
        Leap => 0.07,
        Crater => 0.13,
        Reap => 0.05,
        Pyre => 0.09,
        Burst => 0.17,
        Arise => 0.2,
        Claw => 0.035,
        Clench => 0.05,
        Coffin | Splinters => 0.05,
        Cross => 0.075,
        Alight => 0.09,
        Crush => 0.05,
        Unfurl => 0.16,
        Encore => 0.15,
        Mow => 0.014,
        Moon => 0.012,
        Harvest => 0.04,
        _ => 0.,
    }
}
/// Metres of the world in one of the widow's, in which her servants are told.
const OWN: f32 = 0.32;
/// Draws the stage as it was `lag` seconds before its step.
pub fn draw(s: &mut Storm, stage: &Stage, step: u32, lag: f32) {
    use Sign::*;
    let rigs = std::mem::take(&mut s.rigs);
    s.loam = true;
    for o in &stage.omens {
        let a = (step as f32 - o.at as f32) * DT - lag;
        if a < 0. {
            continue;
        }
        let power = shake(o.kind);
        if a <= s.dt && power > s.jolt[2] {
            s.jolt = [o.p[0] * o.k, o.p[2] * o.k, power]
        }
        through(s, o.k, |s| {
            let n = &Mark::of(s, o);
            match o.kind {
                Chomp => matriarch::chomp(s, n, a),
                Lash => matriarch::lash(s, n, a),
                Glob => matriarch::glob(s, n, a),
                Pool => matriarch::pool(s, n, a),
                Draught => matriarch::draught(s, n, a),
                Plunge => matriarch::plunge(s, n, a),
                Ridge => matriarch::ridge(s, n, a),
                Breach => matriarch::breach(s, n, a),
                Fall => matriarch::fall(s, n, a),
                Rage => matriarch::rage(s, n, a),
                Stamp => engine::stamp(s, n, a),
                Drag => engine::drag(s, n, a),
                Jab => engine::jab(s, n, a),
                Upheave => engine::upheave(s, n, a),
                Hammer => engine::hammer(s, n, a),
                Dig => engine::dig(s, n, a),
                Dash => engine::dash(s, n, a),
                Spikes => engine::nailed(s, n, a),
                Noose => engine::noose(s, n, a),
                Blowoff => engine::blowoff(s, n, a),
                Homing => engine::homing(s, n, a),
                Prick => ossuary::prick(s, n, a),
                Tread => ossuary::tread(s, n, a),
                Toll => ossuary::tolled(s, n, a),
                Rake => ossuary::raked(s, n, a),
                Cage => ossuary::caged(s, n, a),
                Knell => ossuary::knelled(s, n, a),
                Cleft => eclipse::cleft(s, n, a),
                Sliver => eclipse::sliver(s, n, a),
                Rift => eclipse::rift(s, n, a),
                Quills => eclipse::quills(s, n, a),
                Leap => eclipse::leap(s, n, a),
                Crater => eclipse::crater(s, n, a),
                Shroud => eclipse::shroud(s, n, a),
                Arise => eclipse::arise(s, n, a),
                Reap => god::reap(s, n, a),
                Pyre => god::pyre(s, n, a),
                Flash => god::flash(s, n, a),
                Burst => god::burst(s, n, a),
                Blades => god::blades(s, n, a),
                Seven => god::seven(s, n, a, &rigs),
                Sever => god::sever(s, n, a),
                Claw => widow::claw(s, n, a),
                Clench => widow::clench(s, n, a),
                Bloom => widow::bloom(s, n, a),
                Shower => widow::showers(s, n, a),
                Coffin => widow::coffin(s, n, a),
                Splinters => widow::splinters(s, n, a),
                Lunge => retinue::lunge(s, n, a),
                Bolt => retinue::bolt(s, n, a),
                Mow => retinue::mow(s, n, a),
                Moon => retinue::moon(s, n, a),
                Starfall => retinue::starfall(s, n, a),
                Harvest => retinue::harvested(s, n, a),
                Bats => widow::bats(s, n, a),
                Bud => widow::bud(s, n, a),
                Unfurl => widow::unfurl(s, n, a),
                Cross => crimson::crossed(s, n, a),
                Lance => crimson::lanced(s, n, a),
                River => crimson::river(s, n, a),
                Alight => crimson::alight(s, n, a),
                Strings => crimson::strings(s, n, a),
                Crush => crimson::crush(s, n, a),
                Waltz => crimson::floor(s, n, a),
                Encore => crimson::encore(s, n, a),
                Rearmed => engine::rearmed(s, n, a),
                Uproar => engine::uproar(s, n, a),
                Birth => birth::born(s, n, a, chest(stage, &rigs, o, lag)),
                _ => {}
            }
        })
    }
    ossuary::marks(s, stage, lag);
    for c in &stage.coffins {
        let k = c.k;
        through(s, k, |s| widow::stands(s, c.p.0 / k, c.p.1 / k, c.yaw, (step as f32 - c.at as f32) * DT - lag))
    }
    for m in &stage.servants {
        through(s, OWN, |s| retinue::attend(s, m, OWN, lag))
    }
    for b in &stage.stances {
        if let Some(rig) = rigs.get(&(UnitKind::LORDS[b.form].index() as u16)) {
            let body = &Body::new(b, rig, lag);
            stand(s, body);
            through(s, b.k, |s| match b.form {
                crate::war::JAWS => matriarch::breathe(s, body),
                crate::war::SLAB => ossuary::breathe(s, body),
                crate::war::CANNON => engine::breathe(s, body),
                crate::war::SUNDER | crate::war::GOD => {
                    night::breathe(s, body, rigs.get(&(UnitKind::SUNDER.index() as u16)))
                }
                crate::war::VIGIL => widow::breathe(s, body),
                crate::war::ANCESTOR => crimson::breathe(s, body),
                _ => {}
            })
        }
    }
    s.loam = false;
    s.rigs = rigs
}
/// Where the middle of the body that is born under `o` is, in its metres. She who opens her umbrella needs it.
fn chest(stage: &Stage, rigs: &std::collections::BTreeMap<u16, Rig>, o: &Omen, lag: f32) -> Option<P3> {
    let b = stage.stances.iter().find(|b| b.id == o.by && b.act == Stunt::Birth)?;
    let rig = rigs.get(&(UnitKind::LORDS[b.form].index() as u16))?;
    Body::new(b, rig, lag).on("Chest")
}
/// The ground and the air about one of them: of what, how far and how high.
fn stand(s: &mut Storm, b: &Body) {
    use crate::war::*;
    use dread::Dread;
    let (of, size) = match b.of.form {
        JAWS => (Dread::Maw, [3.2, 1.7]),
        SLAB => (Dread::Grave, [3.4, 1.9]),
        SUNDER => (Dread::Night, [2.7, 1.8]),
        GOD => (Dread::Corona, [3., 2.1]),
        VIGIL => (Dread::Rose, [2.6, 1.7]),
        ANCESTOR => (Dread::Vein, [2.6, 1.6]),
        CANNON => (Dread::Machine, [2.8, 1.5]),
        _ => return,
    };
    let k = b.of.k;
    let alive = match b.of.act {
        Stunt::Under => 0.,
        Stunt::Birth => sat((b.t - b.of.clip[0] + 1.) / 1.),
        Stunt::Death => 1. - sat(b.t / 1.4),
        _ => 1. + 0.4 * sat(b.of.raging),
    };
    let (x, z) = (b.p[0] * k, b.p[2] * k);
    let p = [x, s.heights.floor(x, z), z];
    let way = [(b.of.p.0 - b.of.prev.0) / DT, (b.of.p.1 - b.of.prev.1) / DT];
    dread::stand(&mut s.works.dreads, of, p, size, alive, way)
}
/// One of them at the moment that is drawn, with the named points of its body, in its own metres.
pub struct Body<'a> {
    pub of: &'a Stance,
    rig: &'a Rig,
    pose: f32,
    pub t: f32,
    pub p: P3,
    pub yaw: f32,
}
impl<'a> Body<'a> {
    fn new(of: &'a Stance, rig: &'a Rig, lag: f32) -> Self {
        let back = (lag / DT).clamp(0., 1.);
        let turn = (of.turn - of.yaw).sin().atan2((of.turn - of.yaw).cos());
        let t = (of.t - lag).max(0.);
        let of_way = |a: f32, b: f32| (a + (b - a) * back) / of.k;
        let p = [of_way(of.p.0, of.prev.0), 0., of_way(of.p.1, of.prev.1)];
        let mut own = Self { of, rig, pose: 0., t, p, yaw: of.yaw + turn * back };
        own.pose = own.pose_at(t);
        own
    }
    fn pose_at(&self, t: f32) -> f32 {
        let c = &self.of.clip;
        let u = if self.of.loops { (t / c[0]).rem_euclid(1.) } else { sat(t / c[0]) };
        c[1] + u * (c[2] - 1.)
    }
    /// Where a named bone is, its height above the ground under the body.
    pub fn on(&self, name: &str) -> Option<P3> {
        self.at(name, self.t)
    }
    /// The same at second `t` of its clip, had it stood where it stands now.
    pub fn at(&self, name: &str, t: f32) -> Option<P3> {
        let pose = self.pose_at(t);
        let n = self.rig.names.len();
        let i = self.rig.names.iter().position(|n| n == name)?;
        let low = pose.floor() as usize;
        let row = |f: usize| self.rig.rows.get(f * n + i).copied();
        let [f, y, r] = part(row(low)?, row(low + 1).or(row(low))?, pose.fract());
        let (s, c) = self.yaw.sin_cos();
        Some([self.p[0] + s * f - c * r, y, self.p[2] + c * f + s * r])
    }
}
