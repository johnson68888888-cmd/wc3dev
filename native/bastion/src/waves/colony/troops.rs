//! Paid troops assemble at the nest. The city flow field takes over after the squad gathers.
use super::*;
use std::f32::consts::TAU;
impl State {
    // Only a killing blow pays. A later fire or a razed city must never inherit that credit.
    pub(crate) fn feed(&mut self, r: &Rules, id: SeatId, victim: SeatId, gain: i32) {
        if gain <= 0 || !self.teams.guided(victim) || !self.teams.hostile(id, victim) {
            return;
        }
        let room = r.colony.room(self, id)[0];
        let Some(c) = self.seats[id].colony.as_mut().filter(|c| c.full && !c.fallen) else { return };
        let gain = (gain as f32 * c.research.traits().factor(r, mutations::Kind::Infection)) as i32;
        c.goods[0] = (c.goods[0] + gain).min(room)
    }
}
impl Sim {
    pub(super) fn reinforce(&mut self, r: &Rules, c: &mut Colony, home: u32) -> Answer {
        let i = self.site_index(home).ok_or("作坊已毁")?;
        let b = &self.s.sites[i];
        let id = self.s.acting;
        let d = &r.colony;
        let tier = r.horde_tier(self.s.difficulty);
        let recipe = r.workshop(b.k).ok_or("无效的作坊")?;
        let active = self.s.units.iter().filter(|u| u.seat == id && u.alive() && d.trains(u.k)).count()
            + c.hatch.iter().filter(|h| d.trains(h.kind)).count();
        let most = d.soldiers[tier] + if d.expansion && self.s.overflows(r, c) { r.muster.extra[tier] } else { 0 };
        if !b.ready()
            || c.training > self.s.step
            || c.hatch.iter().any(|h| h.door == home)
            || active >= most
            || !c.can_pay(recipe.price)
            || !d.expansion && c.goods[0] - recipe.price[0] < d.reserve
        {
            return Err("作坊忙碌或储备不足");
        }
        let at = self.s.step + recipe.seconds * HZ;
        c.pay(recipe.price);
        c.training = self.s.step + d.train_gap[tier] * HZ;
        c.hatch.push(Hatch { door: home, at, kind: recipe.product, batch: at });
        self.s.sites[i].produced += 1;
        Ok(())
    }
    pub(super) fn nest_guards(&mut self, r: &Rules, id: SeatId) {
        // The guard window is shorter than some think intervals. Check every struck door.
        for i in 0..self.s.sites.len() {
            let b = &self.s.sites[i];
            if b.seat == id
                && nest(b.k)
                && b.ready()
                && b.hit > 0
                && self.s.step < b.hit + HZ * r.colony.troops.defend_t
            {
                let home = b.id;
                let _ = self.direct_horde(r, id, Action::Guard { home });
            }
        }
    }
    fn party_nests<'a>(&'a self, r: &Rules, defend: Option<u32>) -> Vec<(&'a Site, bool)> {
        let s = &self.s;
        let d = &r.colony;
        let t = &d.troops;
        let id = s.acting;
        s.sites
            .iter()
            .filter(|b| b.seat == id && b.ready() && nest(b.k) && defend.is_none_or(|n| n == b.id))
            .map(|b| {
                (
                    b,
                    s.sites.iter().any(|p| {
                        p.seat == id
                            && p.k == B::POOL
                            && p.ready()
                            && b.p.dist2(p.p) <= math::square(r.buildings[b.k].zone + t.pool_margin)
                    }),
                )
            })
            .collect::<Vec<_>>()
    }
    fn guard_count(&self, r: &Rules, c: &Colony, h: &Site) -> Result<usize, &'static str> {
        let s = &self.s;
        let d = &r.colony;
        let t = &d.troops;
        let id = s.acting;
        if h.hit == 0 || s.step >= h.hit + HZ * t.defend_t {
            return Err("尸巢近期未受攻击");
        }
        let near = |u: &&Body| u.alive() && u.pos.dist2(h.p) <= math::square(d.raise.threat_r);
        let foes = s
            .units
            .iter()
            .filter(near)
            .filter(|u| {
                s.teams.guided(u.seat)
                    && s.enemy(u.seat)
                    && self.near.cloaked[u.seat.index()] != u.id
                    && s.visible(u.pos)
            })
            .count();
        let guards = s
            .units
            .iter()
            .filter(|u| u.seat == id && u.alive() && !u.asleep && u.pos.dist2(h.p) <= math::square(t.defend_r))
            .count()
            + c.hatch.iter().filter(|n| n.door == h.id).count();
        Ok((math::ceil(foes as f32 * t.guard_per) as usize).min(t.guard_max).saturating_sub(guards))
    }
    fn hatch_elders(&self, r: &Rules, c: &mut Colony, nests: &[(&Site, bool)], keep: i32) {
        let s = &self.s;
        let id = s.acting;
        let m = &r.colony.mutations;
        let i = s.mode.waves.iter().position(|w| w.seat == id).unwrap();
        let wave = c.announced.max(s.waves[i].number);
        for &(b, _) in nests {
            if b.k != B::NEST
                || c.goods[0] < keep + m.brood
                || c.research.born.iter().any(|&(door, _)| door == b.id)
                || c.hatch.iter().any(|h| h.door == b.id && m.elders.contains(&h.kind))
            {
                continue;
            }
            c.pay([m.brood, 0, 0]);
            let kind = m.elders[((wave + b.id) % 2) as usize];
            c.hatch.push(Hatch { door: b.id, at: s.step, kind, batch: s.step });
        }
    }
    pub(super) fn buy_party(&self, r: &Rules, c: &mut Colony, defend: Option<u32>, last: bool) -> Answer {
        let s = &self.s;
        let d = &r.colony;
        let t = &d.troops;
        let mut nests = self.party_nests(r, defend);
        if nests.is_empty() {
            return Err("没有可出兵的尸巢");
        }
        let rounds =
            if defend.is_some() { self.guard_count(r, c, nests[0].0)? } else { d.rounds[r.horde_tier(s.difficulty)] };
        if defend.is_none() {
            self.detour(r, c, &mut nests)
        }
        let keep = if last || defend.is_some() { 0 } else { c.reserve(r) };
        let before = c.hatch.len();
        let time = |j: usize| {
            s.step + ticks(if defend.is_some() { t.defend_gap * j as f32 } else { t.spread * j as f32 / t.max as f32 })
        };
        let m = &d.mutations;
        let traits = c.research.traits();
        if defend.is_none() && traits.has(mutations::Kind::Hatch) {
            self.hatch_elders(r, c, &nests, keep);
        }
        'purchase: for j in 0..rounds {
            for &(b, pool) in &nests {
                let roll = c.dice.unit();
                let fat = t.fat * if pool { t.pool_mul } else { 1. };
                let (price, kind) = if roll < fat {
                    (t.cost[2], UnitKind::FATTY)
                } else if roll < fat + t.runner {
                    (t.cost[1], UnitKind::RUNNER)
                } else if traits.has(mutations::Kind::Siege) && roll < fat + t.runner + m.ram_share {
                    (m.ram_cost, m.ram)
                } else {
                    (t.cost[0], c.dice.pick(&UnitKind::WALKERS))
                };
                if c.goods[0] < keep + price {
                    break 'purchase;
                }
                c.pay([price, 0, 0]);
                let at = time(j);
                let end = ((j / t.group + 1) * t.group).min(rounds) - 1;
                let batch = if defend.is_some() { at } else { time(end).min(at + ticks(t.wait)) };
                c.hatch.push(Hatch { door: b.id, kind, at, batch });
            }
        }
        self.close_portal(r, c, before);
        Self::finish_party(c, before, defend)
    }
    fn finish_party(c: &mut Colony, before: usize, defend: Option<u32>) -> Answer {
        if c.hatch.len() == before {
            return Err("无须增援或储备不足");
        }
        if defend.is_none() {
            c.raids += 1
        }
        Ok(())
    }
    /// Beside the gate of a nest that looks at the enemy, or the next free ground.
    fn nest_exit(&self, r: &Rules, c: &mut Colony, b: &Site) -> Option<P> {
        let angle = c.objective.map_or(TAU * c.dice.unit(), |p| b.p.aim(p));
        let exit = b.p.along(angle, r.buildings[b.k].width as f32 * 0.5 + r.colony.door);
        let q = exit.along(TAU * c.dice.unit(), r.colony.troops.rally_r * c.dice.unit());
        self.field.opening_if(q, |p| self.s.inside(p) && self.field.dist[p.cell()] != u16::MAX)
    }
    pub(super) fn hatch(&mut self, r: &Rules, id: SeatId, c: &mut Colony) {
        let t = self.s.step;
        let last = r.colony.expansion
            && self.s.mode.waves.iter().zip(&self.s.waves).any(|(a, w)| a.seat == id && self.s.last_wave(r, w.number));
        let mut i = 0;
        while i < c.hatch.len() && self.s.units.len() < MAX_BODIES {
            if c.hatch[i].at > t {
                i += 1;
                continue;
            }
            let h = &c.hatch[i];
            let Some(b) = self.s.sites.iter().find(|b| b.id == h.door && b.ready() && b.seat == id) else {
                c.hatch.remove(i);
                continue;
            };
            let works = r.colony.expansion && !nest(b.k) && b.k != B::PORTAL;
            let out = if works { self.let_out(r, c, i, last) } else { self.nest_exit(r, c, b).ok_or(false) };
            let q = match out {
                Ok(q) => q,
                Err(true) => {
                    c.hatch.remove(i);
                    continue;
                }
                Err(false) => {
                    i += 1;
                    continue;
                }
            };
            let h = c.hatch.remove(i);
            self.s.spawn(r, id, h.kind, q, false);
            c.sent += 1;
            let difficulty = self.s.difficulty;
            let u = self.s.units.last_mut().unwrap();
            if works && r.colony.trains(h.kind) {
                r.colony.legion.enlist(u, difficulty)
            }
            u.strains = c.research.traits();
            if r.colony.mutations.elders.contains(&h.kind) {
                c.research.born.push((h.door, u.id));
            }
            if t < h.batch {
                u.hold = true;
                c.gathering.push((u.id, h.batch));
            }
        }
        self.disband(c, last);
    }
    /// Whoever has waited long enough at a door goes, and everybody once no wave follows.
    fn disband(&mut self, c: &mut Colony, last: bool) {
        let t = self.s.step;
        if c.gathering.iter().any(|&(_, until)| until <= t || last) {
            c.gathering.retain(|&(k, until)| {
                if until > t && !last {
                    return true;
                }
                if let Some(u) = self.s.units.iter_mut().find(|u| u.id == k) {
                    u.hold = false
                }
                false
            });
        }
    }
    pub(crate) fn den_king(&mut self, r: &Rules, i: usize) -> bool {
        let id = self.s.mode.waves[i].seat;
        let Some(c) = self.s.seats[id].colony.as_mut() else { return false };
        if !c.full {
            return false;
        }
        if c.king_out && self.s.difficulty < crate::waves::HELL {
            return true;
        }
        let Some(b) = self.s.sites.iter().find(|b| b.seat == id && b.k == B::HIVE && b.ready()) else { return false };
        let door =
            b.p.along(b.p.aim(c.objective.unwrap_or_default()), r.buildings[b.k].width as f32 * 0.5 + r.colony.door);
        let Some(q) = self.field.opening_if(door, |p| self.field.dist[p.cell()] != u16::MAX) else { return false };
        c.king_out = true;
        if self.s.units.len() < MAX_BODIES && self.s.can_arrive(r, id, KING) {
            self.s.spawn(r, id, KING, q, false)
        }
        true
    }
}
