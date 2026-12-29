//! Local pursuits, camp placement and bounties. The final assault releases ordinary zombie patrols.
use super::*;
use crate::math;
use crate::space::reach::Reach;
use std::f32::consts::{FRAC_PI_2, TAU};
impl Sim {
    fn nearby_ground(&self, p: P, taken: &[usize]) -> Option<P> {
        let good = |q: P| self.field.free(q) && self.field.dist[q.cell()] != u16::MAX && !taken.contains(&q.cell());
        if good(p) {
            return Some(p);
        }
        for d in 1..=26 {
            let mut result = None;
            let mut best = f32::INFINITY;
            for i in -d..=d {
                for (x, z) in [(i, d), (i, -d), (d, i), (-d, i)] {
                    let point = P::center(p.offset(x as f32, z as f32).cell());
                    let d2 = point.dist2(p);
                    if d2 < best && good(point) {
                        best = d2;
                        result = Some(point)
                    }
                }
            }
            if result.is_some() {
                return result;
            }
        }
        None
    }
    pub fn post_guards(&mut self, r: &Rules) {
        let Some(t) = self.s.trip else { return };
        for (i, c) in r.maps[t.key].layer.camps.iter().enumerate() {
            let mut g = Garrison { home: c.p(), ..Default::default() };
            let near = if c.hall.is_some() { 16. } else { r.frontier.layer.camp_near };
            if self.s.mode.guards.is_some()
                && self.s.sites.iter().filter(|b| b.k == CC).all(|b| b.p.dist2(c.p()) >= near * near)
                && let Some(home) = self.nearby_ground(c.p(), &[])
            {
                g.home = home;
                self.party(r, c, i, &mut g)
            }
            self.s.camps.push(g);
        }
    }
    fn camp_members(&mut self, r: &Rules, c: &Camp) -> Vec<UnitKind> {
        let f = &r.frontier;
        let tier = &f.camps.tiers[c.tier];
        let brood = c.members.is_empty();
        let mut crew = c.members.clone();
        if brood {
            crew.push(f.chiefs[c.tier]);
            for &z in &tier.guards {
                crew.push(match z {
                    UnitKind::WALKER => UnitKind::WALKERS[usize::from(self.s.streams.wild.unit() > 0.5)],
                    v => v,
                });
            }
        }
        crew
    }
    fn party(&mut self, r: &Rules, c: &Camp, i: usize, g: &mut Garrison) {
        let f = &r.frontier;
        let tier = &f.camps.tiers[c.tier];
        let brood = c.members.is_empty();
        let crew = self.camp_members(r, c);
        let mut taken = vec![];
        let yaw = c.turn as f32 * FRAC_PI_2;
        for (j, &k) in crew.iter().enumerate() {
            let target = if c.wild.is_some() && crew.len() > 1 {
                let a = TAU * j as f32 / crew.len() as f32;
                g.home.offset(math::cos(a) * 1.65, math::sin(a) * 1.65)
            } else if j == 0 {
                g.home
            } else if c.hall.is_some() {
                let gap = (r.units[crew[0]].body + r.units[k].body + 0.9).max(2.6);
                let side = if j % 2 == 1 { gap } else { -gap };
                g.home.along(yaw, 1.2).along(yaw + FRAC_PI_2, side)
            } else {
                let a = self.s.streams.wild.unit() * TAU;
                g.home.along(a, (0.5 + self.s.streams.wild.unit() * 0.5) * f.camps.radius)
            };
            let Some(p) = self.nearby_ground(target, &taken) else { continue };
            taken.push(p.cell());
            let face = if c.hall.is_some() { yaw } else { p.aim(self.s.centre()) };
            self.s.spawn(r, self.s.guards(), k, p, true);
            let u = self.s.units.last_mut().unwrap();
            u.yaw = face;
            u.camp = (i + 1) as u16;
            u.power = if !brood {
                1.
            } else if j == 0 {
                tier.leader_pow
            } else {
                tier.pow
            };
            if j == 0 && (c.boss || c.hall.is_some()) {
                g.chief = u.id
            }
            if brood {
                if j > 0 {
                    u.max *= tier.hp_mul
                } else if c.boss {
                    u.max *= f.layer.boss_hp;
                    u.scale *= f.layer.boss_sc
                }
                u.hp = u.max;
            }
            g.left += 1;
        }
    }
    pub fn patrol(&mut self, r: &Rules, u: &mut Body) -> Option<P> {
        let c = &r.frontier.camps;
        let g = self.s.camps[u.camp as usize - 1];
        let d = &r.units[u.k];
        let t = self.s.step;
        let gap = u.pos.dist2(g.home);
        if self.winding_up(r, u) {
            return None;
        }
        if t >= u.due {
            u.due = t + 4 + u.id % 4;
            let far = d.range.max(c.leash);
            let target = self.near.nearest(r, &self.s.units, u.pos, Reach::bare(far), self.s.teams.foes(u.seat));
            u.victim = target.map_or(0, |i| self.s.units[i].id)
        }
        if gap < math::square(c.leash)
            && let Some(&j) = self.near.index_of(&u.victim)
            && self.s.units[j].alive()
            && !self.near.cloaked.contains(&u.victim)
        {
            let q = self.s.units[j].pos;
            let reach = self.claws(r, d, &self.s.units[j]);
            if u.pos.dist2(q) <= reach * reach {
                if r.legion.kin(u.k).is_some() {
                    // It has moves of its own (deeds/horde).
                    return None;
                }
                u.yaw = u.pos.aim(q);
                u.swing = t;
                u.windup = ticks(d.rate * r.zombie.hit_at).max(1);
                u.cool = t + ticks(d.rate);
                if d.range > 7. {
                    self.s.action(Act::Sentry, u.pos, q, d.height * u.scale, u.windup as f32 * DT)
                }
                return None;
            }
            if q.dist2(g.home) < math::square(c.leash) {
                return Some(q);
            }
        }
        if gap <= math::square(c.home) {
            u.asleep = true;
            u.victim = 0;
            return None;
        }
        let direct = u.pos.along(u.pos.aim(g.home), 0.55);
        Some(if self.field.free(direct) { g.home } else { self.field.walk(u.seat, u.pos, Some(g.home)) })
    }
    /// Count every fallen guard exactly once. Only the last hit's eligible seat receives the bounty.
    pub fn camp_losses(&mut self, r: &Rules) -> [u32; crate::seats::CAPACITY] {
        let mut xp = [0; crate::seats::CAPACITY];
        let Some(t) = self.s.trip else { return xp };
        for i in 0..self.s.units.len() {
            let u = &self.s.units[i];
            if u.camp == 0 || u.age > 0 || u.alive() {
                continue;
            }
            let k = u.camp as usize - 1;
            let camp = &mut self.s.camps[k];
            camp.left = camp.left.saturating_sub(1);
            if camp.left == 0
                && let Some(id) = u.credit
                && self.s.teams.guided(id)
                && self.s.teams.hostile(id, u.seat)
                && !self.s.seats[id].eliminated
            {
                let tier = &r.frontier.camps.tiers[r.maps[t.key].layer.camps[k].tier];
                let p = camp.home;
                self.as_seat(id, |g| g.reward(r, p, tier.gold, None));
                xp[id.index()] += tier.xp;
            }
        }
        xp
    }
}
