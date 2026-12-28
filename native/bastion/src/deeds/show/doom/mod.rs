//! What the calamities do to the world, drawn anew every frame from the age of each sign. Transcribed from the web
//! game's shows of the same names (games/bastion3d/src/calamity/*-show.ts). Each is told in the metres it was
//! choreographed in and brought to the world's size afterwards.
mod eclipse;
mod god;
mod kit;
mod matriarch;
mod night;
use super::super::doom::{Omen, Sign, Stage, Stance, burrow, siphon, spit, sweep};
use super::ink::rod;
use super::storm::*;
use super::*;
use crate::model::UnitKind;
use kit::*;

/// The liquids: torn walls and the drops off them, two lists each.
#[derive(Clone, Copy)]
pub enum Wet {
    Bile,
    Gore,
}
pub const WETS: usize = 2;
const WALLS: [usize; WETS] = [12, 8];
const DROPS: [usize; WETS] = [330, 150];
/// Ground that is something else for a while: a hole, a pool. Raw rows of place, size, seed and age.
#[derive(Clone, Copy)]
pub enum Patch {
    Hole,
    Pool,
}
pub const PATCHES: usize = 2;
#[derive(Default)]
pub struct Works {
    pub walls: [Vec<[f32; 16]>; WETS],
    pub drops: [Vec<[f32; 16]>; WETS],
    pub patches: [Vec<[f32; 16]>; PATCHES],
    pub night: night::Night,
}
impl Works {
    pub fn clear(&mut self) {
        self.walls
            .iter_mut()
            .chain(&mut self.drops)
            .chain(&mut self.patches)
            .chain(&mut self.night.lists)
            .for_each(Vec::clear)
    }
    pub fn lists(&self) -> impl Iterator<Item = &Vec<[f32; 16]>> {
        self.walls.iter().chain(&self.drops).chain(&self.patches).chain(&self.night.lists)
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
        .chain(s.relics.iter_mut().chain([&mut s.gobs]).chain(&mut w.drops).map(|l| (Row::Solid, l)))
        .chain(s.walls.iter_mut().chain(&mut w.walls).map(|l| (Row::Wall, l)))
        .chain([(Row::Ribbon, &mut s.ribbons)])
        .chain(w.night.rows())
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
        Chomp => 0.045,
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
        _ => 0.,
    }
}
/// Draws the stage as it was `lag` seconds before its step.
pub fn draw(s: &mut Storm, stage: &Stage, step: u32, lag: f32) {
    use Sign::*;
    let rigs = std::mem::take(&mut s.rigs);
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
                _ => {}
            }
        })
    }
    for b in &stage.stances {
        if let Some(rig) = rigs.get(&(UnitKind::LORDS[b.form].index() as u16)) {
            let body = &Body::new(b, rig, lag);
            through(s, b.k, |s| match b.form {
                crate::war::JAWS => matriarch::breathe(s, body),
                crate::war::SUNDER | crate::war::GOD => {
                    night::breathe(s, body, rigs.get(&(UnitKind::SUNDER.index() as u16)))
                }
                _ => {}
            })
        }
    }
    s.rigs = rigs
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
        let c = &of.clip;
        let u = if of.loops { (t / c[0]).fract() } else { sat(t / c[0]) };
        let p = [of_way(of.p.0, of.prev.0), 0., of_way(of.p.1, of.prev.1)];
        Self { of, rig, pose: c[1] + u * (c[2] - 1.), t, p, yaw: of.yaw + turn * back }
    }
    /// Where a named bone is, its height above the ground under the body.
    pub fn on(&self, name: &str) -> Option<P3> {
        let n = self.rig.names.len();
        let i = self.rig.names.iter().position(|n| n == name)?;
        let low = self.pose.floor() as usize;
        let row = |f: usize| self.rig.rows.get(f * n + i).copied();
        let [f, y, r] = part(row(low)?, row(low + 1).or(row(low))?, self.pose.fract());
        let (s, c) = self.yaw.sin_cos();
        Some([self.p[0] + s * f - c * r, y, self.p[2] + c * f + s * r])
    }
}
