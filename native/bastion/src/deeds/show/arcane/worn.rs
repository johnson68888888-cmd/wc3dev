//! Pose history, trails and the effects worn by each mage.
use crate::deeds::show::forms::Axis;
mod elements;
mod gear;
mod trails;
use super::kit::*;
use super::{Hue, *};
use elements::{blaze, forge, rime, threaded, thunderer};
use gear::{bowstring, charge, gear, pilot};
use std::collections::BTreeMap;
use std::f32::consts::PI;
pub use trails::{cinders, lag_of, motes, tail, tongues};
use trails::{lean, remember, steps};

#[derive(Default)]
pub struct Past {
    roots: Vec<[f32; 4]>,
    tails: BTreeMap<i32, Vec<[f32; 4]>>,
    /// Time, place, seed of the marks it left.
    steps: Vec<([f32; 4], i32)>,
    /// Where its floating piece was, how far the slab is on its way round, and how its stones burn.
    seat: Option<Seat>,
    power: f32,
}
#[derive(Default)]
pub struct Memory {
    past: BTreeMap<u32, Past>,
    pub walls: Vec<walls::Wall>,
    /// The court's towers: site, light of their stones, how far a turret has turned and bowed.
    pub dials: Vec<[f32; 4]>,
    pub shapes: bodies::Shapes,
}
#[derive(Clone, Copy)]
pub struct Seat {
    pub at: P3,
    pub yaw: f32,
    pub pitch: f32,
    pub roll: f32,
    pub size: f32,
    pub heat: f32,
    /// How hard it holds to its place: 1 at once.
    pub tight: f32,
    /// The slab's way round: 0 at his back, 1 before him.
    pub way: f32,
}
struct Focus {
    /// The point the power gathers at.
    at: &'static str,
    tint: Hue,
    size: f32,
}
fn focus(id: Id) -> Focus {
    let of = |at, tint, size| Focus { at, tint, size };
    match id {
        Id::Witch => of("staff", STAR, 1.),
        Id::Goddess => of("handR", INK, 0.6),
        Id::Empress => of("handR", SUN, 1.),
        Id::Pyre => of("staff", FIRE, 1.1),
        Id::Frost => of("staff", FROST, 1.1),
        Id::Archon => of("handR", ARCANE, 0.9),
        Id::Thunder => of("handR", THUNDER, 1.),
        Id::Weaver => of("handR", ARCANE, 0.9),
        Id::Flame => of("staff", FIRE, 0.7),
        Id::Storm => of("staff", THUNDER, 0.7),
        Id::Rime => of("staff", FROST, 0.7),
        Id::Archer => of("handR", ARCANE, 0.4),
        Id::Rune => of("handR", ARCANE, 0.5),
        Id::Dawn => of("handR", DAWN, 0.6),
    }
}
/// The archon's violet, dark enough to keep its colour where flames overlap.
const DEEP: Hue = [0.42, 0.16, 1.25];
const MIST: Hue = [0.2, 0.27, 0.34];

pub struct Worn<'a> {
    pub st: &'a Stance,
    pub kin: &'a Kin,
    pub fig: Figure<'a>,
    pub p: P3,
    pub now: f32,
    /// Seconds into its move, or since it fell.
    pub t: f32,
    /// How much of its element there is, and how it flares: 1 at rest, about 2 as a spell gathers.
    pub on: f32,
    pub surge: f32,
}
impl Worn<'_> {
    pub fn on(&self, name: &str) -> P3 {
        self.fig.on(name).unwrap_or(add(self.p, [0., self.kin.high, 0.]))
    }
    pub fn clip(&self) -> Option<&Clip> {
        self.st.act.map(|a| self.kin.clip(a))
    }
    /// A body slides out of its last pose into a new move. Until it has, nothing burns where the new move holds it.
    fn held(&self) -> f32 {
        if self.st.act.is_some() { eased(self.t, 0.06, 0.24) } else { 1. }
    }
    fn down(&self) -> bool {
        self.st.fell >= 0.
    }
    pub fn who(&self) -> i32 {
        self.st.id as i32
    }
    /// `f` metres ahead of it, `up` above its feet and `r` to its right.
    pub fn spot(&self, f: f32, up: f32, r: f32) -> P3 {
        let (sn, cs) = self.st.yaw.sin_cos();
        add(self.p, [sn * f - cs * r, up, cs * f + sn * r])
    }
    fn flicker(&self, k: i32) -> f32 {
        0.8 + 0.2 * (self.now * (6 + k % 5) as f32 + k as f32 * 2.4).sin()
    }
    /// 0..1 of an image that is there: it comes and goes in a breath.
    fn there(&self) -> f32 {
        self.st.ghost.map_or(1., |(from, left)| sat(from / 0.35).min(sat(left / 0.35)))
    }
}
/// How brightly its stones burn: they gather before a blow and are spent after it.
fn heat(w: &Worn) -> f32 {
    if w.down() {
        return (0.4 - w.t * 0.3).max(0.);
    }
    let Some(act) = w.st.act else { return 0.45 };
    if act.turning() {
        return 1.6;
    }
    let hits = &w.kin.clip(act).hits;
    let (Some(first), Some(last)) = (hits.first(), hits.last()) else { return 0.45 };
    let big = if act == Verse::Attack { 1. } else { 2.1 };
    if w.t < *first {
        0.45 + big * (w.t / first).powi(2)
    } else if w.t < *last {
        0.45 + big
    } else {
        0.45 + big * (-(w.t - last) * 3.5).exp()
    }
}
fn one(s: &mut Storm, w: &mut Worn, past: &mut Past, dt: f32) {
    let hot = heat(w);
    past.power += (hot - past.power) * (dt * 14.).min(1.);
    w.surge = 0.86 + 0.32 * past.power.min(3.);
    remember(&mut past.roots, w.p, w.now);
    if w.down() {
        past.seat = None
    } else {
        gear(s, w, past, dt)
    }
    if w.st.ghost.is_none() && w.on > 0.02 {
        match w.kin.id {
            Id::Pyre => blaze(s, w, past),
            Id::Frost => rime(s, w, past),
            Id::Archon => forge(s, w, past),
            Id::Thunder => thunderer(s, w, past),
            Id::Weaver => threaded(s, w, past),
            Id::Witch => regalia::comet(s, w, past),
            Id::Goddess => regalia::galaxy(s, w, past),
            Id::Empress => regalia::corona(s, w, past),
            _ => {}
        }
    }
    if w.down() {
        return;
    }
    if w.kin.id == Id::Witch {
        cards::held(s, w.st, w.on("handL"), w.t)
    }
    if w.kin.lord() {
        regalia::lights(s, w)
    }
    pilot(s, w);
    charge(s, w);
    if w.kin.id == Id::Archer {
        bowstring(s, w)
    }
}
pub fn draw(s: &mut Storm, stage: &Stage, r: &Court, _step: u32, lag: f32) {
    let mut all = std::mem::take(&mut s.court.past);
    s.court.shapes.retain(|id, _| stage.stances.iter().any(|b| b.id == *id));
    all.retain(|id, _| stage.stances.iter().any(|b| b.id == *id));
    let rigs = std::mem::take(&mut s.rigs);
    let dt = s.dt;
    for st in &stage.stances {
        // Whoever has just come into sight has no picture yet.
        let Some(kin) = r.mage(st.k).filter(|_| st.row[5] != 0.) else { continue };
        let fig = Figure::new(&st.row, rigs.get(&(st.k.index() as u16)), lag / DT);
        let t = if st.fell < 0. { (st.t - lag).max(0.) } else { (st.fell - lag).max(0.) };
        let p = fig.p;
        bodies::change(s, st, kin, r, p, t);
        bodies::shapes(s, st, r, p, t);
        let on = match st.act {
            _ if st.fell >= 0. => 1. - way(t, 0.2, 1.1),
            _ if bodies::unseen(st, t) => 0.,
            Some(Verse::Arise) => eased(t, 0., 0.6),
            Some(Verse::Change) => {
                let c = kin.clip(Verse::Change).seconds;
                1. - eased(t, c - 0.7, c)
            }
            _ => 1.,
        };
        let mut w = Worn { st, kin, fig, p, now: s.time, t, on, surge: 1. };
        one(s, &mut w, all.entry(st.id).or_default(), dt)
    }
    s.rigs = rigs;
    s.court.past = all;
    hexes(s, stage)
}
fn hexes(s: &mut Storm, stage: &Stage) {
    for (i, (p, _, wide)) in stage.frost.iter().enumerate().take(280) {
        let y = s.floor(p.0, p.1);
        for k in 0..3 {
            let turn = i as f32 + k as f32 * 2.1;
            let at = round([p.0, y, p.1], turn, wide * 0.9, 0.12 + k as f32 * 0.05);
            s.ice(Ice::Shard, at, Axis([turn.cos() * 0.7, 1., turn.sin() * 0.7], turn, 0.55, 0.4), 0.9, 0.)
        }
    }
    for (p, high, n) in &stage.embers {
        for k in 0..*n as i32 {
            let turn = s.time * 3. + k as f32 * 1.26;
            let foot = [p.0, s.floor(p.0, p.1), p.1];
            s.spark(round(foot, turn, 0.45, high * 0.95 + 0.25), 0.3, 1., 0.5, 1.)
        }
    }
    for (i, (p, high, wide, n)) in stage.seals.iter().enumerate() {
        let at = [p.0, s.floor(p.0, p.1) + high * 0.5, p.1];
        s.crawl(at, wide + 0.35, i as i32, *n as i32 * 2, 0.8, VIOLET_BOLT)
    }
}
