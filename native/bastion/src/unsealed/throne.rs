//! A separate throne for each director. The king and father each enter
//! once, except when a paid endless ritual earns another life.
use super::breach::Ruin;
use super::revival::Trial;
use super::*;

#[derive(Default, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Throne {
    pub waiting: std::collections::VecDeque<super::queue::Waiting>,
    pub king: u32,
    pub father: u32,
    pub ruin: Option<Box<Ruin>>,
    pub trial: Option<Box<Trial>>,
}
impl Throne {
    pub fn empty(&self) -> bool {
        self.waiting.is_empty() && self.king == 0 && self.father == 0 && self.trial.is_none() && self.ruin.is_none()
    }
}
impl State {
    pub(crate) fn father_power(&self, r: &Rules, u: &Body) -> f32 {
        let d = &r.unsealed.hell;
        d.power * if u.hp <= u.max * d.fury_at { d.fury } else { 1. }
    }
    pub(crate) fn enthrone(&mut self, r: &Rules, i: usize, father: bool, p: P) {
        let seat = self.mode.waves[i].seat;
        let d = &r.unsealed.hell;
        let k = if father { d.father } else { KING };
        let city = self
            .alive_cities()
            .find(|&id| self.teams.hostile(id, seat))
            .map(|id| self.mode.slot(id).spawn)
            .unwrap_or_default();
        self.spawn(r, seat, k, p, false);
        let u = self.units.last_mut().unwrap();
        u.yaw = p.aim(city);
        if father {
            self.waves[i].throne.father = u.id;
            u.growth = 0.;
            u.hp = d.hp * r.preset.zombie_hp * self.journey.enemy_hp(r, k);
            u.max = u.hp;
            u.power = d.power;
            self.emit(Event::Dispatch(crate::dispatch::Notice::Father { stage: 0, p }));
        } else {
            self.waves[i].throne.king = u.id;
            if let Some(c) = self.seats[seat].colony.as_mut() {
                c.king_out = true;
            }
        }
    }
}
impl Sim {
    pub(crate) fn royal_entry(&mut self, r: &Rules, i: usize) -> bool {
        self.royal_entry_for(r, i, self.s.waves[i].number)
    }
    pub(super) fn royal_entry_for(&mut self, r: &Rules, i: usize, number: u32) -> bool {
        if self.s.units.len() >= MAX_BODIES {
            return false;
        }
        let w = &self.s.waves[i];
        if self.s.difficulty < HELL {
            if !self.den_king(r, i) {
                self.arrive(r, i, Some(KING))
            }
            return true;
        }
        let father = self.s.father_wave(r, number);
        if (if father { w.throne.father } else { w.throne.king }) != 0 {
            return true;
        }
        let owner = self.s.mode.waves[i].seat;
        let door = (!father).then(|| self.hive_door(r, owner)).flatten();
        let Some(at) = door.or_else(|| {
            let p = self.wave_point(r, self.s.waves[i].direction, None);
            self.field.opening_if(p, |p| self.s.inside(p))
        }) else {
            return false;
        };
        if !self.s.can_arrive(r, owner, if father { r.unsealed.hell.father } else { KING }) {
            return false;
        }
        self.s.enthrone(r, i, father, at);
        true
    }
    pub(super) fn hive_door(&self, r: &Rules, seat: SeatId) -> Option<P> {
        let b = self.s.sites.iter().find(|b| b.k == Building::HIVE && b.seat == seat && b.ready())?;
        let goal = self.s.seats[seat].colony.as_ref()?.objective.unwrap_or_default();
        let door = b.p.along(b.p.aim(goal), r.buildings[b.k].width as f32 * 0.5 + r.colony.door);
        self.field.opening_if(door, |p| self.s.inside(p) && self.field.dist[p.cell()] != u16::MAX)
    }
    /// Horde moves take their authored attack multiplier from wave growth.
    /// Pass the father's own power through that channel only for the duration
    /// of a cast. His hit points and armor never scale as a common soldier.
    pub(crate) fn sovereign_moves(&mut self, r: &Rules) {
        if self.s.difficulty < HELL || !self.s.waves.iter().any(|w| w.throne.father != 0) {
            return self.court_effects(r);
        }
        let d = &r.unsealed.hell;
        let rage = self.s.rage(r);
        let scale = self.s.wave_growth(r).1;
        let mut active = Vec::new();
        for i in 0..self.s.waves.len() {
            let id = self.s.waves[i].throne.father;
            let Some(&j) = self.near.index_of(&id) else { continue };
            let u = &self.s.units[j];
            if !u.alive() || u.k != d.father {
                continue;
            }
            let power = self.s.father_power(r, u);
            let furious = u.hp <= u.max * d.fury_at;
            let p = u.pos;
            let cap = if furious { u.max * d.fury_at } else { u.max };
            let changed = power > u.power;
            active.push((j, (u.hp + d.drain_cap).min(cap)));
            let u = &mut self.s.units[j];
            u.power = power;
            if scale > 0. && rage > 0. {
                u.growth = (power / rage - 1.) / scale;
            }
            if changed {
                self.s.emit(Event::Dispatch(crate::dispatch::Notice::Father { stage: 1, p }));
            }
        }
        self.court_effects(r);
        for (j, cap) in active {
            let u = &mut self.s.units[j];
            u.growth = 0.;
            u.hp = u.hp.min(cap);
        }
    }
}
