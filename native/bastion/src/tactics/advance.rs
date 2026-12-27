//! Execute a single command per owner and step. Cursor changes never alter the destination of a running command.
use super::*;
use crate::math;
impl Sim {
    pub fn advance_orders(&mut self, r: &Rules) {
        if self.s.tactics.plans.is_empty() {
            return;
        }
        let mut plans = std::mem::take(&mut self.s.tactics.plans);
        plans.retain(|id, plan| {
            let Some(&i) = self.near.index_of(id) else { return false };
            let mut u = self.s.units[i];
            if !u.alive() || !(self.s.teams.guided(u.seat)) || u.post > 0 {
                return false;
            }
            if u.stun > self.s.step || u.rise > self.s.step || u.hero() && self.s.seats[u.seat].leader.busy() {
                return true;
            }
            let keep = self.as_seat(u.seat, |g| g.advance_order(r, &mut u, plan));
            self.s.units[i] = u;
            keep
        });
        self.s.tactics.plans = plans;
    }
    fn advance_order(&self, r: &Rules, u: &mut Body, p: &mut Plan) -> bool {
        let a = p.current;
        if a.portal > 0 && u.portal == 0 && u.goal.is_none() {
            return p.next(u);
        }
        if a.kind != Intent::Move {
            let d = &r.units[u.k];
            let range = self.stats(r, u).range;
            let mark = if a.kind == Intent::Focus {
                self.near.index_of(&a.mark).copied().filter(|&i| {
                    self.s.enemy(self.s.units[i].seat) && self.s.units[i].alive() && self.s.visible(self.s.units[i].pos)
                })
            } else {
                let reach = if d.hand_to_hand() { r.soldier.melee_acquire.max(range) } else { range };
                self.aim_at(r, u.pos, reach, d.min).filter(|&i| self.s.visible(self.s.units[i].pos))
            };
            if let Some(index) = mark {
                let target = self.s.units[index];
                let delta = u.pos.dist2(target.pos);
                let reach = range + if d.hand_to_hand() { (r.units[target.k].body - 0.35).max(0.) } else { 0. };
                let ready = delta <= math::square(reach)
                    && delta >= math::square(d.min)
                    && self.clear_shot(r, u.pos, target.pos);
                if ready {
                    p.stuck = 0;
                    u.victim = target.id;
                    u.goal = None;
                    return true;
                }
                if delta >= math::square(d.min) {
                    u.victim = target.id;
                    u.goal = Some(target.pos);
                    return self.progressing(r, p, u) || p.next(u);
                }
                if a.kind == Intent::Focus {
                    let away = target.pos.along(target.pos.aim(u.pos), d.min + r.soldier.post_tol);
                    if self.s.inside(away) && self.field.pass(away, u.seat) {
                        u.victim = target.id;
                        u.goal = Some(away);
                        return self.progressing(r, p, u) || p.next(u);
                    }
                    return p.next(u);
                }
            } else if a.kind == Intent::Focus {
                return p.next(u);
            }
        }
        u.victim = 0;
        u.goal = Some(a.anchor);
        let close = u.pos.dist2(a.slot) <= math::square(r.soldier.arrive);
        if close && u.portal == 0 || !self.progressing(r, p, u) {
            return p.next(u);
        }
        true
    }
    fn progressing(&self, r: &Rules, p: &mut Plan, u: &Body) -> bool {
        let moved = u.pos.dist2(u.prev);
        let min = r.units[u.k].speed * DT * r.soldier.stuck_frac;
        if moved >= min * min || u.goal.is_none() {
            p.stuck = 0
        } else {
            p.stuck += 1
        }
        p.stuck <= ticks(r.soldier.stuck_t)
    }
}
