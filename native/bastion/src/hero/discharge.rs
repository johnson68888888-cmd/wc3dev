//! Triggered hits do not trigger the same legend again. Chains also exclude every previously struck unit.
use super::*;
use crate::math;
impl Sim {
    fn chain(&mut self, r: &Rules, j: usize, key: usize) {
        let leg = &r.stores.legends[key];
        self.arcs(r, j, leg.jumps, leg.r, leg.dmg);
    }
    pub(super) fn arcs(&mut self, r: &Rules, j: usize, jumps: usize, radius: f32, power: f32) -> u32 {
        let mut visited = vec![j];
        let mut p = self.s.units[j].pos;
        for _ in 0..jumps {
            let mut target = None;
            let mut dist = radius * radius;
            self.near.visit(p, radius, |k| {
                let u = &self.s.units[k];
                if self.s.teams.hostile(self.s.acting, u.seat)
                    && u.alive()
                    && u.pos.dist2(p) < dist
                    && !visited.contains(&k)
                {
                    target = Some(k);
                    dist = u.pos.dist2(p)
                }
                true
            });
            let Some(n) = target else { break };
            let q = self.s.units[n].pos;
            Strike::magic(r, power).hit(r, self.s.step, self.s.acting, &mut self.s.units[n], &mut self.s.events);
            self.s.action(Act::Chain, p, q, 1., 0.28);
            visited.push(n);
            p = q;
        }
        visited.len() as u32
    }
    pub(super) fn wind_blade(&mut self, r: &Rules, j: usize) {
        let s = &r.stores.sets[2];
        let p = self.s.units[j].pos;
        if self.s.seats[self.s.acting].kit.mods.sets[2] < 3 {
            return;
        }
        if let Some(k) = self.second_target(r, p, s.r, j) {
            let q = self.s.units[k].pos;
            let damage = self.s.seats[self.s.acting].sheet.stats.damage * s.hit;
            Strike {
                attack: r.units[self.s.seats[self.s.acting].hero.unwrap()].attack,
                power: damage,
                ..Strike::default()
            }
            .hit(r, self.s.step, self.s.acting, &mut self.s.units[k], &mut self.s.events);
            self.s.action(Act::Mirror, p, q, 1.2, 0.31);
        }
    }
    pub(super) fn landed(&mut self, r: &Rules, i: usize, j: usize, m: Missile) {
        let d = &r.stores.legends;
        if self.s.relic(THUNDER) && self.s.streams.combat.unit() < d[THUNDER].chance {
            self.chain(r, j, THUNDER)
        }
        if self.s.relic(TEMPEST) && m.critical {
            self.chain(r, j, TEMPEST)
        }
        if self.s.seats[self.s.acting].leader.wind > self.s.step {
            self.wind_blade(r, j);
            if self.s.relic(MIRROR) {
                self.s.relic_zone(r, MIRROR, self.s.units[j].pos, d[MIRROR].r, m.damage * d[MIRROR].pct)
            }
        }
        self.weapon_wave(r, j, i, m.damage);
    }
    pub(super) fn gear_cleave(&mut self, r: &Rules, p: P, j: usize, m: Missile) {
        if m.kind == Projectile::Unit(HERO) {
            return;
        }
        let d = &r.stores.legends;
        let a = self.s.seats[self.s.acting].kit.mods;
        let mut power = a.add[0];
        let mut chill = 0.;
        if a.cleave {
            power += m.damage * r.stores.wave.splash
        }
        if a.has(QUAKE) {
            power += d[QUAKE].dmg
        }
        if a.has(RIME) {
            power += d[RIME].dmg;
            chill = d[RIME].slow;
            let u = &mut self.s.units[j];
            u.chill = u.chill.max(self.s.step + u.strains.slow(r, chill))
        }
        let mut radius = r.champion.spells[CLEAVE].ranks[0].r;
        if let Some(v) = self.s.skill(r, CLEAVE) {
            radius = v.r;
            power += m.damage * v.pct * self.s.seats[self.s.acting].sheet.amp[3];
        }
        if power <= 0. {
            return;
        }
        if self.s.seats[self.s.acting].sheet.has(Perk::CleaveLeech) {
            radius += r.champion.perks.cleave_leech.r
        }
        self.area(r, p, radius, Strike { skip: m.id, chill, ..Strike::new(r, CLEAVE, power) });
        self.s.action(Act::Cleave, m.src, p, radius, 0.33);
    }
    pub fn aura_heal(&mut self, r: &Rules, i: usize) {
        if !self.s.relic(CLOAK) {
            return;
        }
        if let Some(a) = self.s.skill(r, AURA)
            && self.s.seats[self.s.acting].leader.p.dist2(self.s.units[i].pos)
                <= math::square(a.r + self.s.seats[self.s.acting].sheet.aura)
        {
            self.s.units[i].heal(r.stores.legends[CLOAK].heal)
        }
    }
}
