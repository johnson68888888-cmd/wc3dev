//! Mage state and the court step order.
mod casting;
mod stage;
pub use stage::{Stage, Stance};
mod spells;
pub use spells::*;
mod flight;
pub use flight::*;
mod signs;
pub use signs::*;
mod acts;
mod book;
mod lord;
mod masters;
mod realm;
#[cfg(test)]
mod spire_tests;
mod spires;
mod throne;
mod towers;
pub use towers::*;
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
impl Sim {
    pub(super) fn assemble_court(&mut self, r: &Rules) {
        for u in self.s.units.iter_mut().filter(|u| u.alive()) {
            let Some(kin) = r.arcane.mage(u.k) else { continue };
            if place(&self.s.realm.mages, u.id, |m| m.id).is_none() {
                u.condition.second = matches!(kin.id, Id::Witch | Id::Goddess);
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
                self.sign(r, Sign::EmberBurst, (d.p, 0.), 0., d.size, &[]);
                self.blast(r, d.h.by, d.p, d.size, d.h.dmg, force(1.2, 0.))
            }
            _ => self.fulfil(r, d),
        }
    }
}
