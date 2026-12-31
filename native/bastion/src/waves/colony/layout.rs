//! Build on level, walkable plots. A nest always has a door on the same land as a living enemy.
use super::*;
use crate::space::footprint;
use std::f32::consts::TAU;

fn centered(p: P, d: &Spec) -> P {
    let at = |x: f32, w: i32| if w % 2 == 0 { math::round(x) } else { math::floor(x) + 0.5 };
    P(at(p.0, d.width), at(p.1, d.depth))
}
impl Sim {
    fn ground(&self, r: &Rules, k: Building, p: P, initial: bool) -> bool {
        let d = &r.buildings[k];
        let Some(board) = &self.board else { return false };
        let pad = d.width.max(d.depth) as f32 * 0.5 + 1.;
        if !self.s.inside(p.offset(pad, pad)) || !self.s.inside(p.offset(-pad, -pad)) || centered(p, d) != p {
            return false;
        }
        let h = board.sample(p);
        let clears = nest(k) || r.colony.plot(k).is_some_and(|d| d.fells);
        if footprint(p, d.dims(false))
            .any(|i| !board.buildable(i, h) || self.field.cells[i] != 0 && !(clears && self.field.trees[i].is_some()))
        {
            return false;
        }
        if self.s.units.iter().any(|u| {
            u.alive() && (u.pos.0 - p.0).abs() < d.width as f32 * 0.5 && (u.pos.1 - p.1).abs() < d.depth as f32 * 0.5
        }) {
            return false;
        }
        if initial && self.s.sites.iter().any(|b| b.p.dist2(p) < math::square(r.colony.nests.spacing)) {
            return false;
        }
        let rim = (d.width + 2, d.depth + 2);
        let mut exit = false;
        let mut blocked = false;
        for i in footprint(p, rim) {
            let q = P::center(i);
            if (q.0 - p.0).abs() < d.width as f32 * 0.5 && (q.1 - p.1).abs() < d.depth as f32 * 0.5 {
                continue;
            }
            exit |= self.field.cells[i] == 0 && self.field.dist[i] != u16::MAX;
            blocked |= self.field.cells[i] != 0 && self.field.trees[i].is_none();
        }
        exit && !blocked
    }
    fn apart(&self, r: &Rules, p: P, gap: f32, edge: f32) -> bool {
        let layer = &r.maps[self.s.trip.unwrap().key].layer;
        !layer.camps.iter().any(|c| c.p().dist2(p) < math::square(gap))
            && !layer.sites.iter().any(|b| b.p().dist2(p) < math::square(edge))
    }
    fn far(&self, p: P) -> f32 {
        self.s
            .sites
            .iter()
            .filter(|b| b.k == CC && b.hp > 0.)
            .map(|b| math::sqrt(p.dist2(b.p)))
            .fold(f32::MAX, f32::min)
    }
    fn find_nest(&self, r: &Rules, k: Building, c: &mut Colony) -> Option<P> {
        let n = &r.colony.nests;
        let a = &r.colony.raise;
        let half = self.s.width() as f32 * 0.5;
        let reach = half - n.edge;
        let d = &r.buildings[k];
        let mut candidates = Vec::new();
        let mut add = |q| {
            let p = centered(q, d);
            let far = self.far(p);
            if p.0.abs().max(p.1.abs()) > reach || far < half * n.near || !self.ground(r, k, p, true) {
                return;
            }
            let room = (0..a.tries)
                .filter(|&j| {
                    let q = p.along(TAU * j as f32 / a.tries as f32, n.clearing);
                    self.field.free(q) && self.field.dist[q.cell()] < u16::MAX
                })
                .count();
            let score = far / half + room as f32 * n.room_pull / a.tries as f32;
            candidates.push((p, score));
        };
        let count = if k == B::HIVE { n.scouted } else { n.tries };
        for _ in 0..count {
            add(P((c.dice.unit() * 2. - 1.) * reach, (c.dice.unit() * 2. - 1.) * reach))
        }
        // A random search can miss the few usable plateaux on a compact or heavily wooded map.
        if candidates.is_empty() {
            let stride = d.width.min(d.depth) as usize;
            for x in (-reach as i32..=reach as i32).step_by(stride) {
                for z in (-reach as i32..=reach as i32).step_by(stride) {
                    let p = centered(P(x as f32, z as f32), d);
                    if self.far(p) >= half * n.near && self.ground(r, k, p, true) {
                        candidates.push((p, self.far(p) / half))
                    }
                }
            }
        }
        if k == B::HIVE {
            candidates.sort_by(|a, b| b.1.total_cmp(&a.1))
        }
        [n.camp_gap, a.camp_gap]
            .into_iter()
            .find_map(|gap| candidates.iter().find(|(p, _)| self.apart(r, *p, gap, gap)).map(|a| a.0))
    }
    pub(super) fn found_nests(&mut self, r: &Rules, id: SeatId, c: &mut Colony) {
        let n = &r.colony.nests;
        for i in 0..=n.start {
            let k = if i == 0 { B::HIVE } else { B::NEST };
            let Some(p) = self.find_nest(r, k, c) else { break };
            self.erect_den(r, id, k, p, true, c);
            for &kind in &n.guards {
                let [a, b] = n.guard_r;
                let spot = p.along(TAU * c.dice.unit(), a + c.dice.unit() * (b - a));
                if let Some(q) =
                    self.field.opening_if(spot, |q| self.s.inside(q) && self.field.dist[q.cell()] < u16::MAX)
                    && self.s.units.len() < MAX_BODIES
                {
                    self.s.spawn(r, id, kind, q, true)
                }
            }
        }
    }
    pub(super) fn erect_den(&mut self, r: &Rules, seat: SeatId, k: Building, p: P, free: bool, c: &mut Colony) {
        let d = &r.buildings[k];
        let id = self.s.next();
        let left = if free { 0 } else { r.preset.build_ticks(d.seconds) };
        let hp = if free { d.hp } else { d.hp * r.colony.hp };
        self.s.sites.push(Site { seat, id, k, p, hp, left, ..Default::default() });
        if nest(k) {
            for tree in &mut self.s.trees {
                if p.dist2(tree.p) <= math::square(r.colony.nests.clearing) {
                    tree.stock = 0
                }
            }
        }
        if d.zone > 0. {
            // With the wider camp the rot counts from the walls of its source, as in the web game.
            let half = if r.colony.expansion { d.width as f32 * 0.5 } else { 0. };
            let size = d.zone + half;
            c.rot.push(Claim {
                owner: id,
                p,
                size,
                grown: if free { size } else { 0. },
                since: self.s.step + left,
                lost: 0,
            })
        }
        if r.colony.plot(k).is_some_and(|d| d.fells) {
            self.fell(p, d);
        }
        if free {
            self.field.rebuild(&self.s, r);
        } else {
            c.built += 1;
            self.changed = true;
            self.s.emit(Event::Placed);
        }
    }
    /// The trees under a building and those that would close its rim.
    fn fell(&mut self, p: P, d: &Spec) {
        let (w, z) = (d.width as f32 * 0.5 + 1., d.depth as f32 * 0.5 + 1.);
        for i in 0..self.s.trees.len() {
            let t = &self.s.trees[i];
            if t.stock > 0 && (t.p.0 - p.0).abs() < w && (t.p.1 - p.1).abs() < z {
                self.topple(i)
            }
        }
    }
    pub(super) fn plot_at(&self, r: &Rules, pos: P, k: Building, angle: f32, dist: f32) -> Option<P> {
        let q = centered(pos.along(angle, dist), &r.buildings[k]);
        (self.ground(r, k, q, false) && (!nest(k) || self.expansion(r, q))).then_some(q)
    }
    fn expansion(&self, r: &Rules, p: P) -> bool {
        let a = &r.colony.raise;
        self.far(p) >= a.cc_gap
            && self.apart(r, p, a.camp_gap, a.site_gap)
            && !self.s.sites.iter().any(|b| nest(b.k) && b.p.dist2(p) < math::square(a.reach[0]))
    }
    pub(super) fn raise_site(&mut self, r: &Rules, c: &mut Colony, k: Building, p: P, home: u32) -> Answer {
        let seat = self.s.acting;
        let source = |b: &&Site| nest(b.k) || k != B::NEST && r.buildings[b.k].zone > 0.;
        let n = self.s.sites.iter().find(|b| b.seat == seat && b.ready() && b.id == home).filter(source);
        let n = n.ok_or("尸巢已毁")?;
        let plot = r.colony.plot(k).ok_or("无效的建筑")?;
        if k == B::HIVE || !c.can_pay(plot.goods) || !self.ground(r, k, p, false) {
            return Err("无法建造");
        }
        let own = |b: &&Site| b.seat == seat && b.hp > 0.;
        if !c.unlocked(r, &self.s, k) {
            return Err("需要先完成前置建筑");
        }
        if k == B::NEST {
            let a = &r.colony.raise;
            if !self.expansion(r, p)
                || n.p.dist2(p) > math::square(a.reach[1])
                || self.s.sites.iter().filter(own).filter(|b| nest(b.k)).count() >= r.colony.nests.max
            {
                return Err("无法扩建尸巢");
            }
            if let Some((id, q, end)) = c.lane {
                if id != home || q != p || end > self.s.step {
                    return Err("腐土尚未抵达");
                }
                c.lane = None;
            } else {
                c.lane = Some((home, p, self.s.step + ticks(math::sqrt(n.p.dist2(p)) / r.colony.rot.grow)));
                return Ok(());
            }
        } else if !c.takes(r, k, p) {
            return Err("只能在腐土上建造");
        }
        c.pay(plot.goods);
        self.erect_den(r, seat, k, p, false, c);
        Ok(())
    }
    pub(super) fn grow_sites(&mut self, r: &Rules, id: SeatId, c: &mut Colony) {
        for b in self.s.sites.iter_mut().filter(|b| b.seat == id && b.hp > 0.) {
            if b.left > 0 {
                let d = &r.buildings[b.k];
                b.hp = (b.hp + d.hp * (1. - r.colony.hp) / b.time(d, r) as f32).min(d.hp);
                b.left -= 1;
                if b.left == 0 {
                    self.s.events.push(self.s.step, Event::Built(b.id))
                }
            }
        }
        if let Some((id, p, t)) = c.lane
            && t <= self.s.step
            && (!self.s.sites.iter().any(|b| b.id == id && b.hp > 0.) || !self.ground(r, B::NEST, p, false))
        {
            c.lane = None
        }
    }
}
