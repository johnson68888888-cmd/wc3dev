//! State and step order for the sky forge and its machines.
mod cycle;
mod stage;
pub use stage::*;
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
                u.condition.second = m.role == Role::Emperor;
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
    pub(super) fn face(&mut self, i: usize, p: P, quick: f32) {
        let u = &mut self.s.units[i];
        if u.pos.dist2(p) < 0.01 {
            return;
        }
        let a = u.pos.aim(p) - u.yaw;
        let off = math::atan2(math::sin(a), math::cos(a));
        u.yaw += off.signum() * off.abs().min(TURN * quick * DT * (0.3 + off.abs() * 2.).min(1.))
    }
}
