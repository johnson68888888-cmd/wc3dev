//! Promotion, tech and recruitment share the same base stat line and never compound an earlier increase.
use super::*;
use crate::math;
impl Knowledge {
    pub fn soldier(&self, r: &Rules, u: &Body, d: &mut Stats) {
        d.damage *= self.boost.damage;
        d.rate *= self.boost.rate;
        if !r.units[u.k].veteran(u.k) {
            return;
        }
        d.armor += self.boost.armor;
        d.hp = u.max;
        if u.score < r.studies.ranks[0].kills {
            return;
        }
        let mut add = 0.;
        for row in &r.studies.ranks {
            if u.score < row.kills {
                break;
            }
            add += row.dmg;
            d.crit += row.crit;
        }
        d.damage *= 1. + add;
        d.mul = d.mul.max(r.studies.rank_mul);
    }
    pub(super) fn refresh_soldier(&self, r: &Rules, u: &mut Body) {
        if !u.alive() || !r.units[u.k].veteran(u.k) {
            return;
        }
        let mut scale = 1.;
        for row in &r.studies.ranks {
            if u.score < row.kills {
                break;
            }
            scale += row.hp;
        }
        let max = math::round(r.units[u.k].hp * scale * self.boost.hp);
        u.hp = (u.hp + max - u.max).clamp(1., max);
        u.max = max;
    }
    fn credit(&self, r: &Rules, u: &mut Body, n: u32) -> bool {
        if !r.units[u.k].veteran(u.k) || !u.alive() {
            return false;
        }
        let before = u.score;
        u.score = u.score.saturating_add(n);
        let rank = r.studies.ranks.iter().any(|a| before < a.kills && a.kills <= u.score);
        if rank {
            self.refresh_soldier(r, u)
        }
        rank
    }
}
impl Sim {
    pub fn promote(&mut self, r: &Rules, id: u32, n: u32) {
        if id == 0 || n == 0 {
            return;
        }
        if let Some(&index) = self.near.index_of(&id) {
            let u = &mut self.s.units[index];
            if self.s.seats[self.s.acting].tech.credit(r, u, n) && !self.s.heavy {
                let p = u.pos;
                self.s.action(Act::Promotion, p, p, 1.15, 0.92);
            }
        } else {
            for u in self.s.sites.iter_mut().flat_map(|b| b.crew.iter_mut()) {
                if u.id == id {
                    self.s.seats[self.s.acting].tech.credit(r, u, n);
                    break;
                }
            }
        }
    }
}
