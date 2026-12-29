//! Calamity state and effects that can outlive a move.
mod omens;
pub use omens::*;
mod moves;
mod stage;
pub use stage::*;
pub mod birth;
mod book;
mod crimson;
pub mod eclipse;
mod engine;
pub mod god;
mod matriarch;
mod ossuary;
mod prey;
pub mod retinue;
#[cfg(test)]
mod tests;
mod widow;
use super::*;
use crate::war::{self, Lord, defs::Form};
pub use book::*;
pub use crimson::{lance, puppets, rip, swarm, waltz};
use eclipse::leap;
pub use engine::{pass_at, plates, spikes, spots};
pub use matriarch::{burrow, siphon, spit, sweep};
pub use ossuary::{cage, clap, decree, knell, rake, toll};
pub use prey::*;
pub use widow::{Coffin, pact, shower, summon, swap, talons};

/// Seconds a sign is remembered.
const LIFE: f32 = 9.;

/// Whose blow it is and through which lens. It outlives the form that struck it.
#[derive(Clone, Copy, Deserialize, Serialize)]
pub struct Hand {
    pub id: u32,
    pub seat: SeatId,
    #[serde(with = "crate::kinds::fixed::forms")]
    pub form: usize,
    pub might: f32,
    pub k: f32,
}
/// A blow still to come. One that is `bound` is void once its maker has fallen.
#[derive(Clone, Deserialize, Serialize)]
pub struct Due {
    at: u32,
    pub deed: Fate,
    pub h: Hand,
    pub a: Vec<f32>,
    bound: bool,
}
/// What a calamity keeps in mind between and during its moves.
#[derive(Clone, Default, Deserialize, Serialize)]
pub struct Mind {
    pub id: u32,
    /// When each clip may be used again.
    waits: BTreeMap<usize, u32>,
    /// Meals, lit facets, nails: whatever it counts.
    pub count: u32,
    /// Life it has lost, whatever it has won back since.
    pub lost: f32,
    /// Until when it rages.
    pub until: u32,
    /// Where the running move began or went in, in the world.
    pub gate: P,
    /// Places or victims the running move has settled on.
    pub picks: Vec<f32>,
    /// The running move of the runaway god has both its waves at once.
    pub both: bool,
    /// Steps the clip has run ahead of the clock since the last one.
    skip: u32,
    /// What is left over of such a step.
    spare: f32,
}
/// What a calamity's blows leave on each body: how many, and when the last fell.
pub type Tally = BTreeMap<u32, (u32, u32)>;
fn count(book: &mut Tally, id: u32, now: u32, full: u32, lasts: f32) {
    let own = book.entry(id).or_default();
    let had = if own.1 + ticks(lasts) > now { own.0 } else { 0 };
    *own = ((had + 1).min(full), now)
}
/// Takes a full count off `id`; false when it was not full.
fn spend(book: &mut Tally, id: u32, now: u32, full: u32, lasts: f32) -> bool {
    let broken = book.get(&id).is_some_and(|&(n, at)| n >= full && now <= at + ticks(lasts));
    if broken {
        book.remove(&id);
    }
    broken
}
#[derive(Clone, Default, Deserialize, Serialize)]
pub struct Doom {
    pub minds: Vec<Mind>,
    pub omens: Vec<Omen>,
    due: Vec<Due>,
    /// Strokes of the bone emperor on each body, and when the last fell.
    pub tolls: Tally,
    /// Marks of the widow's pact, and her coffins.
    pub pacts: Tally,
    pub coffins: Vec<Coffin>,
    pub servants: Vec<retinue::Servant>,
    /// Whom each blow that runs along a strip has met: when it began, its number, their numbers.
    runs: Vec<(u32, u32, Vec<u32>)>,
    serial: u32,
}
impl Doom {
    pub fn fresh(&self) -> bool {
        self.serial == 0 && self.minds.is_empty()
    }
}
/// One of them during one step of a move: `was` and `t` are seconds of the clip.
pub struct Turn<'a> {
    pub r: &'a Rules,
    pub f: &'a Form,
    pub a: &'a mut Lord,
    pub u: &'a mut Body,
    pub m: &'a mut Mind,
    pub act: Stunt,
    pub h: Hand,
    /// How much further than its size the running move goes.
    pub reach: f32,
    pub was: f32,
    pub t: f32,
}
impl Turn<'_> {
    pub fn passed(&self, at: f32) -> bool {
        Beats { was: self.was, t: self.t }.passed(at)
    }
    /// Its place in its own metres.
    pub fn x(&self) -> f32 {
        self.u.pos.0 / self.h.k
    }
    pub fn z(&self) -> f32 {
        self.u.pos.1 / self.h.k
    }
    /// The mark in its own metres.
    pub fn aim(&self) -> (f32, f32) {
        (self.a.target.0 / self.h.k, self.a.target.1 / self.h.k)
    }
    /// Own point of the art's (ahead, up, right) metres.
    pub fn spot(&self, p: [f32; 3]) -> [f32; 3] {
        let (s, c) = math::sin_cos(self.a.yaw);
        let [f, y, r] = p.map(|v| v / self.reach);
        [self.x() + s * f - c * r, y, self.z() + c * f + s * r]
    }
    /// Where the claw or blade is at beat `k` of the running clip.
    pub fn tip(&self, k: usize) -> [f32; 3] {
        self.spot(self.f.clips[self.a.clip].at[k])
    }
    pub fn go_to(&mut self, x: f32, z: f32) {
        let p = P(x * self.h.k, z * self.h.k);
        if p.inside() {
            self.u.pos = p
        }
    }
}
/// How a form becomes another: the share of its life it has lost by then, what it becomes, and the clips in which the
/// one goes and the other comes.
pub struct Waking {
    pub lost: f32,
    pub into: usize,
    pub goes: Stunt,
    pub comes: Stunt,
}
pub fn waking(form: usize) -> Option<Waking> {
    match form {
        war::SUNDER => Some(Waking { lost: 0.45, into: war::GOD, goes: Stunt::Shroud, comes: Stunt::Arise }),
        war::VIGIL => Some(Waking { lost: 0.5, into: war::ANCESTOR, goes: Stunt::Redden, comes: Stunt::Unfurl }),
        _ => None,
    }
}
/// The lens of a form's clip: the slighter forms reach further with all but their great moves.
fn reach_of(r: &Rules, form: usize, clip: usize) -> f32 {
    let slight = matches!(form, war::SUNDER | war::VIGIL | war::GOD | war::ANCESTOR);
    let wakes =
        matches!(r.war.forms[form].clips[clip].key, Stunt::Shroud | Stunt::Arise | Stunt::Redden | Stunt::Unfurl);
    if slight && clip != war::ULT && !wakes { r.doom.wide } else { 1. }
}
/// Whether a form is nowhere to be seen at second `t` of a move.
pub fn absent(act: Stunt, t: f32) -> bool {
    match act {
        Stunt::Under => true,
        Stunt::Swap => t > swap::GONE[0] && t < swap::GONE[1],
        Stunt::Swarm => t > swarm::FROM && t < swarm::TO - 0.02,
        _ => false,
    }
}
impl Sim {
    pub fn portend(&mut self, kind: Sign, h: Hand, p: [f32; 3], yaw: f32, size: f32, path: &[f32]) -> &mut Omen {
        let at = self.s.step;
        let d = &mut self.s.doom;
        d.serial += 1;
        let seed = (d.serial * 7 % 997) as i32;
        let path = path.to_vec();
        d.omens.push(Omen { kind, by: h.id, k: h.k, p, yaw, size, seed, at, path, cut: 0, bound: false });
        d.omens.last_mut().unwrap()
    }
    /// `deed` in `wait` seconds, whatever becomes of its maker unless it is `bound`.
    pub fn owe(&mut self, h: Hand, wait: f32, deed: Fate, a: &[f32], bound: bool) {
        let at = self.s.step + ticks(wait);
        self.s.doom.due.push(Due { at, deed, h, a: a.to_vec(), bound })
    }
    /// One of them has fallen or left: what hangs on it ends.
    pub fn call_off(&mut self, id: u32) {
        let now = self.s.step;
        let d = &mut self.s.doom;
        d.due.retain(|q| !(q.bound && q.h.id == id));
        for o in d.omens.iter_mut().filter(|o| o.bound && o.by == id && o.cut == 0) {
            o.cut = now
        }
        d.minds.retain(|m| m.id != id)
    }
    /// Whether run `run` meets `id` for the first time.
    pub fn meets(&mut self, run: u32, id: u32) -> bool {
        let now = self.s.step;
        let runs = &mut self.s.doom.runs;
        let i = runs.iter().position(|q| q.1 == run).unwrap_or_else(|| {
            runs.push((now, run, vec![]));
            runs.len() - 1
        });
        let fresh = !runs[i].2.contains(&id);
        if fresh {
            runs[i].2.push(id)
        }
        fresh
    }
    /// What falls due in the world, and what is heard of it. Runs once a step before the calamities themselves.
    pub fn run_doom(&mut self, r: &Rules) {
        let now = self.s.step;
        self.gait(r);
        self.s.doom.tolls.retain(|_, t| now <= t.1 + ticks(toll::LASTS));
        self.s.doom.pacts.retain(|_, t| now <= t.1 + ticks(pact::LASTS));
        self.attend(r);
        self.coffins(r);
        if self.s.doom.omens.is_empty() && self.s.doom.due.is_empty() {
            return;
        }
        let all = std::mem::take(&mut self.s.doom.due);
        let (ripe, rest): (Vec<_>, Vec<_>) = all.into_iter().partition(|d| d.at <= now);
        self.s.doom.due = rest;
        for d in ripe {
            self.befall(r, &d)
        }
        self.s.doom.omens.retain(|o| (now - o.at) as f32 * DT < LIFE);
        self.s.doom.runs.retain(|q| now - q.0 < ticks(LIFE * 0.5));
        let mut heard = vec![];
        for o in &self.s.doom.omens {
            let Some(rows) = r.doom.heard.get(&o.kind) else { continue };
            for &(at, index) in rows {
                // A cut one makes no more noise.
                if o.cut == 0 && o.at + ticks(at).max(1) == now {
                    heard.push(crate::events::Event::Doom { p: P(o.p[0] * o.k, o.p[2] * o.k), index })
                }
            }
        }
        for e in heard {
            self.s.emit(e)
        }
    }
    /// The heavy ones leave a mark with every half stride.
    fn gait(&mut self, r: &Rules) {
        let mut steps = vec![];
        for a in self.s.war.actors.iter().filter(|a| a.clip == war::WALK) {
            let half = r.war.forms[a.form].clips[war::WALK].seconds * 0.5;
            let t = self.s.seconds(a.start);
            let n = (t / half) as u32;
            if n == ((t - DT).max(0.) / half) as u32 {
                continue;
            }
            let (kind, p, size) = match (a.form, n % 2) {
                (war::SLAB, 0) => (Sign::Tread, [4.3, 0., 4.3], 0.6),
                (war::SLAB, _) => (Sign::Tread, [4.3, 0., -4.3], 0.6),
                (war::CANNON, 0) => (Sign::Stamp, [2.1, 0., 2.7], 1.),
                (war::CANNON, _) => (Sign::Drag, [2.1, 0., -3.], 1.),
                _ => continue,
            };
            let (h, _) = self.hand(r, a, war::WALK, 1);
            let (s, c) = math::sin_cos(a.yaw);
            let at = [a.last.0 / h.k + s * p[0] - c * p[2], 0., a.last.1 / h.k + c * p[0] + s * p[2]];
            steps.push((kind, h, at, a.yaw, size))
        }
        for (kind, h, at, yaw, size) in steps {
            self.portend(kind, h, at, yaw, size, &[]);
        }
    }
    fn befall(&mut self, r: &Rules, d: &Due) {
        match d.deed {
            Fate::Splash | Fate::Simmer => matriarch::befall(self, r, d),
            Fate::Nail => engine::befall(self, r, d),
            Fate::Crack | Fate::Heap | Fate::Shuts | Fate::Bursts | Fate::Tolls => ossuary::befall(self, r, d),
            Fate::Lands | Fate::Cut | Fate::Stands | Fate::Rains | Fate::Shadow => god::befall(self, r, d),
            Fate::Bite | Fate::Pours | Fate::Breaks => widow::befall(self, r, d),
            Fate::Bolt | Fate::Star | Fate::Moon | Fate::Hooks | Fate::Hooked => retinue::befall(self, r, d),
            Fate::Erupts | Fate::Pierces | Fate::Forest => crimson::befall(self, r, d),
            _ => eclipse::befall(self, r, d),
        }
    }
}
