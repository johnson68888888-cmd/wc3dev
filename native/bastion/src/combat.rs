//! Melee windups and delayed area impacts use stable ids even when casualties remove packed rows.
use crate::{game::Sim, hero::Stats, model::*};
impl Sim {
    fn hit(u: &mut Body, tick: u32, r: &Rules, shot: Missile) {
        if !u.alive() {
            return;
        }
        u.asleep = false;
        u.hit = tick;
        let armor = u.growth * r.wave.armor_per_wave;
        u.hp -= r.damage(shot.damage, shot.attack, &r.units[u.k], armor);
        if matches!(shot.kind, 3 | 4) {
            u.burn = ticks(r.burn.dur)
        }
    }
    pub fn impacts(&mut self, r: &Rules) {
        for j in (0..self.s.shots.len()).rev() {
            if self.s.shots[j].due > self.s.step {
                continue;
            }
            let m = self.s.shots.swap_remove(j);
            if m.splash > 0. {
                let tick = self.s.step;
                self.near.visit(m.dst, m.splash, |i| {
                    let u = &mut self.s.units[i];
                    if !u.ally() && u.pos.dist2(m.dst) <= m.splash * m.splash {
                        Self::hit(u, tick, r, m);
                    }
                    true
                });
                self.effect(m.dst, 2);
            } else if let Some(&i) = self.near.ids.get(&m.id)
                && self.s.rand() >= r.units[self.s.units[i].k].evade
            {
                if is_hero(m.kind as usize) {
                    self.hero_hit(r, i, m)
                } else {
                    Self::hit(&mut self.s.units[i], self.s.step, r, m)
                }
            }
        }
    }
    fn fire(&mut self, r: &Rules, d: &Spec, src: P, i: usize, kind: u8, stats: Stats) {
        let u = self.s.units[i];
        let dist = src.dist2(u.pos).sqrt();
        let speed = d.shot;
        let (damage, critical) = self.roll(r, stats, is_hero(kind as usize));
        let m = Missile {
            src,
            dst: u.pos,
            high: d.high,
            arc: if d.arc < 0. { (dist * r.flight.arc_per_m).min(r.flight.arc_max) } else { d.arc },
            due: self.s.step + ticks(dist / speed).max(1),
            fired: self.s.step,
            damage,
            critical,
            attack: d.attack,
            id: u.id,
            splash: d.splash,
            kind,
        };
        if d.range <= 3. {
            if is_hero(kind as usize) {
                self.hero_hit(r, i, m)
            } else {
                Self::hit(&mut self.s.units[i], self.s.step, r, m);
                if kind as usize == GHOUL {
                    self.claw(r, i)
                }
            }
            self.sound |= 1 << 1;
        } else {
            self.s.shots.push(m);
            self.sound |= if kind == 2 { 1 << 10 } else { 1 };
        }
    }
    pub fn weapons(&mut self, r: &Rules) {
        for i in 0..self.s.sites.len() {
            let b = &self.s.sites[i];
            let d = &r.buildings[b.k];
            if !b.ready() || d.damage <= 0. || b.cool > self.s.step {
                continue;
            }
            if let Some(j) = self.near.nearest(&self.s.units, b.p, d.range, d.min, false) {
                self.fire(r, d, b.p, j, if d.splash > 0. { 15 } else { 0 }, Stats::from(d));
                self.s.sites[i].cool = self.s.step + ticks(d.rate);
            }
        }
        for i in 0..self.s.units.len() {
            let u = self.s.units[i];
            if !u.alive() || !u.ally() {
                continue;
            }
            let t = self.s.step;
            if u.rise > t || u.stun > t {
                continue;
            }
            let stats = self.stats(r, &u);
            if u.hp < u.max {
                self.s.units[i].heal(stats.regen * DT)
            }
            if u.hero() && (self.s.leader.busy() || self.s.leader.storm > t) {
                continue;
            }
            if u.k == 5 && (self.s.step + u.id).is_multiple_of(ticks(r.ministry.interval)) {
                self.heal(r, u.pos)
            }
            if u.goal.is_some() || u.cool > self.s.step {
                continue;
            }
            let d = &r.units[u.k];
            if let Some(j) = self.near.nearest(&self.s.units, u.pos, stats.range, d.min, false) {
                self.s.units[i].yaw = u.pos.aim(self.s.units[j].pos);
                self.s.units[i].swing = self.s.step;
                self.s.units[i].cool = self.s.step + ticks(stats.rate);
                self.fire(r, d, u.pos, j, u.k as u8, stats);
                if u.hero()
                    && let Some((other, factor)) = self.extra_arrow(r, j)
                {
                    self.fire(r, d, u.pos, other, u.k as u8, Stats { damage: stats.damage * factor, ..stats })
                }
            } else {
                self.s.units[i].cool = self.s.step + 3
            }
        }
    }
    fn heal(&mut self, r: &Rules, p: P) {
        let m = &r.ministry;
        self.near.visit(p, m.radius, |i| {
            let u = &mut self.s.units[i];
            if u.alive() && u.ally() && u.hp < u.max && p.dist2(u.pos) < m.radius * m.radius {
                let amount = if u.hero() { m.hero_factor * m.amount } else { m.amount };
                u.hp = (u.hp + amount).min(u.max);
            }
            true
        });
    }
    pub fn blow(&mut self, r: &Rules, u: &mut Body) {
        let spec = &r.units[u.k];
        if u.target_site {
            if let Some(b) = self.s.sites.iter_mut().find(|b| b.id == u.victim) {
                b.hp -= r.damage(spec.bdmg, spec.attack, &r.buildings[b.k], 0.);
                b.hit = self.s.step;
            }
        } else if let Some(&i) = self.near.ids.get(&u.victim) {
            let target = self.s.units[i];
            let d = &r.units[target.k];
            let stats = self.stats(r, &target);
            let reach = spec.body + r.zombie.reach_soldier + self.rim(r, target.id);
            if !target.alive() || u.pos.dist2(target.pos) > (reach + 0.8).powi(2) || self.s.rand() < stats.evade {
                return;
            }
            let factor = if target.hero() { self.hero_defend(r, u) } else { 1. };
            let power = spec.damage * factor * (1. + u.growth * r.wave.dmg_per_wave);
            self.s.units[i].hp -= r.damage(power, spec.attack, d, stats.armor - d.armor);
            self.s.units[i].hit = self.s.step;
        }
        self.sound |= 1 << 1;
    }
}
