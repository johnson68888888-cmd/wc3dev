//! Fighters whose blows are moves of their own: a clip with beats, and water let loose that lives on by itself. This file
//! runs the performer. tide.rs says what each beat does, show/ how it looks.
pub mod arcane;
mod book;
pub mod doom;
pub mod horde;
pub mod show;
pub mod sky;
#[cfg(test)]
mod tests;
mod tide;
use crate::{game::Sim, math, model::*};
pub use book::*;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

/// Breath of an unled fighter between two skills, seconds.
const REST: f32 = 0.9;
const DENTS: usize = 6;

#[derive(Clone, Copy, PartialEq, Eq, Deserialize, Serialize, Debug)]
pub enum Kind {
    Lance,
    Pearl,
    Spear,
    Pierce,
    Arc,
    Mine,
    Mend,
    Slam,
    Eddy,
    Walls,
    Spill,
    Backflow,
    Depths,
}
/// Water at work. It outlives its caster once it is `loose`.
#[derive(Clone, Deserialize, Serialize)]
pub struct Cast {
    pub serial: u32,
    pub kind: Kind,
    pub by: u32,
    pub k: UnitKind,
    pub seat: SeatId,
    pub mark: u32,
    pub start: u32,
    pub p: P,
    pub y: f32,
    pub yaw: f32,
    pub v: [f32; 3],
    /// Its own second at which it landed, went off or was cut short; below 0 while it runs.
    pub end: f32,
    pub cut: bool,
    pub loose: bool,
    pub stage: u32,
    pub struck: BTreeSet<u32>,
    /// Points it leapt through: x, height, z, second.
    pub path: Vec<[f32; 4]>,
    pub size: f32,
}
#[derive(Clone, Copy, Deserialize, Serialize)]
pub struct Splash {
    pub at: u32,
    pub serial: u32,
    pub p: P,
    pub y: f32,
    pub size: f32,
    pub yaw: f32,
    pub kind: Drip,
}
#[derive(Clone, Copy, PartialEq, Eq, Deserialize, Serialize)]
pub enum Drip {
    Burst,
    Heal,
    Sunder,
    Block,
    Ring,
    /// Only felt: the cast itself shows it.
    Boom,
    Step,
}
#[derive(Clone, Deserialize, Serialize)]
pub struct Performer {
    pub id: u32,
    pub act: Option<Move>,
    pub start: u32,
    beats: usize,
    mark: u32,
    aim: P,
    wait: BTreeMap<Move, u32>,
    rest: u32,
    left: bool,
    /// Out of its hand: the spear flies.
    pub thrown: bool,
    foot: bool,
    guard: f32,
    veil_end: u32,
    dents: Vec<(f32, u32)>,
}
#[derive(Clone, Default, Deserialize, Serialize)]
pub struct House {
    pub performers: Vec<Performer>,
    pub casts: Vec<Cast>,
    marks: BTreeMap<u32, (u32, u32)>,
    splashes: Vec<Splash>,
    serial: u32,
}
/// What the picture needs of one step.
#[derive(Clone, Default)]
pub struct Scene {
    pub step: u32,
    pub casts: Vec<Cast>,
    pub splashes: Vec<Splash>,
    pub veils: Vec<Dome>,
    /// The court of the sea: water never leaves them.
    pub wet: Vec<show::Damp>,
    /// Tide marks: whose they are, where it is and was, its width and height, and how many.
    pub marks: Vec<(P, P, f32, f32, u32)>,
    pub stage: sky::Stage,
    pub court: arcane::Stage,
    pub doom: doom::Stage,
    pub camp: horde::Stage,
}
#[derive(Clone)]
pub struct Dome {
    pub p: P,
    pub prev: P,
    pub share: f32,
    pub age: f32,
    pub dents: Vec<(f32, f32)>,
}
/// The row of `id` in a list with one row for each body. Such lists follow the order of arrival, which the ids rise
/// with, so halving finds nearly every row. The few out of order are looked for one by one.
pub fn place<T>(rows: &[T], id: u32, key: impl Fn(&T) -> u32) -> Option<usize> {
    rows.binary_search_by_key(&id, &key).ok().or_else(|| rows.iter().position(|row| key(row) == id))
}
#[derive(Clone, Copy)]
struct Foe {
    i: usize,
    id: u32,
    p: P,
    r: f32,
}
#[derive(Clone, Copy, Deserialize, Serialize)]
struct Who {
    id: u32,
    k: UnitKind,
    seat: SeatId,
}
impl Performer {
    fn new(id: u32) -> Self {
        Self {
            id,
            act: None,
            start: 0,
            beats: 0,
            mark: 0,
            aim: P(0., 0.),
            wait: BTreeMap::new(),
            rest: 0,
            left: false,
            thrown: false,
            foot: false,
            guard: 0.,
            veil_end: 0,
            dents: vec![],
        }
    }
    /// In the laboratory only the asked move is ready.
    pub fn rehearse(&mut self, f: &Fighter, slot: Option<usize>) {
        for (i, d) in f.skills.iter().enumerate() {
            self.wait.insert(d.key, if slot == Some(i) { 0 } else { u32::MAX });
        }
    }
}
impl House {
    /// Nobody of a house has appeared yet: a save has nothing to say about it.
    pub fn fresh(&self) -> bool {
        self.serial == 0 && self.idle()
    }
    pub fn idle(&self) -> bool {
        self.casts.is_empty() && self.performers.is_empty()
    }
}
impl State {
    fn seconds(&self, since: u32) -> f32 {
        (self.step - since) as f32 * DT
    }
    fn who(&self, b: &Body) -> Who {
        Who { id: b.id, k: b.k, seat: b.seat }
    }
    fn splash(&mut self, kind: Drip, p: P, y: f32, size: f32, yaw: f32) {
        self.house.serial += 1;
        self.house.splashes.push(Splash { at: self.step, serial: self.house.serial, p, y, size, yaw, kind });
    }
    fn cast(&mut self, kind: Kind, by: Who, p: P, yaw: f32) -> &mut Cast {
        self.house.serial += 1;
        self.house.casts.push(Cast {
            serial: self.house.serial,
            kind,
            by: by.id,
            k: by.k,
            seat: by.seat,
            mark: 0,
            start: self.step,
            p,
            y: 0.,
            yaw,
            v: [0.; 3],
            end: -1.,
            cut: false,
            loose: false,
            stage: 0,
            struck: BTreeSet::new(),
            path: vec![],
            size: 1.,
        });
        self.house.casts.last_mut().unwrap()
    }
    /// The frame of a move and how many frames it moved since the step before.
    pub fn deed_pose(&self, r: &Rules, u: &Body) -> Option<(f32, f32)> {
        if r.sky.machine(u.k).is_some() {
            return self.engine_pose(r, u);
        }
        if r.arcane.mage(u.k).is_some() {
            return self.mage_pose(r, u);
        }
        if r.legion.kin(u.k).is_some() {
            return self.raid_pose(r, u);
        }
        if r.doom.servitor(u.k).is_some() {
            return self.servant_pose(r, u);
        }
        let m = self.house.performers.iter().find(|m| m.id == u.id)?;
        let d = r.tide.fighter(u.k)?.deed(m.act?);
        let at = |t: f32| d.base + (d.frames - 1.) * (t / d.seconds).clamp(0., 1.);
        let t = self.seconds(m.start);
        Some((at(t), at(t) - at(t - DT)))
    }
    pub fn scene(&self, r: &Rules, out: &mut Scene) {
        out.step = self.step;
        self.stage(r, &mut out.stage);
        self.court(r, &mut out.court);
        self.dooms(r, &mut out.doom);
        self.camp(r, &mut out.camp);
        let lit = |p: P| self.visible(p);
        out.casts.clear();
        out.casts.extend(self.house.casts.iter().filter(|c| lit(c.p)).cloned());
        out.splashes.clear();
        out.splashes.extend(self.house.splashes.iter().filter(|c| lit(c.p)));
        out.marks.clear();
        out.wet.clear();
        let marked = if self.house.marks.is_empty() { &[][..] } else { &self.units[..] };
        for u in marked.iter().filter(|u| u.alive() && lit(u.pos)) {
            if let Some(m) = self.house.marks.get(&u.id) {
                out.marks.push((u.pos, u.prev, r.units[u.k].body, r.units[u.k].height * 0.5, m.0))
            }
        }
        for m in &self.house.performers {
            let Some(u) = self.units.iter().find(|u| u.id == m.id && u.alive() && lit(u.pos)) else { continue };
            // The last skill of each is its own. The pincer's is its other claw.
            let own = r.tide.fighter(u.k).and_then(|f| f.skills.iter().rfind(|d| d.key != Move::Left));
            if let Some(d) = own {
                out.wet.push(show::Damp { p: u.pos, prev: u.prev, yaw: u.yaw, id: u.id, key: d.key })
            }
        }
        out.veils.clear();
        for m in self.house.performers.iter().filter(|m| m.veil_end > self.step) {
            let Some(u) = self.units.iter().find(|u| u.id == m.id && u.alive() && lit(u.pos)) else { continue };
            out.veils.push(Dome {
                p: u.pos,
                prev: u.prev,
                share: u.condition.guard / r.tide.veil.hp,
                age: r.tide.veil.lasts - (m.veil_end - self.step) as f32 * DT,
                dents: m.dents.iter().map(|d| (d.0, self.seconds(d.1))).collect(),
            });
        }
    }
}
impl Sim {
    /// Living enemies of `seat` whose bodies reach into the circle, nearest first.
    fn foes_near(&self, r: &Rules, seat: SeatId, p: P, reach: f32) -> Vec<Foe> {
        let mut out = vec![];
        self.near.visit(p, reach + 3., |i| {
            let u = &self.s.units[i];
            let body = r.units[u.k].body;
            if u.alive() && self.s.teams.hostile(seat, u.seat) && u.pos.dist2(p) <= math::square(reach + body) {
                out.push(Foe { i, id: u.id, p: u.pos, r: body })
            }
            true
        });
        out.sort_by(|a, b| a.p.dist2(p).total_cmp(&b.p.dist2(p)).then(a.id.cmp(&b.id)));
        out
    }
    fn swing(&self, r: &Rules, by: Who) -> f32 {
        match self.near.index_of(&by.id) {
            Some(&i) if self.s.teams.guided(by.seat) => self.stats(r, &self.s.units[i]).damage,
            _ => r.units[by.k].damage,
        }
    }
    fn harm(&mut self, r: &Rules, by: Who, i: usize, power: f32) {
        self.harm_as(r, by, i, power, r.units[by.k].attack)
    }
    fn harm_as(&mut self, r: &Rules, by: Who, i: usize, power: f32, attack: DamageKind) {
        let t = self.s.step;
        let mut u = self.s.units[i];
        if !u.alive() {
            return;
        }
        let def = self.s.actor_spec(r, u.k);
        let led = self.s.teams.guided(u.seat);
        let extra = if led {
            self.stats(r, &u).armor - def.armor
        } else {
            (u.armor_extra(r, t) - self.s.band.broken(u.id, t)).max(-def.armor)
        };
        let factor = if led { self.s.guard_factor(r, &u) } else { 1. };
        u.hit = t;
        u.asleep = false;
        u.credit = Some(by.seat);
        u.wound(r, t, r.damage(power, attack, def, extra) * factor, false, &mut self.s.events);
        self.s.units[i] = u;
    }
    fn stagger(&mut self, r: &Rules, i: usize, seconds: f32) {
        if !self.protected(&self.s.units[i]) && !self.firm(r, i) {
            let u = &mut self.s.units[i];
            u.stun = u.stun.max(self.s.step + ticks(seconds));
            u.windup = 0
        }
    }
    /// A sunken guard that stands its ground is not moved.
    fn firm(&self, r: &Rules, i: usize) -> bool {
        let u = &self.s.units[i];
        self.protected(u)
            || r.tide.fighter(u.k).is_some_and(|f| f.skills.iter().any(|d| d.key == Move::Slam))
                && u.prev.dist2(u.pos) < 0.0001
    }
    fn heave(&mut self, r: &Rules, i: usize, yaw: f32, by: f32) {
        if !self.firm(r, i) && self.s.units[i].alive() {
            let mut u = self.s.units[i];
            self.slide_foe(&mut u, yaw, by);
            self.s.units[i] = u;
        }
    }
    /// Whoever has moves of its own gets a performer.
    pub fn assemble(&mut self, r: &Rules) {
        self.assemble_forge(r);
        self.assemble_court(r);
        self.assemble_band(r);
        for u in self.s.units.iter().filter(|u| u.alive() && r.tide.fighter(u.k).is_some()) {
            if !self.s.house.performers.iter().any(|m| m.id == u.id) {
                self.s.house.performers.push(Performer::new(u.id))
            }
        }
    }
    pub fn deeds(&mut self, r: &Rules) {
        if self.s.step.is_multiple_of(10) {
            self.assemble(r)
        }
        self.forge(r);
        self.step_court(r);
        self.step_band(r);
        if self.s.house.idle() {
            return;
        }
        let mut crew = std::mem::take(&mut self.s.house.performers);
        crew.retain_mut(|m| {
            let Some(&i) = self.near.index_of(&m.id) else { return false };
            if !self.s.units[i].alive() {
                self.break_off(m);
                return false;
            }
            self.perform(r, m, i);
            true
        });
        self.s.house.performers = crew;
        let mut casts = std::mem::take(&mut self.s.house.casts);
        for n in 0..casts.len() {
            tide::flow(self, r, &mut casts, n)
        }
        let now = self.s.step;
        casts.retain(|c| c.end < 0. || (now - c.start) as f32 * DT <= c.end + show::linger(c.kind));
        casts.append(&mut self.s.house.casts);
        self.s.house.casts = casts;
        self.s.house.splashes.retain(|s| now - s.at < 2 * HZ);
        self.s.house.marks.retain(|_, m| m.1 > now);
    }
    /// A daze or death: the move ends, and water not yet loose sinks away.
    fn break_off(&mut self, m: &mut Performer) {
        m.act = None;
        m.thrown = false;
        let now = self.s.step;
        for c in self.s.house.casts.iter_mut().filter(|c| c.by == m.id && !c.loose && c.end < 0.) {
            c.end = (now - c.start) as f32 * DT;
            c.cut = true
        }
    }
    fn perform(&mut self, r: &Rules, m: &mut Performer, i: usize) {
        let t = self.s.step;
        let f = r.tide.fighter(self.s.units[i].k).unwrap();
        self.tend_veil(r, m, i);
        let u = self.s.units[i];
        self.tread(r, m, &u);
        if u.asleep || u.stun > t || u.rise > t {
            if m.act.is_some() {
                self.break_off(m);
                self.s.units[i].condition.casting = 0
            }
            return;
        }
        if let Some(key) = m.act {
            self.play(r, m, i, f.deed(key));
            return;
        }
        if u.goal.is_some() || tide::heals(self, r, m, f, i) {
            return;
        }
        let near = self.foes_near(r, u.seat, u.pos, f.reach());
        let Some(foe) = near.iter().find(|q| q.id == u.victim).or(near.first()).copied() else { return };
        let far = (math::sqrt(foe.p.dist2(u.pos)) - foe.r).max(0.);
        if m.rest > t {
            // Out of breath: it stands and faces its foe.
            if far <= f.blow.range {
                self.s.units[i].condition.casting = t + 1;
                self.s.units[i].yaw = u.pos.aim(foe.p)
            }
            return;
        }
        let led = self.s.teams.guided(u.seat);
        for d in f.skills.iter().rev() {
            if m.wait.get(&d.key).is_some_and(|w| *w > t) || far > d.range || matches!(d.key, Move::Mend | Move::Left) {
                continue;
            }
            let whole = u.hp / u.max;
            if !self.staged()
                && (d.key == Move::Depths && !led && whole > 0.6
                    || d.key == Move::Veil && (m.veil_end > t || whole > 0.75)
                    || led && (self.foes_near(r, u.seat, foe.p, 4.5).len() as f32) < d.crowd)
            {
                continue;
            }
            self.commence(r, m, i, d, foe.id, foe.p);
            return;
        }
        if far <= f.blow.range && self.lab.as_ref().is_none_or(|l| l.blows()) {
            let d = if m.left && f.skills.iter().any(|d| d.key == Move::Left) { f.deed(Move::Left) } else { &f.blow };
            m.left = !m.left;
            self.commence(r, m, i, d, foe.id, foe.p);
        }
    }
    /// The drowned guard's weight: the right foot lands as a stride begins, the left one halfway.
    fn tread(&mut self, r: &Rules, m: &mut Performer, u: &Body) {
        let right = u.phase < 0.5;
        if right == m.foot || u.prev.dist2(u.pos) < 0.0001 {
            return;
        }
        m.foot = right;
        if r.tide.fighter(u.k).is_some_and(|f| f.skills.iter().any(|d| d.key == Move::Slam)) {
            let p = tide::ahead(u.pos, u.yaw, 0.78, if right { 0.67 } else { -0.67 });
            self.s.splash(Drip::Step, p, 0., 1., u.yaw)
        }
    }
    fn commence(&mut self, r: &Rules, m: &mut Performer, i: usize, d: &Deed, mark: u32, aim: P) {
        let t = self.s.step;
        *m = Performer { act: Some(d.key), start: t, beats: 0, mark, aim, thrown: false, ..m.clone() };
        if !matches!(d.key, Move::Blow | Move::Left) {
            m.wait.insert(d.key, t + ticks(d.cd));
        }
        let u = &mut self.s.units[i];
        if u.pos.dist2(aim) > 0.01 {
            u.yaw = u.pos.aim(aim)
        }
        u.condition.casting = t + ticks(d.seconds);
        u.swing = 0;
        tide::forewarn(self, r, m, i, d.key);
    }
    fn play(&mut self, r: &Rules, m: &mut Performer, i: usize, d: &Deed) {
        let t = self.s.seconds(m.start);
        let water = matches!(d.key, Move::Slam | Move::Walls | Move::Depths | Move::Eddy | Move::Mend);
        if t < d.lock
            && let Some(&j) = self.near.index_of(&m.mark)
            && self.s.units[j].alive()
        {
            m.aim = self.s.units[j].pos;
            if !water {
                let u = &mut self.s.units[i];
                let turn = u.pos.aim(m.aim) - u.yaw;
                u.yaw += math::atan2(math::sin(turn), math::cos(turn)) * (DT * 7.).min(1.)
            }
        }
        self.s.units[i].prev = self.s.units[i].pos;
        self.s.units[i].condition.casting = m.start + ticks(d.seconds);
        if d.key == Move::Shear {
            tide::rush(self, r, m, i, t)
        }
        for &(at, index) in &d.sound {
            if at > t - DT && at <= t {
                self.s.emit(crate::events::Event::Water { p: self.s.units[i].pos, index })
            }
        }
        while m.beats < d.hits.len() && t >= d.hits[m.beats] {
            tide::beat(self, r, m, i, d, m.beats);
            m.beats += 1
        }
        if t >= d.seconds {
            m.act = None;
            m.thrown = false;
            let now = self.s.step;
            let u = &self.s.units[i];
            // The next ordinary blow keeps the pace of the row. A skill leaves a short breath.
            m.rest = now
                + if matches!(d.key, Move::Blow | Move::Left) {
                    ticks((r.units[u.k].rate - d.seconds).max(0.05))
                } else {
                    ticks(REST)
                };
        }
    }
    /// Blows on the veil leave dents. A broken or spent one comes down as water.
    fn tend_veil(&mut self, r: &Rules, m: &mut Performer, i: usize) {
        if m.veil_end == 0 {
            return;
        }
        let t = self.s.step;
        let u = self.s.units[i];
        if u.condition.guard < m.guard {
            m.guard = u.condition.guard;
            let from = self.foes_near(r, u.seat, u.pos, 14.).first().map_or(u.yaw, |q| u.pos.aim(q.p));
            if m.dents.len() >= DENTS {
                m.dents.remove(0);
            }
            m.dents.push((from, t));
            self.s.sound(r, "court:dent", u.pos);
            self.s.splash(Drip::Block, u.pos, 2., 1., from)
        }
        if u.condition.guard <= 0. || m.veil_end <= t {
            m.veil_end = 0;
            self.s.units[i].condition.guard = 0.;
            let by = self.s.who(&u);
            self.s.cast(Kind::Spill, by, u.pos, u.yaw).loose = true;
        }
    }
}
