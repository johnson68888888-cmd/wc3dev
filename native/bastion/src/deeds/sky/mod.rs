//! The sky forge: machines whose blows are moves of their own, and their emperor in two forms. This file runs a machine.
//! acts.rs says what each beat does, blows.rs whom it strikes. What happened is kept as omens, drawn from their age.
mod acts;
mod blows;
mod book;
mod flight;
mod guns;
#[cfg(test)]
mod tests;
mod yard;
mod yard_book;
#[cfg(test)]
mod yard_tests;
use super::*;
pub use blows::{Force, Late, force};
pub use book::*;
pub use flight::Flight;
pub use guns::Gun;
pub use yard::{Grid, Plant};
pub use yard_book::*;

/// Seconds an omen is remembered.
const LIFE: f32 = 7.5;
const TURN: f32 = 7.;

#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Deserialize, Serialize, Debug)]
#[serde(rename_all = "lowercase")]
pub enum Omen {
    Muzzle,
    Fork,
    Chain,
    Nova,
    Spark,
    Fist,
    Quake,
    Fulgur,
    Scythes,
    Rend,
    Gale,
    Mend,
    Seal,
    Verdict,
    Leap,
    Pulse,
    Rift,
    Starfire,
    Gnash,
    Crown,
    Slash,
    Parting,
    Crush,
    Dig,
    Shatter,
    Squall,
    Geyser,
    Furrow,
    Maul,
    Launch,
    Crater,
    Cleft,
    Weightless,
    Slam,
    Supernova,
    Aftershock,
    Sunk,
    Night,
    Unveil,
    Tracer,
    Boom,
    Pock,
    Rail,
    Lance,
    Lift,
    Doom,
    Shock,
    Dent,
    Burst,
}
/// Something that happened. Heights are above the ground under their own point; `path` is what its kind needs.
#[derive(Clone, Deserialize, Serialize)]
pub struct Note {
    pub kind: Omen,
    pub p: P,
    pub y: f32,
    pub yaw: f32,
    pub at: u32,
    pub size: f32,
    pub seed: i32,
    pub path: Vec<f32>,
}
/// Something thrown, in flight.
#[derive(Clone, Deserialize, Serialize)]
pub struct Shot {
    by: Who,
    pub from: [f32; 3],
    pub to: [f32; 3],
    pub p: [f32; 3],
    /// Where it was a step ago: only for the picture.
    #[serde(skip)]
    pub was: [f32; 3],
    pub v: [f32; 3],
    pub t: f32,
    pub life: f32,
    mark: u32,
    dmg: f32,
    splash: f32,
    pub seed: i32,
    #[serde(default, skip_serializing_if = "Flight::scorpion")]
    pub kind: Flight,
    /// Whom a piercing round has been through.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    struck: Vec<u32>,
}
#[derive(Clone, Copy, Deserialize, Serialize)]
struct Due {
    at: u32,
    by: Who,
    deed: Late,
}
#[derive(Clone, Deserialize, Serialize)]
pub struct Engine {
    pub id: u32,
    pub act: Option<Feat>,
    /// Seconds into the move, and a step ago: a beat falls due between the two.
    pub t: f32,
    was: f32,
    mark: u32,
    aim: P,
    friend: u32,
    pub seals: Vec<u32>,
    rest: f32,
    wait: f32,
    left: bool,
    leg: i32,
    pace: f32,
    turn: usize,
    /// First form: blows stored in the heart. Second form: wings alight.
    pub charge: u32,
    pub focus: P,
    /// The running move was cast with all four wings alight.
    pub full: bool,
    slept: bool,
}
#[derive(Clone, Default, Deserialize, Serialize)]
pub struct War {
    pub engines: Vec<Engine>,
    pub notes: Vec<Note>,
    pub shots: Vec<Shot>,
    due: Vec<Due>,
    /// Who was struck already by the blows that share a number, and until when that is kept.
    struck: BTreeMap<u32, BTreeSet<u32>>,
    kept: BTreeMap<u32, u32>,
    serial: u32,
    /// The machine buildings, in their line for current.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub plants: Vec<Plant>,
}
impl War {
    pub fn fresh(&self) -> bool {
        self.serial == 0 && self.engines.is_empty() && self.plants.is_empty()
    }
    fn idle(&self) -> bool {
        let still = self.notes.is_empty() && self.shots.is_empty() && self.due.is_empty();
        still && self.engines.is_empty() && self.plants.is_empty()
    }
}
/// What the picture needs of one machine at one step.
#[derive(Clone, Copy)]
pub struct Stance {
    pub id: u32,
    pub k: UnitKind,
    pub p: P,
    pub prev: P,
    pub yaw: f32,
    pub act: Option<Feat>,
    pub t: f32,
    pub charge: u32,
    pub full: bool,
    pub focus: P,
    pub walks: bool,
    /// The same row the picture of the body is drawn from, pose and motion included.
    pub row: [f32; 16],
    /// Where the blow under way is meant to land.
    pub aim: P,
    /// Seconds since it fell, below 0 while it lives.
    pub fell: f32,
}
#[derive(Clone, Default)]
pub struct Stage {
    pub stances: Vec<Stance>,
    pub notes: Vec<Note>,
    pub shots: Vec<Shot>,
    /// Machine buildings in sight, and the lines of current between their pylons.
    pub plants: Vec<Plant>,
    pub fences: Vec<(P, P)>,
    /// Bodies an omen hangs over: x, height above the ground, z.
    pub bodies: BTreeMap<u32, [f32; 3]>,
}
impl Stage {
    pub fn quiet(&self) -> bool {
        self.stances.is_empty() && self.notes.is_empty() && self.shots.is_empty() && self.plants.is_empty()
    }
    pub fn place(&self, id: u32) -> Option<[f32; 3]> {
        self.bodies.get(&id).copied()
    }
}
impl Engine {
    fn new(id: u32) -> Self {
        Self {
            id,
            act: None,
            t: 0.,
            was: 0.,
            mark: 0,
            aim: P(0., 0.),
            friend: 0,
            seals: vec![],
            rest: 0.,
            wait: 2. + (id % 5) as f32 * 0.7,
            left: false,
            leg: -1,
            pace: 0.,
            turn: 0,
            charge: 0,
            focus: P(0., 0.),
            full: false,
            slept: false,
        }
    }
    fn begin(&mut self, act: Feat) {
        self.act = Some(act);
        self.t = 0.;
        self.was = 0.;
        self.leg = -1;
        self.seals.clear()
    }
    /// The great move he makes now, and whose turn it is after that.
    fn choose(&mut self, m: &Machine, gap: f32) -> Feat {
        let n = m.great.len();
        if n == 0 {
            return Feat::Skill;
        }
        for k in 0..n {
            let (act, near) = m.great[(self.turn + k) % n];
            if gap <= near + 2. {
                self.turn += k + 1;
                return act;
            }
        }
        self.turn += 1;
        m.great[(self.turn - 1) % n].0
    }
    /// The blow for a mark `gap` metres away, or none.
    fn pick(&mut self, m: &Machine, gap: f32) -> Option<Feat> {
        if let Some((act, from, to)) = m.far()
            && gap > from
            && gap < to
        {
            return Some(act);
        }
        if gap > m.reach {
            return None;
        }
        self.left = m.hands && !self.left;
        Some(if self.left { Feat::AttackL } else { Feat::Attack })
    }
}
impl State {
    pub fn engine_pose(&self, r: &Rules, u: &Body) -> Option<(f32, f32)> {
        let e = self.war_of_forge.engines.iter().find(|e| e.id == u.id)?;
        let c = r.sky.machine(u.k)?.clip(e.act?);
        let at = |t: f32| c.base + (c.frames - 1.) * (t / c.seconds).clamp(0., 1.);
        Some((at(e.t), at(e.t) - at(e.was.min(e.t))))
    }
    pub fn stage(&self, r: &Rules, out: &mut Stage) {
        let w = &self.war_of_forge;
        let lit = |p: P| self.visible(p);
        out.notes.clear();
        out.notes.extend(w.notes.iter().filter(|n| lit(n.p)).cloned());
        out.shots.clear();
        out.shots.extend(w.shots.iter().filter(|s| lit(P(s.p[0], s.p[2]))).cloned());
        out.plants.clear();
        out.plants.extend(w.plants.iter().filter(|w| lit(w.p)).cloned());
        out.fences = if w.plants.is_empty() { vec![] } else { self.fences(r) };
        out.fences.retain(|l| lit(l.0) || lit(l.1));
        out.bodies.clear();
        for n in &out.notes {
            let id = match n.kind {
                Omen::Seal => n.path[1],
                Omen::Verdict => n.path[8],
                _ => 0.,
            } as u32;
            if let Some(u) = self.units.iter().find(|u| u.id == id && u.alive()) {
                out.bodies.insert(id, [u.pos.0, r.units[u.k].height * 0.5, u.pos.1]);
            }
        }
        out.stances.clear();
        for u in self.units.iter().filter(|u| r.sky.machine(u.k).is_some() && lit(u.pos)) {
            let e = w.engines.iter().find(|e| e.id == u.id);
            out.stances.push(Stance {
                id: u.id,
                k: u.k,
                p: u.pos,
                prev: u.prev,
                yaw: u.yaw,
                act: e.and_then(|e| e.act),
                t: e.map_or(0., |e| e.t),
                charge: e.map_or(0, |e| e.charge),
                full: e.is_some_and(|e| e.full),
                focus: e.map_or(u.pos, |e| e.focus),
                row: [0.; 16],
                aim: e.map_or(u.pos, |e| e.aim),
                walks: u.prev.dist2(u.pos) > 0.0001,
                fell: if u.alive() { -1. } else { u.age as f32 * DT },
            })
        }
    }
}
impl Sim {
    #[allow(clippy::too_many_arguments)]
    fn omen(&mut self, r: &Rules, kind: Omen, p: P, y: f32, yaw: f32, size: f32, path: &[f32]) {
        let w = &mut self.s.war_of_forge;
        w.serial += 1;
        let seed = (w.serial * 7 % 997) as i32;
        w.notes.push(Note { kind, p, y, yaw, at: self.s.step, size, seed, path: path.to_vec() });
        let rows = r.sky.heard.get(&kind).map(Vec::as_slice).unwrap_or_default();
        if let Some(&(_, Some(index))) = rows.iter().find(|h| size > h.0) {
            self.s.emit(crate::events::Event::Forge { p, index })
        }
    }
    fn later(&mut self, wait: f32, by: Who, deed: Late) {
        let at = self.s.step + ticks(wait);
        self.s.war_of_forge.due.push(Due { at, by, deed })
    }
    /// A number for blows that strike nobody twice between them.
    fn group(&mut self) -> u32 {
        let w = &mut self.s.war_of_forge;
        w.serial += 1;
        w.kept.insert(w.serial, self.s.step + 4 * HZ);
        w.serial
    }
    pub(super) fn assemble_forge(&mut self, r: &Rules) {
        for u in self.s.units.iter_mut().filter(|u| u.alive()) {
            let Some(m) = r.sky.machine(u.k) else { continue };
            if !self.s.war_of_forge.engines.iter().any(|e| e.id == u.id) {
                u.condition.second = m.unit == u.k && m.role == Role::Emperor;
                self.s.war_of_forge.engines.push(Engine::new(u.id))
            }
        }
    }
    pub(super) fn forge(&mut self, r: &Rules) {
        self.step_yard(r);
        if self.s.war_of_forge.idle() {
            return;
        }
        let mut crew = std::mem::take(&mut self.s.war_of_forge.engines);
        crew.retain_mut(|e| {
            let Some(&i) = self.near.index_of(&e.id) else { return false };
            if !self.s.units[i].alive() {
                return false;
            }
            self.run(r, e, i);
            true
        });
        self.s.war_of_forge.engines = crew;
        self.fly(r);
        self.run_late(r);
        let now = self.s.step;
        let w = &mut self.s.war_of_forge;
        w.notes.retain(|n| ((now - n.at) as f32) * DT < LIFE);
        w.kept.retain(|_, t| *t > now);
        let kept = &w.kept;
        w.struck.retain(|k, _| kept.contains_key(k));
    }
    fn run(&mut self, r: &Rules, e: &mut Engine, i: usize) {
        let now = self.s.step;
        let u = self.s.units[i];
        let Some(m) = r.sky.machine(u.k) else { return };
        e.rest -= DT;
        e.wait -= DT;
        if u.asleep {
            if m.has(Feat::Sleep) || m.role == Role::Ascended {
                self.lull(r, e, i)
            }
            return;
        }
        if e.slept {
            e.slept = false;
            e.begin(Feat::Wake)
        }
        let sealed = e.act.is_some_and(Feat::sealed);
        self.s.units[i].condition.guard = if sealed { 1e9 } else { 0. };
        if !sealed {
            // One in the player's pay keeps the shape he was hired in.
            if m.role == Role::Emperor && m.unit == u.k && u.hp < u.max * r.sky.turns && self.lab.is_none() {
                e.begin(Feat::Ascend)
            } else if u.stun > now || u.rise > now {
                // A great move of the emperor is never broken off.
                if m.great.is_empty() || e.act.is_none_or(Feat::common) {
                    if e.act.take().is_some() {
                        self.s.units[i].condition.casting = 0
                    }
                    return;
                }
                self.s.units[i].stun = 0
            }
        }
        if e.act.is_some() {
            return self.act(r, m, e, i);
        }
        if u.goal.is_some() || self.tend(r, m, e, i) {
            return;
        }
        let near = self.foes_near(r, u.seat, u.pos, m.cast.max(m.reach) + m.body);
        let Some(foe) = near.iter().find(|q| q.id == u.victim).or(near.first()).copied() else { return };
        let gap = math::sqrt(foe.p.dist2(u.pos)) - m.body - foe.r;
        let great = self.lab.as_ref().map_or(e.wait <= 0. && gap < m.cast, |l| !l.blows() && l.slot().is_some());
        let act = if great {
            Some(match self.lab.as_ref().and_then(|l| l.slot()) {
                Some(k) => m.slots().get(k).copied().unwrap_or(Feat::Skill),
                None => e.choose(m, gap),
            })
        } else if e.rest <= 0. && self.lab.as_ref().is_none_or(|l| l.blows()) {
            e.pick(m, gap)
        } else {
            None
        };
        if let Some(act) = act
            && e.rest <= 0.
        {
            e.friend = 0;
            e.mark = foe.id;
            e.aim = foe.p;
            self.strike(m, e, i, act, great);
        } else if gap <= m.reach * 0.8 {
            // Out of breath: it stands and faces its foe.
            self.s.units[i].condition.casting = now + 1;
            self.face(i, foe.p, 1.)
        }
    }
    fn strike(&mut self, m: &Machine, e: &mut Engine, i: usize, act: Feat, great: bool) {
        e.begin(act);
        if great {
            e.wait = m.wait;
            e.full = m.role == Role::Ascended && e.charge >= 4;
            if e.full {
                e.charge = 0
            }
        }
        let u = &mut self.s.units[i];
        u.condition.casting = self.s.step + ticks(m.clip(act).seconds);
        u.swing = 0
    }
    /// The emperor kneels, whole again in his first form, until somebody wakes him.
    fn lull(&mut self, r: &Rules, e: &mut Engine, i: usize) {
        if !e.slept {
            if let Some(first) = r.sky.form(Role::Emperor) {
                self.become_form(r, e, i, first.unit)
            }
            e.slept = true;
            e.begin(Feat::Sleep)
        }
        e.was = e.t;
        e.t += DT;
        let Some(m) = r.sky.machine(self.s.units[i].k) else { return };
        if e.t >= m.clip(Feat::Sleep).seconds {
            e.t = 0.;
            e.was = 0.
        }
    }
    fn become_form(&mut self, r: &Rules, e: &mut Engine, i: usize, k: UnitKind) {
        let u = &mut self.s.units[i];
        if u.k != k {
            u.max *= r.units[k].hp / r.units[u.k].hp;
            u.k = k
        }
        u.hp = u.max;
        u.condition.second = r.sky.machine(k).is_some_and(|m| m.role == Role::Emperor);
        (e.charge, e.turn, e.full) = (0, 0, false)
    }
    pub(super) fn face(&mut self, i: usize, p: P, quick: f32) {
        let u = &mut self.s.units[i];
        if u.pos.dist2(p) < 0.01 {
            return;
        }
        let a = u.pos.aim(p) - u.yaw;
        let off = math::atan2(math::sin(a), math::cos(a));
        u.yaw += off.signum() * off.abs().min(TURN * quick * DT * (0.3 + off.abs() * 2.).min(1.))
    }
    /// One step of the move it is in the middle of.
    fn act(&mut self, r: &Rules, m: &Machine, e: &mut Engine, i: usize) {
        let act = e.act.unwrap();
        let c = m.clip(act);
        // Overload makes the claws faster, never the great moves.
        let hot = m.role == Role::Ascended && matches!(act, Feat::Attack | Feat::AttackL);
        e.was = e.t;
        e.t += DT * if hot { 1. + 0.09 * e.charge as f32 } else { 1. };
        let (was, t) = (e.was, e.t);
        self.s.units[i].prev = self.s.units[i].pos;
        self.s.units[i].condition.casting = self.s.step + 2;
        let at = |id: u32| self.near.index_of(&id).map(|&j| &self.s.units[j]).filter(|q| q.alive()).map(|q| q.pos);
        if let Some(p) = at(e.friend) {
            self.face(i, p, 1.)
        } else if let Some(p) = at(e.mark)
            && t < c.hits.first().copied().unwrap_or(0.) - 0.1
        {
            e.aim = p;
            self.face(i, p, 1.2)
        }
        self.dash(r, m, e, i, c);
        self.during(r, m, e, i, act);
        for &(at, index) in &c.sound {
            if was < at && t >= at {
                self.s.emit(crate::events::Event::Forge { p: self.s.units[i].pos, index })
            }
        }
        for (k, &h) in c.hits.iter().enumerate() {
            if was < h && t >= h {
                self.beat(r, m, e, i, act, k, c.at[k])
            }
        }
        if t < c.seconds {
            return;
        }
        if act == Feat::Dive && e.full {
            // The star falls twice.
            e.full = false;
            return e.begin(Feat::Dive);
        }
        if act == Feat::Ascend
            && let Some(next) = r.sky.form(Role::Ascended)
        {
            self.become_form(r, e, i, next.unit);
            e.begin(Feat::Born);
            e.t = t - r.sky.swap;
            e.was = e.t;
            return;
        }
        e.act = None;
        e.rest = if self.lab.is_some() { 0.45 } else { m.rest };
        self.s.units[i].condition.casting = self.s.step
    }
    fn dash(&mut self, r: &Rules, m: &Machine, e: &mut Engine, i: usize, c: &Clip) {
        for (k, d) in c.dash.iter().enumerate() {
            if e.t < d.from || e.was >= d.to {
                continue;
            }
            if e.leg != k as i32 {
                if k > 0 {
                    self.next_mark(r, e, i)
                }
                e.leg = k as i32;
                e.pace = match d.way {
                    Some(way) => way,
                    None => {
                        let u = &mut self.s.units[i];
                        u.yaw = u.pos.aim(e.aim);
                        (math::sqrt(u.pos.dist2(e.aim)) - m.body - m.reach * 0.55).max(0.)
                    }
                };
            }
            let by = e.pace * (DT.min(d.to - e.was) / (d.to - d.from)).max(0.);
            let mut u = self.s.units[i];
            let yaw = u.yaw;
            self.slide_foe(&mut u, yaw, by);
            self.s.units[i] = u
        }
    }
    /// The next of several leaps goes for somebody it has not sealed yet.
    fn next_mark(&mut self, r: &Rules, e: &mut Engine, i: usize) {
        let u = self.s.units[i];
        let near = self.foes_near(r, u.seat, u.pos, 11.);
        if let Some(q) = near.iter().find(|q| !e.seals.contains(&q.id)).or(near.iter().find(|q| q.id == e.mark)) {
            e.mark = q.id;
            e.aim = q.p
        }
    }
}
