//! Execute a single command per owner and step. Cursor changes never alter the destination of a running command.
use super::*;
use crate::math;
use crate::targeting::Target;
impl Sim {
    pub fn advance_orders(&mut self, r: &Rules) {
        if self.s.tactics.plans.is_empty() {
            return;
        }
        let mut plans = std::mem::take(&mut self.s.tactics.plans);
        if plans.len() >= 128 {
            self.near.mark_bounds(&self.s.units, self.s.step);
        }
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
            self.near.update_mark(i, &u, self.s.step);
            self.s.units[i] = u;
            keep
        });
        self.near.clear_bounds();
        self.s.tactics.plans = plans;
    }
    fn advance_order(&mut self, r: &Rules, u: &mut Body, p: &mut Plan) -> bool {
        let a = p.current;
        if a.portal > 0 && u.portal == 0 && u.goal.is_none() {
            return p.next(u);
        }
        if a.kind != Intent::Move {
            let d = &r.units[u.k];
            let range = self.stats(r, u).range;
            let mark = if a.kind == Intent::Focus {
                self.marked_target(r, a.mark)
            } else {
                let reach = if d.hand_to_hand() { r.soldier.melee_acquire.max(range) } else { range };
                self.acquire(r, u.id, u.pos, reach, d)
                    .filter(|t| matches!(t, Target::Site(_)) || self.s.visible(t.pos(&self.s)))
            };
            if let Some(target) = mark {
                if let Some(ok) = self.engage(r, u, p, target, range) {
                    return ok;
                }
            } else if a.kind == Intent::Focus {
                return p.next(u);
            }
        }
        u.victim = 0;
        u.target_site = false;
        u.goal = Some(a.anchor);
        let close = u.pos.dist2(a.slot) <= math::square(r.soldier.arrive);
        if close && u.portal == 0 || !self.progressing(r, p, u) {
            return p.next(u);
        }
        true
    }
    fn engage(&mut self, r: &Rules, u: &mut Body, p: &mut Plan, mut target: Target, range: f32) -> Option<bool> {
        let d = &r.units[u.k];
        let mut q = target.contact(&self.s, r, u.pos);
        let mut delta = u.pos.dist2(q);
        let mut reach = range;
        if let Target::Unit(i) = target
            && d.hand_to_hand()
        {
            reach += (r.units[self.s.units[i].k].body - 0.35).max(0.);
        }
        let mut ready = delta <= math::square(reach) && self.clear_shot(r, u.pos, q);
        if !ready && self.s.opposing_sites() && (matches!(target, Target::Site(_)) || p.stuck > 3) {
            let next = self.field.walk(u.seat, u.pos, Some(target.pos(&self.s)));
            let block = self.field.cells[next.cell()];
            if block != 0
                && block != target.id(&self.s)
                && let Some(wall @ Target::Site(_)) = self.marked_target(r, block)
            {
                target = wall;
                q = wall.contact(&self.s, r, u.pos);
                delta = u.pos.dist2(q);
                ready = delta <= range * range && self.clear_shot(r, u.pos, q);
            }
        }
        u.victim = target.id(&self.s);
        u.target_site = matches!(target, Target::Site(_));
        if delta < math::square(d.min) {
            if p.current.kind != Intent::Focus && !u.target_site {
                return None;
            }
            let away = q.along(q.aim(u.pos), d.min + r.soldier.post_tol);
            if !self.s.inside(away) || !self.field.pass(away, u.seat) {
                return Some(p.next(u));
            }
            u.goal = Some(away);
        } else if ready {
            u.goal = None;
            p.stuck = 0;
            p.progress = None;
            return Some(true);
        } else {
            u.goal = Some(target.pos(&self.s))
        }
        Some(self.progressing(r, p, u) || p.next(u))
    }
    fn progressing(&self, r: &Rules, p: &mut Plan, u: &Body) -> bool {
        // Dense formations can shuffle at a narrow gate without actually advancing.
        // Stop contesting a blocked slot after a full movement window to let other ranks through.
        if self.s.combined() {
            let t = self.s.step;
            let (start, origin) = p.progress.get_or_insert((t, u.pos));
            if t.saturating_sub(*start) >= ticks(r.soldier.stuck_t) * 2 {
                if u.pos.dist2(*origin) < 1. {
                    return false;
                }
                *start = t;
                *origin = u.pos;
            }
        }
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
