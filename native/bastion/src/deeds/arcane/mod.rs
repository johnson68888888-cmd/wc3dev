//! The arcane court: fighters whose blows are spells with beats, and their master, one body in three forms. This file
//! runs a fighter. acts.rs, lord.rs and weaver.rs say what each beat does, realm.rs what lives on by itself.
mod acts;
mod book;
mod lord;
mod realm;
#[cfg(test)]
mod spire_tests;
mod spires;
#[cfg(test)]
mod tests;
mod weaver;
use super::sky::{Force, force};
use super::*;
pub use book::*;
pub use realm::*;
pub use spires::*;

/// Seconds a sign is remembered.
const LIFE: f32 = 8.;

/// An image or a called shape: whose, how strong, and until when.
#[derive(Clone, Copy, Deserialize, Serialize)]
pub struct Ghost {
    pub of: u32,
    pub share: f32,
    pub from: u32,
    pub until: u32,
}
/// Who she was, beside the empress: how many ordinary blows they had a hand in, and when which of them strikes.
#[derive(Clone, Default, Deserialize, Serialize)]
pub struct Trio {
    pub blows: u32,
    pub beats: Vec<(u32, f32)>,
}
#[derive(Clone, Deserialize, Serialize)]
pub struct Mage {
    pub id: u32,
    pub act: Option<Verse>,
    pub t: f32,
    was: f32,
    mark: u32,
    pub aim: P,
    /// Places the running move has settled on.
    pub picks: Vec<f32>,
    cast: u32,
    waits: Vec<f32>,
    rest: f32,
    /// The master's: lights of the passive, the cast that lit the last one, and how many cards she has dealt.
    pub lights: u32,
    lit: u32,
    pub dealt: u32,
    /// Blows an archon's wall has stored, and how often the weaver cast since her last echo.
    store: f32,
    casts: u32,
    shield_end: u32,
    pub ghost: Option<Ghost>,
    /// She has lost enough and turns as soon as her move lets her.
    ripe: bool,
    pub trio: Option<Trio>,
}
#[derive(Clone, Default, Deserialize, Serialize)]
pub struct Realm {
    pub mages: Vec<Mage>,
    pub notes: Vec<Note>,
    pub shots: Vec<Flown>,
    due: Vec<Due>,
    pub strips: Vec<Strip>,
    pub wards: Vec<Ward>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub spires: Vec<Spire>,
    /// When each foe's frost thaws. Layers of embers and of the arbiter's seals, and until when.
    frost: BTreeMap<u32, u32>,
    embers: BTreeMap<u32, (u32, u32)>,
    seals: BTreeMap<u32, (u32, u32)>,
    /// Shields given to friends who were brought home.
    shelter: BTreeMap<u32, u32>,
    serial: u32,
}
impl Realm {
    pub fn fresh(&self) -> bool {
        self.serial == 0 && self.mages.is_empty() && self.spires.is_empty()
    }
    fn idle(&self) -> bool {
        self.mages.is_empty()
            && self.notes.is_empty()
            && self.shots.is_empty()
            && self.due.is_empty()
            && self.spires.is_empty()
    }
}
/// What the picture needs of one of them at one step.
#[derive(Clone)]
pub struct Stance {
    pub id: u32,
    pub k: UnitKind,
    pub p: P,
    pub prev: P,
    pub yaw: f32,
    pub act: Option<Verse>,
    pub t: f32,
    pub aim: P,
    pub picks: Vec<f32>,
    pub lights: u32,
    pub dealt: u32,
    /// Seconds an image has been there, and has left.
    pub ghost: Option<(f32, f32)>,
    pub trio: Option<Trio>,
    pub shielded: bool,
    pub row: [f32; 16],
    /// Seconds since it fell, below 0 while it lives.
    pub fell: f32,
}
impl Stance {
    /// Whether she is not drawn with her kind: nobody sees her, or two shapes of her share one place.
    pub fn apart(&self) -> bool {
        match self.act {
            _ if self.fell >= 0. => false,
            Some(Verse::Flash) => (moment::GONE..moment::BACK).contains(&self.t),
            Some(act) => act.turning(),
            None => false,
        }
    }
}
#[derive(Clone, Default)]
pub struct Stage {
    pub stances: Vec<Stance>,
    pub notes: Vec<Note>,
    pub shots: Vec<Flown>,
    pub strips: Vec<Strip>,
    pub wards: Vec<Ward>,
    pub spires: Vec<Spire>,
    /// Cards that lie face down and wait.
    pub traps: Vec<P>,
    /// Bodies a sign hangs on: x, height above the ground, z.
    pub bodies: BTreeMap<u32, [f32; 3]>,
    /// Who carries frost, and who the arbiter's seals: place, height, how wide, how many.
    pub frost: Vec<(P, f32, f32)>,
    pub seals: Vec<(P, f32, f32, u32)>,
    /// Who carries embers: place, height, how many.
    pub embers: Vec<(P, f32, u32)>,
}
impl Stage {
    pub fn quiet(&self) -> bool {
        self.stances.is_empty()
            && self.notes.is_empty()
            && self.shots.is_empty()
            && self.strips.is_empty()
            && self.spires.is_empty()
    }
}
impl Mage {
    fn new(id: u32, kin: &Kin) -> Self {
        Self {
            id,
            act: None,
            t: 0.,
            was: 0.,
            mark: 0,
            aim: P(0., 0.),
            picks: vec![],
            cast: 0,
            waits: first(kin),
            rest: 0.,
            lights: 0,
            lit: 0,
            dealt: 0,
            store: 0.,
            casts: 0,
            shield_end: 0,
            ghost: None,
            ripe: false,
            trio: None,
        }
    }
    fn begin(&mut self, act: Verse) {
        self.act = Some(act);
        self.t = 0.;
        self.was = 0.;
        self.picks.clear()
    }
    fn passed(&self, at: f32) -> bool {
        self.was < at && self.t >= at
    }
}
/// The greater a move, the later it comes for the first time.
fn first(kin: &Kin) -> Vec<f32> {
    (0..kin.moves.len()).map(|k| if k > 0 { 1.5 + k as f32 * 1.7 } else { 0. }).collect()
}
/// The point `a` metres ahead of it and `b` to its right.
fn spot(u: &Body, a: f32, b: f32) -> P {
    super::tide::ahead(u.pos, u.yaw, a, b)
}
/// The same with its height above the ground.
fn hand(u: &Body, a: f32, up: f32, b: f32) -> [f32; 3] {
    let p = spot(u, a, b);
    [p.0, up, p.1]
}
impl State {
    pub(super) fn mage_pose(&self, r: &Rules, u: &Body) -> Option<(f32, f32)> {
        let m = self.realm.mages.iter().find(|m| m.id == u.id)?;
        let c = r.arcane.mage(u.k)?.clip(m.act?);
        let at = |t: f32| c.base + (c.frames - 1.) * (t / c.seconds).clamp(0., 1.);
        Some((at(m.t), at(m.t) - at(m.was.min(m.t))))
    }
    pub(super) fn court(&self, r: &Rules, out: &mut Stage) {
        let w = &self.realm;
        let lit = |p: P| self.visible(p);
        out.notes.clear();
        out.notes.extend(w.notes.iter().filter(|n| lit(n.p)).cloned());
        out.shots.clear();
        out.shots.extend(w.shots.iter().filter(|s| lit(P(s.p[0], s.p[2]))).cloned());
        out.strips.clear();
        out.strips.extend(w.strips.iter().filter(|s| lit(s.p)).cloned());
        out.traps.clear();
        out.traps.extend(w.due.iter().filter(|d| d.deed == Fate::TrapWait).map(|d| d.p));
        out.wards.clear();
        out.wards.extend(w.wards.iter().filter(|s| lit(s.p)));
        out.spires.clear();
        out.spires.extend(w.spires.iter().filter(|s| lit(s.p)).cloned());
        out.bodies.clear();
        out.frost.clear();
        out.seals.clear();
        out.embers.clear();
        out.stances.clear();
        if w.fresh() {
            return;
        }
        let mut wanted: BTreeSet<u32> = BTreeSet::new();
        for n in &out.notes {
            match n.kind {
                Sign::Cage => wanted.extend(n.path.first().map(|k| *k as u32)),
                Sign::Sprung => wanted.extend(n.path.as_chunks::<4>().0.iter().map(|q| q[3] as u32)),
                Sign::Ray | Sign::Hymn => wanted.extend(n.path.get(3).map(|k| *k as u32)),
                _ => {}
            }
        }
        for u in self.units.iter().filter(|u| lit(u.pos)) {
            let d = &r.units[u.k];
            if u.alive() && wanted.contains(&u.id) {
                out.bodies.insert(u.id, [u.pos.0, d.height * 0.5, u.pos.1]);
            }
            if u.alive() && self.frosted(u.id) {
                out.frost.push((u.pos, d.height, d.body))
            }
            if let Some((n, until)) = w.seals.get(&u.id)
                && u.alive()
                && *until > self.step
            {
                out.seals.push((u.pos, d.height, d.body, *n))
            }
            if let Some((n, until)) = w.embers.get(&u.id)
                && u.alive()
                && *until > self.step
            {
                out.embers.push((u.pos, d.height, *n))
            }
            if r.arcane.mage(u.k).is_none() {
                continue;
            }
            let m = w.mages.iter().find(|m| m.id == u.id);
            out.stances.push(Stance {
                id: u.id,
                k: u.k,
                p: u.pos,
                prev: u.prev,
                yaw: u.yaw,
                act: m.and_then(|m| m.act),
                t: m.map_or(0., |m| m.t),
                aim: m.map_or(u.pos, |m| m.aim),
                picks: m.map_or(vec![], |m| m.picks.clone()),
                lights: m.map_or(0, |m| m.lights),
                dealt: m.map_or(0, |m| m.dealt),
                ghost: m
                    .and_then(|m| m.ghost)
                    .map(|g| (self.seconds(g.from), (g.until - self.step.min(g.until)) as f32 * DT)),
                trio: m.and_then(|m| m.trio.clone()),
                shielded: m.is_some_and(|m| m.shield_end > self.step) && u.condition.guard > 0.,
                row: [0.; 16],
                fell: if u.alive() { -1. } else { u.age as f32 * DT },
            })
        }
    }
}
impl Sim {
    pub(super) fn assemble_court(&mut self, r: &Rules) {
        for u in self.s.units.iter_mut().filter(|u| u.alive()) {
            let Some(kin) = r.arcane.mage(u.k) else { continue };
            if !self.s.realm.mages.iter().any(|m| m.id == u.id) {
                u.condition.second = kin.unit == u.k && matches!(kin.id, Id::Witch | Id::Goddess);
                self.s.realm.mages.push(Mage::new(u.id, kin))
            }
        }
    }
    pub(super) fn step_court(&mut self, r: &Rules) {
        self.raise_spires(r);
        if self.s.realm.idle() {
            return;
        }
        self.cover();
        let mut crew = std::mem::take(&mut self.s.realm.mages);
        crew.retain_mut(|m| {
            let Some(&i) = self.near.index_of(&m.id) else { return false };
            if !self.s.units[i].alive() {
                self.void_of(m.id);
                return false;
            }
            self.conduct(r, m, i);
            true
        });
        // Whoever is called during the step takes his first one in the next.
        crew.append(&mut self.s.realm.mages);
        self.s.realm.mages = crew;
        self.fade_ghosts(r);
        self.step_spires(r);
        self.fly_arcane(r);
        self.run_due(r);
        self.burn(r);
        let now = self.s.step;
        let w = &mut self.s.realm;
        w.notes.retain(|n| ((now - n.at) as f32) * DT < LIFE);
        w.frost.retain(|_, t| *t > now);
        w.embers.retain(|_, l| l.1 > now);
        w.seals.retain(|_, l| l.1 > now);
        let over: Vec<u32> = w.shelter.iter().filter(|s| *s.1 <= now).map(|s| *s.0).collect();
        for id in over {
            self.s.realm.shelter.remove(&id);
            if let Some(&i) = self.near.index_of(&id) {
                self.s.units[i].condition.guard = 0.
            }
        }
    }
    /// Nothing a fallen caster began still lands.
    fn void_of(&mut self, who: u32) {
        let w = &mut self.s.realm;
        w.shots.retain(|s| s.by_whom() != who);
        w.due.retain(|d| d.h.by.id != who);
        w.strips.retain(|s| s.of() != who)
    }
    fn conduct(&mut self, r: &Rules, m: &mut Mage, i: usize) {
        let now = self.s.step;
        let u = self.s.units[i];
        let Some(kin) = r.arcane.mage(u.k) else { return };
        m.rest -= DT;
        for w in &mut m.waits {
            *w -= DT
        }
        if u.asleep {
            return self.lull_mage(r, m, i);
        }
        let turning = m.act.is_some_and(Verse::turning);
        let great = m.act.is_some_and(|a| kin.great(a));
        self.ripen(m, kin, i);
        let guard = &mut self.s.units[i].condition.guard;
        if turning || m.ripe {
            *guard = 1e9
        } else if *guard > 1e8 || m.shield_end <= now && !self.s.realm.shelter.contains_key(&m.id) {
            *guard = 0.
        }
        if m.ripe && !great && !turning {
            return self.turn_form(r, m, i);
        }
        if u.stun > now || u.rise > now {
            if !great && !turning && !kin.lord() {
                if m.act.take().is_some() {
                    self.s.units[i].condition.casting = 0
                }
                return;
            }
            self.s.units[i].stun = 0
        }
        if kin.id == Id::Empress && m.trio.is_none() && !turning {
            self.accompany(r, m, i)
        }
        if m.act.is_some() {
            return self.recite(r, kin, m, i);
        }
        if u.goal.is_some() {
            return;
        }
        if self.lab.as_ref().is_some_and(|l| kin.lord() && l.slot() == Some(kin.moves.len() - 1)) {
            // The exhibit shows her changes one after another, and begins anew.
            if m.rest <= 0. {
                self.practise_turn(r, m, i)
            }
            return;
        }
        if kin.id == Id::Witch {
            self.slip_away(r, m, i)
        }
        self.choose_verse(r, kin, m, i)
    }
    /// The move it makes now, the greatest first; or it stands and faces its foe.
    fn choose_verse(&mut self, r: &Rules, kin: &Kin, m: &mut Mage, i: usize) {
        let u = self.s.units[i];
        let far = kin.moves.iter().map(|w| w.cast).fold(0., f32::max);
        let near = self.foes_near(r, u.seat, u.pos, far + kin.body);
        let foe = near.iter().find(|q| q.id == u.victim).or(near.first()).copied();
        let gap = foe.map_or(1e9, |q| math::sqrt(q.p.dist2(u.pos)) - kin.body - q.r);
        if m.rest <= 0. {
            for (k, w) in kin.moves.iter().enumerate().rev() {
                let asked = self.lab.as_ref().map_or(m.waits[k] <= 0., |l| {
                    if m.ghost.is_some() { k == 0 } else { l.slot() == k.checked_sub(1) && (k > 0 || l.blows()) }
                });
                // An image has her ordinary blow only.
                if !asked || m.ghost.is_some() && kin.id == Id::Weaver && k > 0 {
                    continue;
                }
                let friend = match (kin.id, w.act) {
                    (Id::Dawn, act) => {
                        Some(self.wounded(r, &u, 12.).get(usize::from(act == Verse::Skill)).map(|q| q.p))
                    }
                    (Id::Weaver, Verse::Ultimate) => {
                        Some((!self.strays(r, m, &u).is_empty()).then(|| spot(&u, 9., 0.)))
                    }
                    _ => None,
                };
                let aim = match (friend, foe) {
                    (Some(None), _) => continue,
                    (Some(Some(p)), _) => {
                        m.mark = 0;
                        p
                    }
                    (None, Some(q)) if gap < w.cast => {
                        m.mark = q.id;
                        if w.great { self.thickest(r, &u, q, w.cast + kin.body + 4.) } else { q.p }
                    }
                    _ => continue,
                };
                m.aim = aim;
                m.waits[k] = w.wait;
                m.begin(w.act);
                self.s.realm.serial += 1;
                m.cast = self.s.realm.serial;
                self.followed(kin, m, w.act);
                let u = &mut self.s.units[i];
                u.condition.casting = self.s.step + ticks(kin.clip(w.act).seconds);
                u.swing = 0;
                return;
            }
        }
        if let Some(q) = foe
            && gap <= kin.moves[0].cast * 0.8
        {
            self.s.units[i].condition.casting = self.s.step + 1;
            self.face(i, q.p, 1.)
        }
    }
    /// The heart of the thickest crowd in reach: a great move is not spent on whoever stands in front.
    fn thickest(&self, r: &Rules, u: &Body, q: Foe, reach: f32) -> P {
        let mut all = self.foes_near(r, u.seat, u.pos, reach);
        all.truncate(80);
        let (mut best, mut most) = (q.p, 0);
        for p in &all {
            let own: Vec<P> = all.iter().filter(|e| e.p.dist2(p.p) < 25.).map(|e| e.p).collect();
            if own.len() > most {
                most = own.len();
                let n = most as f32;
                best = P(own.iter().map(|p| p.0).sum::<f32>() / n, own.iter().map(|p| p.1).sum::<f32>() / n)
            }
        }
        best
    }
    /// One step of the move it is in.
    fn recite(&mut self, r: &Rules, kin: &Kin, m: &mut Mage, i: usize) {
        let act = m.act.unwrap();
        let c = kin.clip(act);
        m.was = m.t;
        m.t += DT;
        self.s.units[i].prev = self.s.units[i].pos;
        self.s.units[i].condition.casting = self.s.step + 2;
        let left = c.hits.first().copied().unwrap_or(0.) - m.t;
        let mark = self.near.index_of(&m.mark).map(|&j| self.s.units[j]).filter(|q| q.alive());
        if let Some(q) = mark
            && !kin.great(act)
        {
            if left > 0.1 {
                m.aim = q.pos;
                self.face(i, q.pos, 1.3)
            }
        } else if left > 0. && !act.turning() {
            self.face(i, m.aim, 1.)
        }
        self.sustain(r, kin, m, i, act);
        for &(at, index) in &c.sound {
            if m.passed(at) {
                self.s.emit(crate::events::Event::Arcane { p: self.s.units[i].pos, index })
            }
        }
        for (k, &h) in c.hits.iter().enumerate() {
            if m.passed(h) {
                self.beat_of(r, kin, m, i, act, k)
            }
        }
        if m.t < c.seconds {
            return;
        }
        if act == Verse::Change {
            return self.become_next(r, m, i);
        }
        m.act = None;
        m.rest = if self.lab.is_some() { 0.45 } else { kin.rest };
        self.s.units[i].condition.casting = self.s.step
    }
    /// How hard `m` strikes: an image only with its share.
    fn hand_of(&self, r: &Rules, m: &Mage, u: &Body) -> Hand {
        let by = self.s.who(u);
        Hand { by, cast: m.cast, dmg: self.swing(r, by) * m.ghost.map_or(1., |g| g.share) }
    }
    /// Lands everything that has fallen due, in the order it was called for.
    fn run_due(&mut self, r: &Rules) {
        let now = self.s.step;
        let all = std::mem::take(&mut self.s.realm.due);
        let (ripe, rest): (Vec<_>, Vec<_>) = all.into_iter().partition(|d| d.at() <= now);
        self.s.realm.due = rest;
        for d in ripe {
            self.come_to_pass(r, &d)
        }
    }
    fn come_to_pass(&mut self, r: &Rules, d: &Due) {
        match d.deed {
            Fate::Replay => self.replay_pair(r, d),
            Fate::Echo => self.echo(r, d),
            Fate::Embers => {
                self.sign(r, Sign::EmberBurst, d.p, 0., 0., d.size, &[]);
                self.blast(r, d.h.by, d.p, d.size, d.h.dmg, force(1.2, 0.))
            }
            _ => self.fulfil(r, d),
        }
    }
}
