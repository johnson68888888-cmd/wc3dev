//! Siege bosses are targetable fighters with their own clocks, never a rendered recording.
use crate::math;
pub mod defs;
mod duel;
mod force;
mod impact;
mod mind;
mod rites;
mod stage;
pub(crate) use stage::Floor;
const MAX_RITES: usize = 60;
use crate::{game::Sim, model::*};
use defs::{Council, Form};
pub use force::{Blow, Lift};
use serde::{Deserialize, Serialize};

pub const HAMMER: UnitKind = UnitKind::HAMMER;
pub const SLAB: usize = 0;
pub const SUNDER: usize = 1;
pub const VIGIL: usize = 2;
pub const JAWS: usize = 3;
pub const CANNON: usize = 4;
/// The forms the second and the third wake into.
pub const GOD: usize = 5;
pub const ANCESTOR: usize = 6;
pub const IDLE: usize = 0;
pub const WALK: usize = 1;
pub const DEATH: usize = 2;
pub const ULT: usize = 3;
pub const BASIC: usize = 4;
const SYNC: u8 = 1;
const BATTLE: u8 = 2;
pub fn lord(k: UnitKind) -> bool {
    UnitKind::LORDS.contains(&k)
}
/// Whose tally a form adds to.
pub fn slot(form: usize) -> usize {
    match form {
        GOD => SUNDER,
        ANCESTOR => VIGIL,
        _ => form,
    }
}
/// Whether this clip of this form is a move told in deeds/doom.
pub fn told(form: usize, clip: usize) -> bool {
    clip >= BASIC || form > CANNON && clip >= ULT
}
pub fn step(t: f32) -> u32 {
    math::ceil(t * HZ as f32 - 0.0001).max(0.) as u32
}

#[derive(Default, Serialize, Deserialize, Clone)]
pub struct War {
    pub mode: u8,
    pub actors: Vec<Lord>,
    pub rites: Vec<Rite>,
    pub tier: usize,
    pub fallen: usize,
    pub serial: u32,
    pub strikes: [u32; 5],
    pub losses: [u32; 5],
    pub wounds: [f32; 5],
}
#[derive(Default, Serialize, Deserialize, Clone, Copy)]
pub struct Lord {
    pub seat: SeatId,
    pub id: u32,
    #[serde(with = "crate::kinds::fixed::forms")]
    pub form: usize,
    pub clip: usize,
    pub start: u32,
    pub ready: u32,
    pub next: u32,
    pub mark: u32,
    pub target: P,
    pub look: u32,
    pub wrath: u32,
    pub hp: f32,
    pub last: P,
    #[serde(serialize_with = "crate::digest::visual")]
    pub prev: P,
    pub yaw: f32,
    #[serde(serialize_with = "crate::digest::visual")]
    pub old_yaw: f32,
    pub max: f32,
    pub hurt: u32,
}
#[derive(Default, Serialize, Deserialize, Clone)]
pub struct Rite {
    pub seat: SeatId,
    pub id: u32,
    #[serde(with = "crate::kinds::fixed::forms")]
    pub form: usize,
    pub clip: usize,
    pub start: u32,
    pub origin: P,
    pub target: P,
    pub yaw: f32,
    pub might: f32,
    pub victims: Vec<u32>,
    pub counter: Vec<u32>,
}
impl State {
    pub fn actor_spec<'a>(&self, r: &'a Rules, k: UnitKind) -> &'a Spec {
        let unit = &r.units[k];
        if self.war.mode == SYNC { unit.simultaneous.as_deref().unwrap_or(unit) } else { unit }
    }
    pub fn war_valid(&self, r: &Rules) -> bool {
        let w = &self.war;
        if w.mode > BATTLE || w.tier >= r.war.hard.might.len() || w.actors.len() > 5 || w.rites.len() > MAX_RITES {
            return false;
        }
        if w.serial >= u32::MAX - 10000
            || (w.mode != 0 && w.fallen > 5)
            || w.fallen > self.next_id as usize
            || self.units.iter().any(|u| {
                u.alive()
                    && lord(u.k)
                    && !w
                        .actors
                        .iter()
                        .any(|a| a.id == u.id && UnitKind::LORDS.get(a.form) == Some(&u.k) && a.clip != DEATH)
            })
        {
            return false;
        }
        w.actors.iter().enumerate().all(|(i, a)| {
            self.mode.valid_id(a.seat)
                && a.form < UnitKind::LORDS.len()
                && a.clip < r.war.forms[a.form].clips.len()
                && a.start <= self.step
                && a.last.inside()
                && a.prev.inside()
                && a.max > 0.
                && a.hurt <= self.step
                && a.hp <= a.max
                && w.actors[..i].iter().all(|b| slot(b.form) != slot(a.form) && b.id != a.id)
                && (a.clip == DEATH
                    || self
                        .units
                        .iter()
                        .any(|u| u.id == a.id && u.seat == a.seat && u.k == UnitKind::LORDS[a.form] && u.alive()))
        }) && w.rites.iter().all(|a| {
            self.mode.valid_id(a.seat)
                && a.form < 5
                && a.clip >= ULT
                && a.clip < r.war.forms[a.form].clips.len()
                && a.start <= self.step
                && a.id > 0
                && a.id <= w.serial
                && a.might > 0.
                && a.might < 100.
                && a.origin.inside()
                && a.victims.len() <= MAX_BODIES
                && a.counter.len() <= MAX_BODIES
        })
    }
}
impl Sim {
    fn valid_formation(r: &Rules, formation: &[f32], style: u8, tier: usize) -> bool {
        if r.war.drill.iter().any(|a| a.target == 0 || a.target > 4000)
            || formation.len() != 14000 * 7
            || r.war.lineup.len() != 14000
            || !matches!(style, SYNC | BATTLE)
            || tier >= r.war.hard.life.len()
        {
            return false;
        }
        !formation.as_chunks::<7>().0.iter().enumerate().any(|(i, q)| {
            let k = r.war.lineup[i];
            let present = if i < 10000 {
                matches!(k, UnitKind::WALKER | UnitKind::WALKER_B | UnitKind::RUNNER | UnitKind::FATTY)
            } else {
                matches!(k, UnitKind::RANGER | UnitKind::GUARD | UnitKind::SNIPER | HAMMER)
            };
            !present || !P(q[0], q[1]).in_grid(crate::world::ARENA) || !q.iter().all(|v| v.is_finite()) || q[2] <= 0.
        })
    }
    pub fn five(&mut self, r: &Rules, formation: &[f32], style: u8, tier: usize) -> bool {
        if !Self::valid_formation(r, formation, style, tier) {
            return false;
        }
        self.start(r, 3, 1., false);
        self.s.units.clear();
        self.s.heavy = true;
        self.s.war.mode = style;
        self.s.war.tier = if style == SYNC { 2 } else { tier };
        self.s.waves[0].next = 600 * HZ;
        self.s.units.reserve(14005);
        for (i, q) in formation.as_chunks::<7>().0.iter().enumerate() {
            let k = r.war.lineup[i];
            self.s.spawn(r, if i < 10000 { self.s.raider() } else { self.s.acting }, k, P(q[0], q[1]), false);
            let u = self.s.units.last_mut().unwrap();
            if style == SYNC {
                u.hp = q[2];
                u.max = u.hp;
                u.scale = q[3];
            }
            u.yaw = q[4];
            u.phase = math::rem_euclid(q[5], 1.);
            u.cool = ticks(q[6]);
        }
        self.place_lords(r, style, tier);
        self.near.rebuild(&self.s.units);
        // Troops are spawned in the exact benchmark formation. Leave the campaign forest intact on other maps.
        for tree in &mut self.s.trees {
            self.near.visit(tree.p, 4., |i| {
                if tree.p.dist2(self.s.units[i].pos) < 16. {
                    tree.stock = 0;
                    return false;
                }
                true
            });
        }
        self.field.rebuild(&self.s, r);
        self.s.emit(Event::Wave(0));
        true
    }
    fn place_lords(&mut self, r: &Rules, style: u8, tier: usize) {
        for (i, a) in r.war.drill.iter().enumerate() {
            let p = P(a.x, a.z);
            self.s.spawn(r, self.s.raider(), UnitKind::LORDS[i], p, false);
            let j = self.s.units.len() - 1;
            let u = &mut self.s.units[j];
            u.hp = if style == SYNC { a.hp } else { u.max * r.war.hard.life[tier] };
            u.max = u.hp;
            u.yaw = a.yaw;
            u.hide = 4. * r.war.bond.hide;
            let mut actor = Lord {
                seat: u.seat,
                form: i,
                id: u.id,
                last: p,
                prev: p,
                yaw: u.yaw,
                old_yaw: u.yaw,
                hp: u.hp,
                max: u.max,
                ..Lord::default()
            };
            let q = &self.s.units[10000 + a.target - 1];
            actor.mark = q.id;
            actor.target = q.pos;
            if style == SYNC {
                self.s.begin_rite(r, &mut actor, ULT, 5);
            }
            self.s.war.actors.push(actor);
        }
    }
}
