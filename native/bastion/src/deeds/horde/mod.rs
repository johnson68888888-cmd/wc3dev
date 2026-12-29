//! The horde camp: troops and elites with a plain blow and skills that dive, burrow, sew, drag and wail. This file runs
//! one of them. blows.rs says whom a contact strikes and what it leaves behind, show/horde how it looks.
mod blows;
mod book;
mod crowd;
#[cfg(test)]
mod crowd_tests;
#[cfg(test)]
mod father_tests;
#[cfg(test)]
mod helper_tests;
mod king;
#[cfg(test)]
mod king_tests;
mod lords;
#[cfg(test)]
mod lords_tests;
#[cfg(test)]
mod tests;
use super::*;
use crate::events::Event;
pub use blows::{After, Left, Mark};
pub use book::*;
pub use crowd::{Crowd, Rabble, Scar, Trace};
pub use king::Wound;

/// An attacker is not carried nearer than its reach less this.
const SLACK: f32 = 0.15;
/// Radius of an ordinary body. What a greater one has beyond it adds to every reach.
pub(crate) const PLAIN: f32 = 0.34;
/// Breath between two rounds in the laboratory.
const PAUSE: f32 = 1.;

#[derive(Clone, Deserialize, Serialize)]
pub struct Raider {
    pub id: u32,
    /// Index of the move it is in.
    pub act: Option<usize>,
    /// Seconds into the move, and a step ago: a contact falls due between the two.
    pub t: f32,
    was: f32,
    ready: Vec<u32>,
    /// How far ahead the blow lands.
    pub reach: f32,
    /// The ground a rush crosses.
    pub leap: P,
    struck: BTreeSet<(u32, u32)>,
    /// Moves that hit, and what they laid on each victim.
    #[serde(default)]
    count: u32,
    #[serde(default)]
    stacks: BTreeMap<u32, lords::Stack>,
    #[serde(default, skip_serializing_if = "king::Rage::calm")]
    pub rage: king::Rage,
    /// Who stood where when the father stopped his clock, and how whole he was himself.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    past: Vec<(u32, P)>,
    #[serde(default, skip_serializing_if = "nil")]
    whole: f32,
}
/// The last cry of a siren: where, and when.
#[derive(Clone, Copy, Deserialize, Serialize)]
pub struct Cried {
    pub p: P,
    pub at: u32,
}
/// A lament of the father or a blow of the king that came down: which, where, how he stood to it, and when.
#[derive(Clone, Copy, Deserialize, Serialize)]
pub struct Verse {
    pub n: usize,
    pub p: P,
    pub yaw: f32,
    pub reach: f32,
    pub at: u32,
    /// The king's: `n` is one of `king::Scar`.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub king: bool,
}
#[derive(Clone, Default, Deserialize, Serialize)]
pub struct Band {
    pub raiders: Vec<Raider>,
    pub after: Vec<After>,
    pub cries: Vec<Cried>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub verses: Vec<Verse>,
    marks: BTreeMap<u32, Mark>,
    #[serde(default)]
    pub rabble: Rabble,
}
impl Band {
    /// Metres that whoever `id` is about to send back has walked by now, for the test map.
    pub fn astray(&self, id: u32) -> Option<f32> {
        let m = self.raiders.iter().find(|m| m.id == id && !m.past.is_empty())?;
        Some(1.7 * (m.t - 0.5).clamp(0., 1.6))
    }
    pub fn fresh(&self) -> bool {
        self.raiders.is_empty()
            && self.after.is_empty()
            && self.cries.is_empty()
            && self.verses.is_empty()
            && self.marks.is_empty()
            && self.rabble.fresh()
    }
    pub fn mark(&self, id: u32) -> Option<&Mark> {
        self.marks.get(&id)
    }
    /// Whether it is a witch, who calls the dead.
    pub fn summons(&self, id: u32) -> bool {
        self.rabble.summons(id)
    }
    /// Whether the next round of this one begins with the coming step.
    pub fn rested(&self, id: u32, t: u32) -> bool {
        self.raiders.iter().any(|m| m.id == id && m.act.is_none() && m.ready.iter().max() == Some(&(t + 1)))
    }
    pub fn hushed(&self, id: u32, t: u32) -> bool {
        self.mark(id).is_some_and(|m| m.hush > t)
    }
    /// Armour broken off this body.
    pub fn broken(&self, id: u32, t: u32) -> f32 {
        self.mark(id).filter(|m| m.sunder > t).map_or(0., |m| m.broken)
    }
}
/// Somebody a leader has before him: where, how high off the ground, and whether threads hold him.
#[derive(Clone, Copy)]
pub struct Prey {
    pub p: P,
    pub lift: f32,
    pub hung: bool,
}
/// Seconds a victim is drawn up into the net.
const HOIST: f32 = 0.92;
/// What the picture needs of one of them at one step.
#[derive(Clone)]
pub struct Stance {
    pub id: u32,
    pub k: UnitKind,
    pub p: P,
    pub prev: P,
    pub yaw: f32,
    pub act: Option<usize>,
    pub t: f32,
    pub reach: f32,
    pub leap: P,
    pub walks: bool,
    /// Share of its stride, and what it gained since the last step.
    pub stride: (f32, f32),
    /// Share of its life that is gone.
    pub wound: f32,
    /// How far the king's rage has come, 1..3.
    pub stage: u32,
    /// Seconds since it fell, below 0 while it lives.
    pub fell: f32,
    /// Whom the great moves of a leader reach for.
    pub prey: Vec<Prey>,
    /// Where they are whom the father sends back, and where to.
    pub past: Vec<(P, P)>,
    /// The same row the picture of the body is drawn from.
    pub row: [f32; 16],
}
#[derive(Clone, Default)]
pub struct Stage {
    pub stances: Vec<Stance>,
    pub after: Vec<After>,
    pub cries: Vec<Cried>,
    pub verses: Vec<Verse>,
    pub scars: Vec<Scar>,
}
impl Stage {
    pub fn quiet(&self) -> bool {
        self.stances.is_empty()
            && self.after.is_empty()
            && self.cries.is_empty()
            && self.verses.is_empty()
            && self.scars.is_empty()
    }
}
fn nil(v: &f32) -> bool {
    *v == 0.
}
impl Raider {
    fn new(id: u32) -> Self {
        Self {
            id,
            act: None,
            t: 0.,
            was: 0.,
            ready: vec![],
            reach: 0.,
            leap: P(0., 0.),
            struck: BTreeSet::new(),
            count: 0,
            stacks: BTreeMap::new(),
            rage: king::Rage::default(),
            past: vec![],
            whole: 0.,
        }
    }
}
impl State {
    fn in_move(&self, r: &Rules, u: &Body) -> Option<(&Raider, usize)> {
        r.legion.kin(u.k)?;
        let m = &self.band.raiders[place(&self.band.raiders, u.id, |m| m.id)?];
        Some((m, m.act?))
    }
    pub(super) fn raid_pose(&self, r: &Rules, u: &Body) -> Option<(f32, f32)> {
        let (m, n) = self.in_move(r, u)?;
        let kin = r.legion.kin(u.k)?;
        let d = &kin.moves[n];
        // What still seeps out of the ground when the move is over does not hold the body.
        (m.t <= d.seconds).then(|| {
            let (now, was) = (kin.pose(d, m.t), kin.pose(d, m.was));
            // A new round of the clip begins with the pose the last one ended in.
            (now, if d.cycle > 0. && now < was { now - kin.pose(d, 0.) } else { now - was })
        })
    }
    /// Metres off the ground, and a step ago.
    pub fn raid_lift(&self, r: &Rules, u: &Body) -> Option<(f32, f32)> {
        if let Some(m) = self.band.mark(u.id).filter(|m| m.hung(self.step)) {
            return Some((m.height(self.step, u.id), m.height(self.step.saturating_sub(1), u.id)));
        }
        let (m, n) = self.in_move(r, u)?;
        let d = &r.legion.kin(u.k)?.moves[n];
        (!d.lift.is_empty()).then(|| (d.height(m.t), d.height(m.was)))
    }
    pub(super) fn camp(&self, r: &Rules, out: &mut Stage) {
        let lit = |p: P| self.visible(p);
        out.after.clear();
        out.after.extend(self.band.after.iter().filter(|a| lit(a.p)));
        out.cries.clear();
        out.cries.extend(self.band.cries.iter().filter(|c| lit(c.p)));
        out.verses.clear();
        out.verses.extend(self.band.verses.iter().filter(|v| lit(v.p)));
        out.scars.clear();
        out.scars.extend(self.band.rabble.scars.iter().filter(|s| lit(s.p)));
        out.stances.clear();
        for u in self.units.iter().filter(|u| r.legion.kin(u.k).is_some() && lit(u.pos)) {
            let m = place(&self.band.raiders, u.id, |m| m.id).map(|i| &self.band.raiders[i]);
            let gone = math::sqrt(u.prev.dist2(u.pos));
            out.stances.push(Stance {
                id: u.id,
                k: u.k,
                p: u.pos,
                prev: u.prev,
                yaw: u.yaw,
                act: m.and_then(|m| m.act),
                t: m.map_or(0., |m| m.t),
                reach: m.map_or(0., |m| m.reach),
                leap: m.map_or(P(0., 0.), |m| m.leap),
                walks: gone > 0.003,
                stride: (u.phase, gone / r.units[u.k].stride),
                wound: 1. - (u.hp / u.max).clamp(0., 1.),
                stage: m.map_or(1, |m| m.rage.stage),
                fell: if u.alive() { -1. } else { u.age as f32 * DT },
                prey: m.filter(|m| m.act.is_some()).map_or(vec![], |_| self.prey(r, u)),
                past: m.map_or(vec![], |m| self.sent_back(m)),
                row: [0.; 16],
            })
        }
    }
}
impl State {
    fn sent_back(&self, m: &Raider) -> Vec<(P, P)> {
        let now = |id: u32| self.units.iter().find(|u| u.id == id && u.alive()).map(|u| u.pos);
        m.past.iter().take(24).filter_map(|&(id, then)| Some((now(id)?, then))).collect()
    }
    /// Up to eight enemies on the ground before a leader, the nearest ones to begin with.
    fn prey(&self, r: &Rules, u: &Body) -> Vec<Prey> {
        if r.legion.kin(u.k).is_none_or(|k| k.creed.is_none()) {
            return vec![];
        }
        let (sin, cos) = (math::sin(u.yaw), math::cos(u.yaw));
        let before = |q: &Body| {
            let (dx, dz) = (q.pos.0 - u.pos.0, q.pos.1 - u.pos.1);
            let (x, z) = (dx * sin + dz * cos, dz * sin - dx * cos);
            x > 0. && x < 15. && z.abs() < 5.
        };
        let foe = |q: &&Body| q.alive() && self.teams.hostile(u.seat, q.seat) && before(q);
        let held = |q: &Body| {
            let m = self.band.mark(q.id).filter(|m| m.hung(self.step));
            Prey { p: q.pos, lift: m.map_or(0., |m| m.height(self.step, q.id)), hung: m.is_some() }
        };
        let mut out: Vec<Prey> = self.units.iter().filter(foe).map(held).collect();
        out.sort_by(|a, b| a.p.dist2(u.pos).total_cmp(&b.p.dist2(u.pos)));
        out.truncate(8);
        out
    }
}
impl Sim {
    pub(super) fn assemble_band(&mut self, r: &Rules) {
        for u in self.s.units.iter().filter(|u| u.alive() && r.legion.kin(u.k).is_some()) {
            if place(&self.s.band.raiders, u.id, |m| m.id).is_none() {
                self.s.band.raiders.push(Raider::new(u.id))
            }
        }
    }
    pub(super) fn step_band(&mut self, r: &Rules) {
        self.step_rabble(r);
        if self.s.band.fresh() {
            return;
        }
        let mut crew = std::mem::take(&mut self.s.band.raiders);
        crew.retain_mut(|m| {
            // The dead are no longer among the near ones.
            let i = self.near.index_of(&m.id).copied().or_else(|| self.s.units.iter().position(|u| u.id == m.id));
            let Some(i) = i else { return false };
            let u = self.s.units[i];
            let kin = r.legion.kin(u.k);
            if !u.alive() {
                if kin.is_some_and(|k| k.id == "E06") {
                    self.last_cry(r, &u)
                }
                return false;
            }
            if let Some(creed) = kin.and_then(|k| k.creed.as_ref()) {
                self.fester(r, creed, m, self.s.who(&u))
            }
            self.raid(r, m, i);
            true
        });
        self.s.band.raiders = crew;
        self.fall_due(r);
        self.tend_marks(r)
    }
    fn raid(&mut self, r: &Rules, m: &mut Raider, i: usize) {
        let now = self.s.step;
        let u = self.s.units[i];
        let Some(kin) = r.legion.kin(u.k) else { return };
        if u.asleep {
            return;
        }
        let me = &mut self.s.units[i];
        // It never strikes the common blow of the crowd or of a soldier.
        (me.windup, me.swing) = (0, 0);
        if kin.id == "E02" {
            me.hide = r.legion.passive.hide * (1. - u.hp / u.max)
        }
        if self.s.teams.guided(u.seat) {
            self.s.units[i].cool = now + 3
        }
        if kin.moves.iter().any(|d| d.chore) && self.toil(r, kin, m, i) {
            return;
        }
        if let Some(reign) = &kin.reign
            && self.rule(kin, reign, m, i)
        {
            return;
        }
        if let Some(n) = m.act {
            // A daze breaks a plain blow, never a skill.
            if n == 0 && (u.stun > now || u.rise > now) {
                m.act = None;
                self.s.units[i].condition.casting = 0;
                return;
            }
            return self.swing_on(r, kin, m, i, n);
        }
        if u.goal.is_some() || u.stun > now || u.rise > now {
            return;
        }
        if let Some((n, p, wide)) = self.opening(r, kin, m, &u) {
            self.set_out(kin, m, i, n, p, wide)
        }
    }
    /// What a helper does with nobody near. True while it is at it.
    fn toil(&mut self, r: &Rules, kin: &Kin, m: &mut Raider, i: usize) -> bool {
        let (now, u) = (self.s.step, self.s.units[i]);
        let at = m.act.filter(|n| kin.moves[*n].chore);
        let asked = self.lab.as_ref().and_then(|l| l.slot()).map(|n| n + 1);
        if !self.staged() && (u.goal.is_some() || u.victim != 0 || u.stun > now || u.rise > now) {
            if at.is_some() {
                m.act = None;
                self.s.units[i].condition.casting = 0
            }
            m.ready.clear();
            return false;
        }
        if let Some(n) = at {
            self.swing_on(r, kin, m, i, n);
            return true;
        }
        if m.act.is_some() {
            return false;
        }
        let Some(n) = kin.moves.iter().enumerate().position(|(n, d)| match self.lab {
            Some(_) => d.chore && asked == Some(n),
            None => d.every > 0.,
        }) else {
            return false;
        };
        if m.ready.is_empty() {
            m.ready = vec![now; kin.moves.len()];
            m.ready[n] = now + ticks(kin.moves[n].first)
        }
        if m.ready[n] > now {
            return false;
        }
        self.set_out(kin, m, i, n, u.pos.along(u.yaw, 1.), 0.);
        m.ready[n] = now + ticks(kin.moves[n].every);
        true
    }
    /// The move it makes now, where, and how far its victim's hide lies beyond that of an ordinary body.
    fn opening(&self, r: &Rules, kin: &Kin, m: &Raider, u: &Body) -> Option<(usize, P, f32)> {
        let mut near = self.foes_near(r, u.seat, u.pos, kin.sight + 0.05);
        near.retain(|q| !self.near.cloaked.contains(&q.id));
        let far = |p: P| math::sqrt(p.dist2(u.pos));
        let Some(foe) = near.iter().find(|q| q.id == u.victim).or(near.first()).copied() else {
            let id = self.field.site_near(u.seat, u.pos, kin.range);
            let b = self.s.sites.iter().find(|b| b.id == id && id != 0)?;
            let p = b.edge(r, u.pos);
            return self.choose(kin, m, far(p), 0., false).map(|n| (n, p, 0.));
        };
        let wide = |q: &Foe| (q.r - PLAIN).max(0.);
        // The king tears down the wall he stands at while his next victim is out of reach.
        let wall = || {
            let id = kin.reign.as_ref().map_or(0, |_| self.field.site_near(u.seat, u.pos, kin.range));
            let p = self.s.sites.iter().find(|b| b.id == id && id != 0)?.edge(r, u.pos);
            self.choose(kin, m, far(p), 0., false).map(|n| (n, p, 0.))
        };
        let n = self.choose(kin, m, far(foe.p), wide(&foe), true).or_else(|| {
            // The one it hunts is still out of reach. Whoever stands in the way is struck.
            let q = near.first().filter(|q| q.id != foe.id)?;
            self.choose(kin, m, far(q.p), wide(q), true)
        });
        let Some(n) = n else { return wall() };
        let d = &kin.moves[n];
        let reach = d.range.unwrap_or(kin.range);
        let fits = |q: &&Foe| far(q.p) - wide(q) - 0.05 <= reach;
        let to = if d.pick {
            near.iter().rev().find(fits)
        } else {
            near.iter().find(|q| q.id == foe.id && fits(q)).or(near.first())
        }?;
        Some((n, to.p, wide(to)))
    }
    /// The last skill that is ready and whose distance fits, or else the plain blow.
    fn choose(&self, kin: &Kin, m: &Raider, d: f32, wide: f32, alive: bool) -> Option<usize> {
        let off = (d - wide - 0.05).max(0.);
        if !kin.order.is_empty() && !self.staged() {
            // A building only ever gets the plain one.
            let n = if alive { kin.order[m.count as usize % kin.order.len()] } else { 0 };
            return (off <= kin.range).then_some(n);
        }
        (0..kin.moves.len()).rev().find(|&n| {
            let q = &kin.moves[n];
            if q.chore || !self.staged() && !m.rage.allows(kin, n) {
                return false;
            }
            let ready = m.ready.get(n).is_none_or(|t| *t <= self.s.step);
            let asked = self
                .lab
                .as_ref()
                .is_none_or(|l| if l.blows() { n == 0 } else { l.slot() == Some(n - n.min(1)) && n > 0 });
            ready && asked && (alive || !q.troops) && off <= q.range.unwrap_or(kin.range) && off >= q.near
        })
    }

    fn set_out(&mut self, kin: &Kin, m: &mut Raider, i: usize, n: usize, p: P, wide: f32) {
        let now = self.s.step;
        let d = &kin.moves[n];
        m.act = Some(n);
        (m.t, m.was) = (0., 0.);
        m.struck.clear();
        m.past.clear();
        m.whole = 0.;
        m.ready.resize(kin.moves.len(), 0);
        m.ready[n] = now + ticks(d.cd);
        m.count += u32::from(!kin.order.is_empty());
        let u = &mut self.s.units[i];
        let far = math::sqrt(u.pos.dist2(p));
        if far > 0.01 {
            u.yaw = u.pos.aim(p) + d.veer
        }
        let go = if d.rush.is_some() { (far - (kin.range - SLACK + wide)).max(0.) } else { 0. };
        let go = if d.dash > 0. { go.min(d.dash) } else { go };
        m.reach = far - go;
        m.leap = P(0., 0.).along(u.yaw, go);
        u.condition.casting = now + 2;
        u.prev = u.pos;
        let at = u.pos;
        for &(_, index, _) in d.sound.iter().filter(|s| s.0 <= 0.) {
            self.s.emit(Event::Horde { p: at, index })
        }
    }
    /// Its mark may walk on while it sings: the verse goes with whoever stands nearest to where it was.
    fn follow(&mut self, r: &Rules, m: &mut Raider, i: usize) {
        let u = self.s.units[i];
        let near = self.foes_near(r, u.seat, u.pos.along(u.yaw, m.reach), 1.2);
        if let Some(q) = near.iter().find(|q| !self.near.cloaked.contains(&q.id)) {
            self.s.units[i].yaw = u.pos.aim(q.p);
            m.reach = math::sqrt(q.p.dist2(u.pos))
        }
    }
    /// One step of the move it is in the middle of. Its bearing was fixed when it set out.
    fn swing_on(&mut self, r: &Rules, kin: &Kin, m: &mut Raider, i: usize, n: usize) {
        let now = self.s.step;
        let d = &kin.moves[n];
        m.was = m.t;
        m.t += DT;
        let u = &mut self.s.units[i];
        u.prev = u.pos;
        u.condition.casting = now + 2;
        if let Some((from, to)) = d.rush {
            let share = (m.t.min(to) - m.was.max(from)) / (to - from);
            let (q, seat) = (u.pos.offset(m.leap.0 * share, m.leap.1 * share), u.seat);
            if share > 0. && self.field.pass(q, seat) {
                self.s.units[i].pos = q;
                self.near.moved(i, q)
            }
        }
        if d.pace > 0. {
            let u = self.s.units[i];
            let q = u.pos.along(u.yaw, d.pace * DT);
            if self.field.pass(q, u.seat) {
                self.s.units[i].pos = q;
                self.near.moved(i, q)
            }
        }
        if d.follows && m.past.is_empty() && d.events.last().is_some_and(|e| m.t < e.time + DT) {
            self.follow(r, m, i)
        }
        let u = self.s.units[i];
        for &(at, index, lands) in &d.sound {
            if m.was < at && m.t >= at {
                let p = if lands { u.pos.along(u.yaw, m.reach) } else { u.pos };
                self.s.emit(Event::Horde { p, index })
            }
        }
        for e in &d.events {
            if m.was < e.time && m.t >= e.time {
                if d.follows && e.amount > 0. {
                    let p = u.pos.along(u.yaw, m.reach);
                    self.s.band.verses.push(Verse { n, p, yaw: u.yaw, reach: m.reach, at: now, king: false })
                }
                if e.stage > m.rage.stage && !self.staged() {
                    continue;
                }
                self.come_down(r, m, i, e, n == 0)
            }
        }
        if m.t >= d.lasts() {
            m.act = None;
            self.s.units[i].condition.casting = now;
            if self.staged() {
                m.ready[n] = now + ticks(PAUSE)
            }
        }
    }
    /// What a howl, the scent of blood and torn sinews make of its pace.
    pub fn driven(&self, r: &Rules, u: &Body) -> f32 {
        let band = &self.s.band;
        if u.k == UnitKind::KING {
            return self.s.fury(r, u);
        }
        if band.marks.is_empty() {
            return 1.;
        }
        let t = self.s.step;
        let (own, l) = (band.mark(u.id), &r.legion);
        let slow = if own.is_some_and(|m| m.bind > t) { l.ail.bind } else { 1. };
        let howled = if own.is_some_and(|m| m.howled > t) { l.passive.howl.pace } else { 1. };
        let hunts = band.mark(u.victim).is_some_and(|m| m.bleed > t) && l.kin(u.k).is_some_and(|k| k.id == "E04");
        slow * if hunts { howled.max(l.passive.scent) } else { howled }
    }
}
