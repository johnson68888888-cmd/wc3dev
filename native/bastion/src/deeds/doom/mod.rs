//! The moves of the five calamities beyond their great one, and all moves of the two forms they wake into. `war` keeps
//! the clock and the walk; this file says how a move begins, runs and ends, and what goes on in the world after it. What
//! each beat does to its victims stands in one file per calamity. They are told in the metres each was choreographed in:
//! a `Lens` is how many metres of the world one of them is.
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

/// Something that happened, drawn from its age. The names are the web game's.
#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Deserialize, Serialize, Debug)]
#[serde(rename_all = "lowercase")]
pub enum Sign {
    Chomp,
    Lash,
    Glob,
    Pool,
    Draught,
    Plunge,
    Ridge,
    Breach,
    Fall,
    Rage,
    Prick,
    Toll,
    Rake,
    Cage,
    Knell,
    Grip,
    Tread,
    Cleft,
    Sliver,
    Rift,
    Quills,
    Leap,
    Crater,
    Shroud,
    Arise,
    Reap,
    Flash,
    Burst,
    Pyre,
    Blades,
    Seven,
    Sever,
    Bloom,
    Claw,
    Clench,
    Shower,
    Coffin,
    Splinters,
    Lunge,
    Bolt,
    Mow,
    Moon,
    Starfall,
    Harvest,
    Bats,
    Bud,
    Unfurl,
    Cross,
    Lance,
    River,
    Alight,
    Strings,
    Crush,
    Waltz,
    Encore,
    Stamp,
    Drag,
    Jab,
    Upheave,
    Hammer,
    Spikes,
    Noose,
    Dash,
    Dig,
    Blowoff,
    Homing,
    Rearmed,
    Uproar,
    /// A lair gives way: what goes on about its walls. The path names the lair.
    Birth,
}
/// In metres of its lens. Heights are above the ground under their own point.
#[derive(Clone, Deserialize, Serialize)]
pub struct Omen {
    pub kind: Sign,
    pub by: u32,
    pub k: f32,
    pub p: [f32; 3],
    pub yaw: f32,
    pub size: f32,
    pub seed: i32,
    pub at: u32,
    pub path: Vec<f32>,
    /// The step at which its maker was broken off or fell, 0 while it was not.
    pub cut: u32,
    /// It ends with its maker.
    pub bound: bool,
}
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
/// What the picture needs of one of them at one step.
#[derive(Clone)]
pub struct Stance {
    pub id: u32,
    pub form: usize,
    pub act: Stunt,
    /// Seconds of its clip, its first pose and how many there are; whether it goes round.
    pub clip: [f32; 3],
    pub loops: bool,
    pub t: f32,
    pub p: P,
    pub prev: P,
    pub yaw: f32,
    pub turn: f32,
    pub k: f32,
    pub count: u32,
    pub raging: f32,
    pub picks: Vec<f32>,
    /// Where it is going for and where its move began.
    pub aim: P,
    pub gate: P,
    pub held: Vec<Held>,
}
/// Somebody one of them has a hold of, `up` metres of the world off the ground.
#[derive(Clone, Copy)]
pub struct Held {
    pub p: P,
    pub up: f32,
    pub big: bool,
}
/// A body that carries the bone emperor's strokes.
#[derive(Clone)]
pub struct Tolled {
    pub p: P,
    pub r: f32,
    pub n: u32,
    pub age: f32,
    pub wall: bool,
}
#[derive(Clone, Default)]
pub struct Stage {
    pub tolled: Vec<Tolled>,
    pub omens: Vec<Omen>,
    pub stances: Vec<Stance>,
    pub coffins: Vec<Coffin>,
    pub servants: Vec<retinue::Attendant>,
}
impl Stage {
    pub fn quiet(&self) -> bool {
        self.omens.is_empty() && self.stances.is_empty() && self.coffins.is_empty() && self.servants.is_empty()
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
        self.was < at && self.t >= at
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
impl State {
    /// The matriarch below the ground, or the widow while she is nothing but bats: nobody can strike her.
    pub fn buried(&self, r: &Rules, a: &Lord) -> bool {
        let t = self.seconds(a.start);
        let act = r.war.forms[a.form].clips[a.clip].key;
        a.clip >= war::ULT && (absent(act, t) || birth::within(a.form, act, t))
    }
    /// 0..1: how much of its rage one of them still has.
    pub fn raging(&self, id: u32) -> f32 {
        let m = self.doom.minds.iter().find(|m| m.id == id);
        m.map_or(0., |m| (m.until.saturating_sub(self.step) as f32 * DT).min(1.))
    }
    /// Whatever one of them counts: meals, lit facets, nails.
    pub fn tally(&self, id: u32) -> u32 {
        self.doom.minds.iter().find(|m| m.id == id).map_or(0, |m| m.count)
    }
    /// Those on her threads, or whom time has let go of in her dance.
    fn holds(&self, r: &Rules, act: Stunt, picks: &[f32]) -> Vec<Held> {
        if !matches!(act, Stunt::Puppets | Stunt::Banquet) {
            return vec![];
        }
        let of = |id: &f32| {
            let id = *id as u32;
            if let Some(u) = self.units.iter().find(|u| u.id == id && u.alive()) {
                return Some(Held { p: u.pos, up: u.lift.y(self.step), big: r.units[u.k].body > 1.2 });
            }
            let b = self.sites.iter().find(|b| b.id == id && b.hp > 0.)?;
            Some(Held { p: b.p, up: 0., big: true })
        };
        picks.iter().filter_map(of).take(120).collect()
    }
    pub(super) fn dooms(&self, r: &Rules, out: &mut Stage) {
        let lit = |p: P| self.visible(p);
        out.omens.clear();
        out.omens.extend(self.doom.omens.iter().filter(|o| lit(P(o.p[0] * o.k, o.p[2] * o.k))).cloned());
        out.stances.clear();
        out.coffins.clear();
        out.coffins.extend(self.doom.coffins.iter().filter(|c| lit(c.p)));
        self.attendants(r, &mut out.servants);
        out.tolled.clear();
        for (id, &(n, at)) in &self.doom.tolls {
            let age = self.seconds(at);
            if let Some(u) = self.units.iter().find(|u| u.id == *id && u.alive() && lit(u.pos)) {
                out.tolled.push(Tolled { p: u.pos, r: r.units[u.k].body, n, age, wall: false })
            } else if let Some(b) = self.sites.iter().find(|b| b.id == *id && b.hp > 0. && lit(b.p)) {
                let d = &r.buildings[b.k];
                let wide = math::sqrt((d.width * d.depth) as f32) * 0.5;
                out.tolled.push(Tolled { p: b.p, r: wide, n, age, wall: true })
            }
        }
        for a in self.war.actors.iter().filter(|a| lit(a.last)) {
            let m = self.doom.minds.iter().find(|m| m.id == a.id);
            let f = &r.war.forms[a.form];
            let c = &f.clips[a.clip];
            out.stances.push(Stance {
                id: a.id,
                form: a.form,
                act: c.key,
                clip: [c.seconds, c.start as f32, c.frames as f32],
                loops: a.clip < war::DEATH,
                t: self.seconds(a.start),
                p: a.last,
                prev: a.prev,
                yaw: a.yaw,
                turn: a.old_yaw,
                k: f.scale * self.emergence(r, a),
                count: m.map_or(0, |m| m.count),
                raging: m.map_or(0., |m| m.until.saturating_sub(self.step) as f32 * DT),
                picks: m.map_or(vec![], |m| m.picks.clone()),
                aim: a.target,
                gate: m.map_or(a.last, |m| m.gate),
                held: m.map_or(vec![], |m| self.holds(r, c.key, &m.picks)),
            })
        }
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
    /// Counts what one that can wake has lost since the step before. True once that is enough.
    pub fn tires(&mut self, a: &Lord, hp: f32) -> bool {
        let Some(w) = waking(a.form).filter(|_| !self.staged()) else { return false };
        let lost = (a.hp - hp).max(0.);
        if lost > 0. {
            let mut m = self.mind(a.id);
            m.lost += lost;
            self.s.doom.minds.push(m)
        }
        self.s.doom.minds.iter().any(|m| m.id == a.id && m.lost > a.max * w.lost)
    }
    /// It begins to become its second form.
    pub fn waken(&mut self, r: &Rules, a: &mut Lord) {
        if let Some(w) = waking(a.form)
            && let Some(clip) = r.war.forms[a.form].clips.iter().position(|c| c.key == w.goes)
        {
            self.begin_doom(r, a, clip);
            self.s.emit(crate::events::Event::Warning)
        }
    }
    fn mind(&mut self, id: u32) -> Mind {
        let all = &mut self.s.doom.minds;
        match all.iter().position(|m| m.id == id) {
            Some(i) => all.swap_remove(i),
            None => Mind { id, ..Mind::default() },
        }
    }
    fn hand(&self, r: &Rules, a: &Lord, clip: usize, n: usize) -> (Hand, f32) {
        let born = r.war.forms[a.form].clips[clip].key == Stunt::Birth;
        let reach = if born { 1. } else { reach_of(r, a.form, clip) };
        let might = r.war.hard.might[self.s.war.tier] * (1. + r.war.bond.might * n.saturating_sub(1) as f32);
        let scale = if born { birth::lens(r, a.form) } else { r.war.forms[a.form].scale };
        (Hand { id: a.id, seat: a.seat, form: a.form, might, k: scale * reach }, reach)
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
    /// The best of its moves that is ready, if it has one for whom it hunts. In the laboratory the one asked for.
    pub fn doom_choice(&mut self, r: &Rules, a: &Lord, u: &Body, n: usize) -> Option<usize> {
        let f = &r.war.forms[a.form];
        if let Some(i) = birth::clip(r, a.form).filter(|_| self.births(r)) {
            return Some(i);
        }
        let mut m = self.mind(a.id);
        let mut best = None;
        for wide in [false, true] {
            // The great move by its own size first, then the lesser ones by their longer reach.
            let clip = if wide { war::BASIC } else { war::ULT };
            let (h, reach) = self.hand(r, a, clip, n);
            let sense = Sense::new(self, r, a, u, &m, h);
            let act = choose(self, r, &sense);
            best = act.and_then(|act| f.clips.iter().position(|c| c.key == act));
            if reach == 1. && !wide && reach_of(r, a.form, war::BASIC) > 1. && best != Some(war::ULT) {
                best = None;
                continue;
            }
            break;
        }
        if a.form == war::CANNON && best == Some(war::ULT) {
            m.count = 0
        }
        self.s.doom.minds.push(m);
        best
    }
    pub fn doom_ready(&self, m: &Mind, clip: usize) -> bool {
        m.waits.get(&clip).is_none_or(|t| *t <= self.s.step)
    }
    /// Begins clip number `clip`. The first five forms' great moves run as rites instead.
    pub fn begin_doom(&mut self, r: &Rules, a: &mut Lord, clip: usize) {
        let now = self.s.step;
        let f = &r.war.forms[a.form];
        let c = &f.clips[clip];
        if c.key == Stunt::Birth {
            return self.deliver(r, a);
        }
        self.s.emit(crate::events::Event::Rite { actor: a.id, form: a.form, clip });
        a.clip = clip;
        a.start = now;
        let rest = if a.wrath > now { f.rest / (1. + r.war.bond.haste) } else { f.rest };
        a.ready = now + war::step(c.seconds + rest);
        if clip == war::ULT {
            a.next = now + war::step(c.wait)
        }
        let mut m = self.mind(a.id);
        m.waits.insert(clip, now + ticks(c.wait));
        m.picks.clear();
        m.gate = a.last;
        matriarch::started(self, c.key, &mut m);
        engine::started(c.key, &mut m);
        if c.key == Stunt::Redden {
            let (h, _) = self.hand(r, a, clip, 1);
            let at = [a.last.0 / h.k, 0., a.last.1 / h.k];
            self.portend(Sign::Bud, h, at, a.yaw, 1., &[]).bound = true
        }
        m.skip = 0;
        m.spare = 0.;
        self.s.doom.minds.push(m)
    }
    /// One step of the move `a` is in. True once it has gone over into another clip.
    pub fn play_doom(&mut self, r: &Rules, a: &mut Lord, u: &mut Body, n: usize) -> bool {
        let f = &r.war.forms[a.form];
        let c = &f.clips[a.clip];
        let t = self.s.seconds(a.start);
        let (h, reach) = self.hand(r, a, a.clip, n);
        let mut m = self.mind(a.id);
        let was = t - DT * (1 + m.skip) as f32;
        let mut turn = Turn { r, f, a, u, m: &mut m, act: c.key, h, reach, was, t };
        let hit = c.hits.first().copied().unwrap_or(0.);
        if follows(c.key) && t < hit - 0.12 {
            self.pivot_by(f, turn.a, 0.8)
        }
        during(self, &mut turn);
        for (k, &at) in c.hits.iter().enumerate() {
            if turn.passed(at) {
                land(self, &mut turn, k)
            }
        }
        let mut turned = false;
        if t >= c.seconds {
            turned = self.over(&mut turn)
        }
        for (index, (at, _)) in c.sounds.iter().enumerate() {
            if was < *at && t >= *at {
                self.s.emit(crate::events::Event::Beat { p: u.pos, form: a.form, clip: a.clip, index })
            }
        }
        // The clip runs ahead by whole steps; what is left over waits for the next one.
        m.spare += engine::rate(c.key, m.both, &c.hits, t) - 1.;
        m.skip = if turned { 0 } else { m.spare as u32 };
        m.spare -= m.skip as f32;
        a.start -= m.skip;
        a.ready -= m.skip;
        self.s.doom.minds.push(m);
        turned
    }
    /// What a clip that has run out goes over into.
    fn over(&mut self, q: &mut Turn) -> bool {
        let next = match q.act {
            Stunt::Dive => Stunt::Under,
            Stunt::Under => {
                matriarch::rise(q);
                Stunt::Breach
            }
            act => {
                let Some(w) = waking(q.a.form).filter(|w| w.goes == act) else { return false };
                q.a.form = w.into;
                q.a.next = self.s.step;
                q.u.k = UnitKind::LORDS[w.into];
                q.f = &q.r.war.forms[w.into];
                // The waits are told by the place of a clip, and it has other clips now.
                q.m.waits.clear();
                w.comes
            }
        };
        let clip = q.f.clips.iter().position(|c| c.key == next).expect("the clip it goes over into");
        q.a.clip = clip;
        q.a.start = self.s.step;
        q.a.ready = self.s.step + war::step(q.f.clips[clip].seconds + q.f.rest);
        true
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
/// Whether it goes on turning after its mark until its first blow.
fn follows(act: Stunt) -> bool {
    use Stunt::*;
    !matches!(act, Sweep | Breach | Under | Dive | Spikes | Ram | Starfall | Shroud | Arise | Birth)
        && !matches!(act, Shower | Swap | Redden | Lance | Swarm | Puppets | Banquet | Unfurl)
}
fn choose(g: &Sim, r: &Rules, q: &Sense) -> Option<Stunt> {
    match q.form {
        war::JAWS => matriarch::choose(g, r, q),
        war::SLAB => ossuary::choose(g, r, q),
        war::CANNON => engine::choose(g, r, q),
        war::SUNDER => eclipse::choose(g, r, q),
        war::GOD => god::choose(g, r, q),
        war::VIGIL => widow::choose(g, r, q),
        war::ANCESTOR => crimson::choose(g, r, q),
        _ => None,
    }
}
fn land(g: &mut Sim, q: &mut Turn, k: usize) {
    if q.act == Stunt::Birth {
        return birth::land(g, q, k);
    }
    match q.a.form {
        war::JAWS => matriarch::land(g, q, k),
        war::SLAB => ossuary::land(g, q, k),
        war::CANNON => engine::land(g, q, k),
        war::SUNDER => eclipse::land(g, q, k),
        war::GOD => god::land(g, q, k),
        war::VIGIL => widow::land(g, q, k),
        war::ANCESTOR => crimson::land(g, q, k),
        _ => {}
    }
}
fn during(g: &mut Sim, q: &mut Turn) {
    if q.act == Stunt::Birth {
        return birth::during(g, q);
    }
    match q.a.form {
        war::JAWS => matriarch::during(g, q),
        war::SLAB => ossuary::during(g, q),
        war::CANNON => engine::during(g, q),
        war::SUNDER => eclipse::during(g, q),
        war::GOD => god::during(g, q),
        war::VIGIL => widow::during(g, q),
        war::ANCESTOR => crimson::during(g, q),
        _ => {}
    }
}
