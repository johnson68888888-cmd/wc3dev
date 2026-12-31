//! A growing nest supports nearby works. Burnt cells use the same sterile timer as fire and alchemy.
use super::*;
impl Colony {
    pub(super) fn on_soil(&self, p: P) -> bool {
        self.rot.iter().any(|a| a.grown > 0. && p.dist2(a.p) <= math::square(a.grown))
    }
    /// The same once every standing nest has spread as far as it can.
    pub(super) fn will_rot(&self, p: P) -> bool {
        self.rot.iter().any(|a| a.lost == 0 && p.dist2(a.p) <= math::square(a.size))
    }
    /// How far from its middle a building lets others stand.
    pub(super) fn reach(&self, site: u32) -> f32 {
        self.rot.iter().find(|a| a.owner == site).map_or(0., |a| a.size)
    }
    /// The spot is rotten and no part of the wall's.
    pub(super) fn takes(&self, r: &Rules, k: Building, p: P) -> bool {
        self.on_soil(p) && !self.expansion.outworks.claims(r, k, p)
    }
}
impl State {
    pub(crate) fn razed(&self, r: &Rules) -> bool {
        !self.mode.waves.is_empty()
            && self.mode.waves.iter().all(|src| {
                let id = src.seat;
                let Some(c) = &self.seats[id].colony else { return false };
                c.full
                    && c.fallen
                    && (self.endless(r)
                        || self.difficulty < crate::waves::HELL
                            && !self
                                .units
                                .iter()
                                .any(|u| u.seat == id && u.alive() && (u.k == KING || crate::war::lord(u.k))))
            })
    }
}
impl Sim {
    pub(crate) fn nest_lost(&mut self, r: &Rules, b: &Site) {
        let id = b.seat;
        let endless = self.s.endless(r);
        let Some(c) = self.s.seats[id].colony.as_mut() else { return };
        c.hatch.retain(|h| h.door != b.id);
        c.research.jobs.retain(|j| j.pool != b.id);
        c.research.born.retain(|&(door, _)| door != b.id);
        c.expansion.rites.lost(b);
        if b.k == B::NEST {
            c.research.lost += 1;
        }
        for a in &mut c.rot {
            if a.owner == b.id {
                a.lost = self.s.step;
                a.size = a.grown
            }
        }
        if !nest(b.k) {
            return;
        }
        if c.lane.is_some_and(|l| l.0 == b.id) {
            c.lane = None
        }
        c.fallen |= endless && b.k == B::HIVE || !self.s.sites.iter().any(|n| n.seat == id && nest(n.k) && n.hp > 0.);
        if b.k == B::HIVE && self.s.difficulty >= crate::waves::HELL && !endless {
            self.hell_breach(r, id, b.p);
            return;
        }
        if b.k == B::HIVE && !c.king_out && !endless && self.s.units.len() < MAX_BODIES {
            let door = b
                .p
                .along(b.p.aim(c.objective.unwrap_or_default()), r.buildings[b.k].width as f32 * 0.5 + r.colony.door);
            if let Some(p) = self.field.opening_if(door, |p| self.field.dist[p.cell()] != u16::MAX) {
                c.king_out = true;
                self.s.spawn(r, id, KING, p, false)
            }
        }
    }
    pub(super) fn rot_step(&mut self, r: &Rules, id: SeatId, c: &mut Colony) {
        let dt = r.colony.rot.tick as f32;
        let t = self.s.step;
        let soil = &r.colony.rot;
        self.grow_rot(r, c, t, dt);
        let active = |p: P| c.on_soil(p) && self.s.land.sterile.get(&p.cell()).is_none_or(|&v| t >= v);
        let mut totems = vec![];
        let mut alerts = vec![];
        for b in self.s.sites.iter_mut().filter(|b| b.seat == id && b.ready()) {
            if r.buildings[b.k].zone == 0. && r.colony.plot(b.k).is_some() && !active(b.p) {
                b.hp -= r.buildings[b.k].hp * soil.decay * dt
            }
            if b.k == B::TOTEM && b.hp > 0. {
                totems.push(b.p)
            }
            if b.hit > 0
                && t - b.hit <= HZ * soil.tick
                && let Some(d) = r.colony.plot(b.k)
                && d.alarm > 0.
            {
                alerts.push((b.p, math::square(d.alarm)))
            }
        }
        let all_in =
            self.s.mode.waves.iter().zip(&self.s.waves).any(|(a, w)| a.seat == id && self.s.last_wave(r, w.number));
        let (reach, heal, save) = r.colony.totem;
        for u in self.s.units.iter_mut().filter(|u| u.seat == id && u.alive() && u.camp == 0) {
            u.totem = None;
            if u.asleep && (c.fallen || all_in && c.on_soil(u.pos) || alerts.iter().any(|(p, d)| u.pos.dist2(*p) <= *d))
            {
                u.asleep = false
            }
            if active(u.pos) {
                let blessing = totems.iter().any(|p| p.dist2(u.pos) <= math::square(reach));
                if blessing {
                    u.totem = Some(save)
                }
                let rate = if blessing { heal } else { 1. };
                u.hp = (u.hp + soil.heal * u.max * dt * rate).min(u.max)
            }
        }
    }
    fn grow_rot(&self, r: &Rules, c: &mut Colony, t: u32, dt: f32) {
        let soil = &r.colony.rot;
        let growth = c.research.traits().factor(r, mutations::Kind::Giantnest);
        c.rot.retain_mut(|a| {
            if a.lost > 0 {
                a.grown = a.size * (1. - (t - a.lost) as f32 / ticks(soil.recede) as f32);
                return a.grown > 0.;
            }
            if t > a.since {
                a.grown = (a.grown + dt * soil.grow * growth).min(a.size)
            }
            true
        });
    }
    pub(super) fn collect_pit(&self, r: &Rules, id: SeatId, c: &mut Colony) {
        let (reach, cap) = r.colony.pit;
        if c.consumed >= cap || !self.s.sites.iter().any(|b| b.seat == id && b.k == B::PIT && b.ready()) {
            return;
        }
        for u in self.s.units.iter().filter(|u| u.age == 1 && !u.ash && u.burn == 0) {
            if self
                .s
                .sites
                .iter()
                .any(|b| b.seat == id && b.k == B::PIT && b.ready() && u.pos.dist2(b.p) <= math::square(reach))
            {
                c.goods[0] += 1;
                c.consumed += 1;
                self.salvage(r, id, c, u.pos);
                if c.consumed >= cap {
                    break;
                }
            }
        }
    }
}
