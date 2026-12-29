//! Per-tick phase changes, aura effects and pushes that follow a moving hero.
use super::*;
use crate::math;
impl Sim {
    pub fn hero_step(&mut self, r: &Rules) {
        if self.s.seats[self.s.acting].hero.is_none() {
            return;
        }
        let t = self.s.step;
        self.relic_step(r);
        if let Some(&i) = self.near.index_of(&self.s.seats[self.s.acting].leader.id) {
            let owner = &mut self.s.seats[self.s.acting];
            let h = &mut owner.leader;
            h.p = self.s.units[i].pos;
            h.mana = (h.mana + owner.sheet.stats.recovery * DT).min(owner.sheet.stats.mana);
            if let Some(mut c) = h.cast {
                if !c.fired && t >= c.release {
                    c.fired = true;
                    h.cast = Some(c);
                    self.release(r, i, c);
                }
                if t >= c.end {
                    self.s.seats[self.s.acting].leader.cast = None;
                }
            }
            if self.s.seats[self.s.acting].leader.storm == t
                && let Some(v) = self.s.skill(r, STORM)
            {
                let p = self.s.seats[self.s.acting].leader.p;
                self.s.action(Act::StormEnd, p, p, v.r, 1.);
            }
            self.auras(r);
            if t.is_multiple_of(4) {
                self.auto_cast(r)
            }
        }
        self.zones(r);
        self.dragon(r);
    }
    pub fn hero_after_step(&mut self, r: &Rules) {
        if self.s.seats[self.s.acting].hero.is_none() {
            return;
        }
        self.reap_ghouls(r);
        if self.s.seats[self.s.acting].leader.active(self.s.step)
            && let Some(&i) = self.near.index_of(&self.s.seats[self.s.acting].leader.id)
        {
            self.push_wall(r, self.s.units[i].pos);
        }
    }
    pub(super) fn mend_buildings(&mut self, r: &Rules, p: P, radius: f32, amount: f32) {
        for b in &mut self.s.sites {
            if self.s.teams.friendly(self.s.acting, b.seat) && b.ready() && b.p.dist2(p) <= radius * radius {
                b.hp = (b.hp + amount).min(b.max_hp(r, &self.s.seats[b.seat].tech))
            }
        }
    }
    fn auras(&mut self, r: &Rules) {
        let p = self.s.seats[self.s.acting].leader.p;
        let t = self.s.step;
        let e = &r.champion.perks;
        if let Some(v) = self.s.skill(r, MEND) {
            let radius = v.r + self.s.seats[self.s.acting].sheet.aura;
            if r.champion.spells[MEND].affects_buildings {
                self.mend_buildings(r, p, radius, v.hps * DT)
            }
            if self.s.seats[self.s.acting].sheet.has(Perk::MendBoost) {
                self.mend(p, radius, e.mend_boost * DT)
            }
        }
        if self.s.seats[self.s.acting].sheet.has(Perk::DeathDecay)
            && t >= self.s.seats[self.s.acting].leader.decay
            && let Some(v) = self.s.skill(r, DEATH)
        {
            let d = e.death_decay;
            self.s.seats[self.s.acting].leader.decay = t + ticks(d.tick);
            self.area(
                r,
                p,
                v.r + self.s.seats[self.s.acting].sheet.aura,
                Strike {
                    chill: d.slow,
                    buildings: r.champion.spells[DEATH].affects_buildings,
                    ..Strike::magic(r, d.dps * d.tick)
                },
            );
        }
        if self.s.seats[self.s.acting].leader.active(t)
            && self.s.seats[self.s.acting].sheet.has(Perk::Thorns)
            && t >= self.s.seats[self.s.acting].leader.thorns
        {
            let f = e.thorns;
            self.s.seats[self.s.acting].leader.thorns = t + ticks(f.tick);
            self.area(r, p, f.r, Strike::magic(r, f.dmg));
            self.s.action(Act::Thorns, p, p, f.r, 0.5);
        }
        self.storm_aura(r, p, t)
    }
    fn storm_aura(&mut self, r: &Rules, p: P, t: u32) {
        let e = &r.champion.perks;
        if self.s.seats[self.s.acting].leader.storm > t
            && let Some(v) = self.s.skill(r, STORM)
        {
            if self.s.seats[self.s.acting].sheet.has(Perk::StormPull) {
                self.vortex(p, e.storm_pull)
            }
            if t >= self.s.seats[self.s.acting].leader.pulse {
                if self.s.seats[self.s.acting].leader.pulse + ticks(v.dur) == self.s.seats[self.s.acting].leader.storm
                    && self.s.seats[self.s.acting].kit.mods.sets[2] >= 3
                    && let Some(j) = self.second_target(r, p, v.r, usize::MAX)
                {
                    self.wind_blade(r, j)
                }
                self.s.seats[self.s.acting].leader.pulse = t + ticks(v.tick);
                self.area(r, p, v.r, Strike::new(r, STORM, v.dmg * self.s.seats[self.s.acting].sheet.amp[4]));
                self.s.action(Act::Slash, p, p, v.r, v.tick);
            }
        }
    }
    fn vortex(&mut self, p: P, e: Effect) {
        self.near.visit(p, e.r, |i| {
            let u = &mut self.s.units[i];
            if !self.s.teams.hostile(self.s.acting, u.seat) || !u.alive() || u.k == KING || crate::war::lord(u.k) {
                return true;
            }
            let d = math::sqrt(u.pos.dist2(p));
            if d >= 1.5 && d <= e.r {
                let q = u.pos.along(u.pos.aim(p), (e.spd * DT).min(d - 1.2));
                if self.field.free(q) {
                    u.pos = q
                }
            }
            true
        });
    }
    fn push_wall(&mut self, r: &Rules, p: P) {
        let t = self.s.step;
        let w = &r.champion.shield;
        let h = &self.s.seats[self.s.acting].leader;
        let start = h.raised + ticks(w.land);
        if t < start {
            return;
        }
        let (ring, end) = if h.ward > t { (&w.unbowed, h.ward) } else { (&w.bulwark, h.wall) };
        let blast = t - start < ticks(w.blast) || end - t < ticks(w.burst);
        let rim = if blast { ring.out + ring.throw } else { ring.out };
        self.near.visit(p, rim + 3., |i| {
            let u = &mut self.s.units[i];
            if !self.s.teams.hostile(self.s.acting, u.seat) || !u.alive() || u.k == KING || crate::war::lord(u.k) {
                return true;
            }
            let heavy = u.k == UnitKind::FATTY || u.k == r.legion.crowd.breaker.unit;
            let limit = if heavy { ring.out } else { rim } + r.units[u.k].body;
            let step = if heavy { w.heavy_speed } else { w.speed } * DT;
            let d = math::sqrt(u.pos.dist2(p));
            if d < limit {
                let yaw = if d < 0.001 { u.yaw } else { p.aim(u.pos) };
                let q = u.pos.along(yaw, step.min(limit - d));
                if self.field.free(q) {
                    u.pos = q
                }
            }
            true
        });
    }
    pub fn rim(&self, r: &Rules, id: u32) -> f32 {
        let Some(h) = self.s.seats.0.iter().map(|s| &s.leader).find(|h| h.id == id) else { return 0. };
        let w = &r.champion.shield;
        if h.id != id || id == 0 {
            return 0.;
        }
        if h.ward > self.s.step {
            w.unbowed.out
        } else if h.wall > self.s.step {
            w.bulwark.out
        } else {
            0.
        }
    }
    pub fn chilled_speed(&self, r: &Rules, u: &Body) -> f32 {
        let mut v = 1_f32;
        if u.chill > self.s.step {
            v = v.min(r.champion.spells[FLARE].ranks[0].slow)
        }
        if u.frost > self.s.step {
            v = v.min(r.studies.shots.frost_speed)
        }
        if u.winter > self.s.step {
            v = v.min(r.studies.shots.winter_speed)
        }
        if u.condition.shocked > self.s.step {
            v = v.min(r.sky.yard.shock.pace)
        }
        if u.barb > self.s.step {
            v = v.min(r.studies.fx.barb.pace)
        }
        crate::seats::members(self.s.teams.foes(u.seat) & self.s.teams.guided)
            .fold(v * self.driven(r, u), |speed, id| self.s.seats[id].leader.relics.pace(r, u.pos, speed))
    }
}
