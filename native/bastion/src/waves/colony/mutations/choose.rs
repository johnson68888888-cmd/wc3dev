//! Count weapons only at observation time. Hidden troops never enter the
//! score, and a building's classification lasts no longer than its report.
use super::*;

#[derive(Clone, Copy, Serialize, Deserialize)]
pub(in crate::waves::colony) enum Defense {
    Ice,
    Wall,
    Pierce,
    Fire,
}

impl Defense {
    pub fn from(b: &Site, spec: &Spec) -> Option<Self> {
        if b.k == B::FROST {
            Some(Self::Ice)
        } else if b.wall() {
            Some(Self::Wall)
        } else if b.k == B::BRAZIER {
            Some(Self::Fire)
        } else if spec.damage > 0. && spec.attack == DamageKind::PIERCE {
            Some(Self::Pierce)
        } else {
            None
        }
    }
}
#[derive(Default, Clone, Copy)]
pub(in crate::waves::colony) struct Counters {
    total: f32,
    magic: f32,
    normal: f32,
    pierce: f32,
    fire: f32,
}
impl Counters {
    pub fn count(&mut self, r: &Rules, u: &Body) {
        self.total += 1.;
        let atk = r.units[u.k].attack;
        if atk == DamageKind::MAGIC || u.k == UnitKind::FROST_KNIGHT {
            self.magic += 1.;
        }
        if atk == DamageKind::NORMAL && !u.hero() {
            self.normal += 1.;
        }
        if atk == DamageKind::PIERCE {
            self.pierce += 1.;
        }
        if u.k == UnitKind::FIREBEARER || u.k == r.colony.mutations.caldera {
            self.fire += 1.;
        }
    }
}
impl Colony {
    pub(super) fn priorities(&self, r: &Rules, s: &State, wave: u32) -> [f32; 8] {
        let mut seen = self.sighted;
        let (mut walls, mut guns) = (0., 0.);
        for b in &self.reports {
            if b.fire > 0. {
                guns += 1.;
            }
            match b.defense {
                Some(Defense::Ice) => seen.magic += 1.,
                Some(Defense::Wall) => walls += 1.,
                Some(Defense::Pierce) => seen.pierce += 1.,
                Some(Defense::Fire) => seen.fire += 1.,
                None => {}
            }
        }
        let mut need = [0.; 8];
        let m = &r.colony.mutations;
        need[Coldbone as usize] = seen.magic / (m.sample + 1.);
        need[Rotblood as usize] = seen.normal / m.sample.max(seen.total * 2.);
        need[Hide as usize] = seen.pierce / m.sample.max(seen.total + guns).max(walls);
        need[Siege as usize] = (walls + guns) / (m.defenses + guns);
        need[Fireproof as usize] = seen.fire / m.fire;
        need[Infection as usize] = (seen.total / m.army).min(1.) * m.army_weight;
        if wave > 0 && s.sites.iter().any(|b| b.seat == s.acting && b.k == B::NEST && b.ready()) {
            let wave = wave as f32;
            need[Giantnest as usize] = wave / (wave + m.sample) / (self.research.lost as f32 + 1.);
            let cost = m.rows[Hatch as usize].essence;
            let excess = self.goods[0] - self.reserve(r) - cost - m.brood;
            if excess > 0 {
                need[Hatch as usize] = excess as f32 / (excess + cost) as f32;
            }
        }
        need
    }
}
impl Sim {
    pub(in crate::waves::colony) fn adapt(&mut self, r: &Rules, i: usize) {
        let seat = self.s.acting;
        let Some(c) = self.s.seats[seat].colony.as_ref() else { return };
        if !c.research.room(r, &self.s) {
            return;
        }
        let mut pools = self
            .s
            .sites
            .iter()
            .filter(|b| {
                b.seat == seat && b.k == B::POOL && b.ready() && !c.research.jobs.iter().any(|j| j.pool == b.id)
            })
            .map(|b| b.id)
            .collect::<Vec<_>>();
        if pools.is_empty() {
            return;
        }
        pools.sort_unstable();
        let mut need = c.priorities(r, &self.s, self.s.waves[i].number);
        for pool in pools {
            let c = self.s.seats[seat].colony.as_ref().unwrap();
            if !c.research.room(r, &self.s) {
                break;
            }
            let budget = c.goods[0] - c.reserve(r);
            let mut best = 0.;
            let mut choice = None;
            for k in KEYS {
                let score = need[k as usize];
                if score > best && !c.research.known(k) && budget >= r.colony.mutations.rows[k as usize].essence {
                    best = score;
                    choice = Some(k);
                }
            }
            let Some(kind) = choice else { break };
            need[kind as usize] = 0.;
            if self.direct_horde(r, seat, Action::Mutate { pool, kind }).is_err() {
                break;
            }
        }
    }
}
