//! A lord walks through trees. Use the shared fort routes where a cliff
//! or a keep blocks the straight line, and turn a blocking wall into prey.
use super::*;
use crate::war::Lord;

impl Sim {
    pub(super) fn clear_for_lord(&self, a: &Lord) -> bool {
        self.lord_line(a.last, a.target, a.seat, a.mark)
    }
    fn lord_line(&self, p: P, q: P, seat: SeatId, mark: u32) -> bool {
        let count = math::ceil(math::sqrt(p.dist2(q)) * 2.) as u32;
        (1..=count).all(|j| {
            let f = j as f32 / count as f32;
            let v = p.offset((q.0 - p.0) * f, (q.1 - p.1) * f);
            let i = v.cell();
            self.field.pass(v, seat) || self.field.trees[i].is_some() || self.field.cells[i] == mark
        })
    }
    fn footfall(&mut self, r: &Rules, u: &Body) {
        let radius = r.units[u.k].body + r.unsealed.hunt.trample;
        let n = math::ceil(radius) as i32;
        for z in -n..=n {
            for x in -n..=n {
                let cell = u.pos.offset(x as f32, z as f32).cell();
                if let Some(i) = self.field.trees[cell]
                    && self.s.trees[i].p.dist2(u.pos) < math::square(radius)
                {
                    self.s.trees[i].stock = 0;
                    self.field.trees[cell] = None;
                    self.field.cells[cell] = 0;
                    self.field.glances.forget();
                    self.changed = true;
                }
            }
        }
    }
    fn next_step(&mut self, r: &Rules, a: &Lord, u: &Body, trail: &mut Trail) -> P {
        let t = self.s.step;
        let q = a.target;
        if self.lord_line(u.pos, q, u.seat, a.mark) {
            return q;
        }
        let way = &r.unsealed.way;
        if trail.route.is_none_or(|(p, at)| p.dist2(q) > 16. || t - at > ticks(way.plan)) {
            trail.route = Some((q, t));
        }
        let next = self.field.walk(u.seat, u.pos, trail.route.map(|v| v.0));
        if next == u.pos { self.field.walk(u.seat, u.pos, None) } else { next }
    }
    pub(super) fn walk_lord(&mut self, r: &Rules, a: &mut Lord, u: &mut Body, trail: &mut Trail) {
        let t = self.s.step;
        let f = &r.war.forms[a.form];
        let way = &r.unsealed.way;
        let next = self.next_step(r, a, u, trail);
        let dest = a.target;
        a.target = next;
        Self::lean(f, a, 1.);
        a.target = dest;
        let haste = if a.wrath > t { 1. + r.war.bond.haste } else { 1. };
        let rush = if a.mark == 0 && t.saturating_sub(u.hit.max(u.swing)) > ticks(way.out) { way.hurry } else { 1. };
        let speed = self.chilled_speed(r, u).max(r.war.hard.slowed) * f.speed * haste * rush;
        let q = u.pos.along(u.pos.aim(next), (speed * DT).min(math::sqrt(next.dist2(u.pos))));
        if a.clip != war::WALK {
            a.clip = war::WALK;
            a.start = t;
        }
        let cell = q.cell();
        let bar = self.field.cells[cell];
        if self.field.pass(q, u.seat) || self.field.trees[cell].is_some() {
            u.pos = q;
            self.footfall(r, u);
        } else if let Some(p) = self.victim(u.seat, bar) {
            trail.bars = bar;
            a.mark = bar;
            a.target = p;
            a.look = t;
        }
        self.check_trail(r, a, u, trail, cell)
    }
    fn check_trail(&self, r: &Rules, a: &mut Lord, u: &mut Body, trail: &mut Trail, cell: usize) {
        let t = self.s.step;
        let way = &r.unsealed.way;
        if u.pos.dist2(trail.stood) > 4. {
            trail.stood = u.pos;
            trail.at = t;
        }
        let stranded = self.field.dist[cell] == u16::MAX;
        let limit = if stranded { way.stuck } else { way.lost };
        if t - trail.at >= ticks(limit) {
            if let Some(cell) = (0..self.field.cells.len())
                .filter(|&i| {
                    i != cell
                        && self.field.cells[i] == 0
                        && self.field.dist[i] != u16::MAX
                        && self.s.inside(P::center(i))
                })
                .min_by(|&i, &j| u.pos.dist2(P::center(i)).total_cmp(&u.pos.dist2(P::center(j))))
            {
                u.pos = P::center(cell);
                u.prev = u.pos;
                a.prev = u.pos;
            }
            trail.route = None;
            trail.stood = u.pos;
            trail.at = t;
        }
    }
    /// A leap may finish in a pocket. Ease back onto reachable ground.
    pub(crate) fn land_lord(&self, r: &Rules, a: &Lord, u: &mut Body) {
        if a.clip > war::WALK || self.s.buried(r, a) {
            return;
        }
        let lost = self.field.dist[u.pos.cell()] == u16::MAX;
        let t = self.s.step;
        if self.field.free(u.pos)
            && !(lost && a.clip == war::IDLE && a.mark == 0 && t.saturating_sub(a.start) > ticks(r.unsealed.way.shut))
        {
            return;
        }
        if let Some(p) = self.field.opening_if(u.pos, |v| self.s.inside(v) && self.field.dist[v.cell()] != u16::MAX) {
            let n = (r.unsealed.hunt.slide * DT).min(math::sqrt(u.pos.dist2(p)));
            u.pos = u.pos.along(u.pos.aim(p), n);
        }
    }
}
