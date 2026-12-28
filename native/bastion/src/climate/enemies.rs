//! Night reinforcements have separate clocks. Acid is an actual projectile which can outlive its shooter.
use super::*;
use crate::math;
impl Sim {
    pub(crate) fn reinforcements(&self, r: &Rules, n: u32, base: u32, factor: f32) -> [u32; 3] {
        let e = &r.climate.elites;
        let s = &r.climate.spit;
        let count = if n < e.from {
            0
        } else {
            math::round(
                (e.base + e.per_wave * self.s.elite_wave(r, n)) as f32
                    * self.s.difficulty
                    * factor
                    * r.legacy.trials.elites.at(self.s.journey.tier),
            ) as u32
        };
        let spit = if n < s.from { 0 } else { (math::round(base as f32 * s.share) as u32).min(s.max) };
        [count, spit, u32::from(!self.s.last_wave(r, n) && !self.s.royal_wave(r, n) && n.is_multiple_of(e.champ_every))]
    }
    pub fn night_queue(&mut self, r: &Rules, i: usize, factor: f32) {
        let n = self.s.waves[i].number;
        let [count, spit, champ] = self.reinforcements(r, n, self.s.waves[i].count, factor);
        let spread = self.s.wave_span(r, n);
        let w = &mut self.s.waves[i];
        for (n, k) in [(count, ELITE), (spit, SPITTER)] {
            for i in 0..n {
                w.extra.push((w.start + ticks((i as f32 + 0.5) / n as f32 * spread), k));
            }
        }
        if champ != 0 {
            w.extra.push((w.start + ticks(spread * 0.3), CHAMPION));
        }
        w.extra.sort_unstable_by_key(|(time, k)| (std::cmp::Reverse(*time), *k));
    }
    pub fn night_arrivals(&mut self, r: &Rules, i: usize) {
        while let Some(&(t, k)) = self.s.waves[i].extra.last() {
            if self.s.step < t || self.s.units.len() >= MAX_BODIES {
                break;
            }
            self.s.waves[i].extra.pop();
            self.arrive(r, i, Some(k));
        }
    }
    pub fn spit(&mut self, r: &Rules, u: &mut Body) {
        let d = &r.units[u.k];
        if let Some(&index) = self.near.index_of(&u.victim) {
            let victim = self.s.units[index];
            if !victim.alive() || !self.s.teams.hostile(u.seat, victim.seat) {
                return;
            }
            let dist = math::sqrt(u.pos.dist2(victim.pos));
            if dist > self.claws(r, d, &victim) + 0.8 {
                return;
            }
            let tick = self.s.step;
            let m = Missile {
                seat: u.seat,
                src: u.pos,
                dst: victim.pos,
                high: d.high,
                arc: d.arc,
                shooter: u.id,
                due: tick + ticks(dist / d.shot).max(1),
                fired: tick,
                id: u.victim,
                attack: d.attack,
                kind: Projectile::Acid,
                damage: d.damage * self.s.rage(r) * (1. + u.growth * self.s.wave_growth(r).1),
                critical: false,
                splash: 0.,
            };
            self.s.shots.push(m);
        }
    }
    pub fn acid_hit(&mut self, r: &Rules, m: Missile) {
        self.s.action(Act::Acid, m.dst, m.dst, 0.86, 1.3);
        if let Some(&i) = self.near.index_of(&m.id) {
            let u = self.s.units[i];
            if !self.s.teams.hostile(m.seat, u.seat) || !u.alive() {
                return;
            }
            let d = &r.units[u.k];
            let stats = self.stats(r, &u);
            if self.s.streams.combat.unit() < stats.evade {
                self.s.emit(Event::Evaded(u.pos));
                return;
            }
            let factor = if u.k == UnitKind::GUARD && self.s.seats[u.seat].tech.active(SHIELD) {
                r.studies.fx.shield.shot
            } else {
                1.
            };
            self.s.units[i].wound(
                r,
                self.s.step,
                r.damage(m.damage * factor, m.attack, d, stats.armor - d.armor),
                false,
                &mut self.s.events,
            );
            self.s.units[i].credit = Some(m.seat);
            self.s.units[i].hit = self.s.step;
        }
    }
}
