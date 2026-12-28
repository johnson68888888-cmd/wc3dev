//! Keep one reverse field per command. A blocked formation slot can reuse that field from its other end.
use super::*;
use crate::math;
use crate::space::Field;
impl Sim {
    pub fn directive(&mut self, r: &Rules, u: &Body) -> Option<P> {
        let plan = self.s.tactics.plans.get_mut(&u.id)?;
        let goal = u.goal?;
        if u.victim != 0 {
            if !u.target_site && (plan.current.kind != Intent::Focus || self.field.straight(u.seat, u.pos, goal)) {
                return Some(goal);
            }
            return Some(self.field.walk(u.seat, u.pos, Some(goal)));
        }
        let slot = plan.current.slot;
        if self.s.step >= plan.retry || plan.stuck > 8 {
            plan.retry = self.s.step + 8 + u.id % 4;
            if self.field.straight(u.seat, u.pos, slot) {
                plan.trail.clear();
                plan.trail.push(slot);
            } else if plan.stuck > 8
                || plan.trail.len() < 2
                || plan.trail.last().is_some_and(|&p| !self.field.straight(u.seat, u.pos, p))
            {
                plan.trail.clear();
                let split = math::sqrt(slot.dist2(goal)) + r.soldier.chase.direct;
                if slot.dist2(goal) > 0.5 && u.pos.dist2(goal) <= split * split {
                    self.field.branch(u.seat, u.pos, slot, goal, &mut plan.trail)
                }
            }
        }
        while plan.trail.len() > 1 && plan.trail.last().unwrap().dist2(u.pos) <= 0.54 * 0.54 {
            plan.trail.pop();
        }
        if let Some(&next) = plan.trail.last() {
            return Some(next);
        }
        Some(self.field.walk(u.seat, u.pos, Some(goal)))
    }
}
impl Field {
    // A default rally is just a short step away from a door. Do not select a free
    // tile on the opposite side of a wall or a cliff. Explicit player rallies still pathfind.
    pub fn exit(&self, seat: SeatId, p: P, spread: f32, step: f32) -> Option<P> {
        for ahead in [step, step * 0.6, step * 0.4] {
            for (dx, dz) in
                [(spread, ahead), (ahead, -spread), (-ahead, spread), (0., ahead), (ahead, 0.), (-ahead, 0.)]
            {
                let q = p.offset(dx, dz);
                if self.pass(q, seat) && self.straight(seat, p, q) {
                    return Some(q);
                }
            }
        }
        None
    }
    pub(crate) fn straight(&self, seat: SeatId, p: P, q: P) -> bool {
        let span = math::ceil(math::sqrt(p.dist2(q)) * 2.).max(1.);
        let delta = P((q.0 - p.0) / span, (q.1 - p.1) / span);
        for i in 1..=span as usize {
            if !self.pass(p.offset(delta.0 * i as f32, delta.1 * i as f32), seat) {
                return false;
            }
        }
        true
    }
    fn branch(&mut self, seat: SeatId, p: P, slot: P, anchor: P, out: &mut Vec<P>) {
        if !self.pass(slot, seat) {
            return;
        }
        out.push(slot);
        let mut q = P::center(slot.cell());
        let mut past = P::default();
        for _ in 0..510 {
            let m = self.walk(seat, q, Some(anchor));
            let dir = P(m.0 - q.0, m.1 - q.1);
            if dir != past && q.dist2(slot) > 0.01 {
                out.push(q);
                if self.straight(seat, p, q) {
                    return;
                }
            }
            if m == q || m == anchor {
                break;
            }
            past = dir;
            q = m
        }
        if self.straight(seat, p, anchor) { out.push(anchor) } else { out.clear() }
    }
}
