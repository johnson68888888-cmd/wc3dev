//! Building weapons and shot-specific studies. Towers retain their own targeting and volley clocks.
use super::*;
use crate::combat::Launch;
use crate::math;
use crate::space::reach::{Reach, gap};
pub const TOWER_SHOT: Projectile = Projectile::Tower;
pub const FROST_BOLT: Projectile = Projectile::Frost;
pub const DEEP_FROST: Projectile = Projectile::DeepFrost;
impl Sim {
    pub fn battery(&mut self, r: &Rules, i: usize) {
        let b = &self.s.sites[i];
        if !b.ready() {
            return;
        }
        self.watch(r, i);
        let b = &self.s.sites[i];
        // Court and forge towers keep their own time in deeds.
        if b.cool > self.s.step || r.arcane.tower(b.k).is_some() || r.sky.yard.work(b.k).is_some() {
            return;
        }
        let tech = &self.s.seats[self.s.acting].tech;
        let winter = b.deep;
        let d = b.spec(r, tech);
        if d.damage <= 0. {
            return;
        }
        let gar = &r.studies.garrison;
        let n = b.crew.len() as f32;
        let mut stats = Stats::from(d);
        stats.damage = (d.damage + gar.dmg * n) * tech.boost.damage;
        stats.rate *= tech.boost.rate;
        stats.range += tech.boost.range + gar.range * n;
        tech.legion.arm(r, &mut stats);
        stats.damage *= self.s.seats[b.seat].frontier.won.towers(r);
        let Some(j) = self.acquire(r, b.id, b.p, stats.range, d) else { return };
        let kind = if winter {
            DEEP_FROST
        } else if b.k == FROST {
            FROST_BOLT
        } else if b.k == Building::CATAPULT && tech.level(Building::CATAPULT) > 0 {
            Projectile::Incendiary
        } else if d.spare > 0. || d.bind > 0. {
            Projectile::Camp(b.k)
        } else {
            TOWER_SHOT
        };
        let volley = Launch { p: b.p, id: if self.s.opposing_sites() { b.id } else { 0 }, kind, stats, perch: 0. };
        let second = self.second_tower_target(r, b, d, stats.range, j);
        let shots = if b.k == Building::SPIKE { self.s.strains(b.seat).shots(r) } else { 1 };
        for _ in 0..shots {
            self.fire(r, d, j, volley);
        }
        if let Some(other) = second {
            self.fire(r, d, crate::targeting::Target::Unit(other), volley)
        }
        self.s.sites[i].cool = self.s.step + ticks(stats.rate);
    }
    fn second_tower_target(
        &self,
        r: &Rules,
        b: &Site,
        d: &Spec,
        range: f32,
        j: crate::targeting::Target,
    ) -> Option<usize> {
        let mut second = None;
        if d.multi > 1 {
            let mut best = range;
            let reach = Reach::of(d, range);
            self.near.visit(b.p, range + reach.widest(r), |k| {
                let u = &self.s.units[k];
                let dist = gap(u.pos.dist2(b.p), reach.body(r, u.k));
                if crate::targeting::Target::Unit(k) != j
                    && u.alive()
                    && self.s.teams.hostile(self.s.acting, u.seat)
                    && dist <= best
                    && (d.min <= 0. || dist >= d.min)
                    && (dist <= range * self.eyesight(r) || self.s.lit(r, u.pos))
                    && (!self.s.opposing_sites() || self.s.visible(u.pos))
                    && self.clear_shot(r, b.p, u.pos)
                {
                    best = dist;
                    second = Some(k)
                }
                true
            });
        }
        second
    }
    pub fn alert(&mut self, r: &Rules, p: P, noise: f32) {
        if !self.near.sleeping || noise <= 0. {
            return;
        }
        let mut radius = r.zombie.noise_r * noise;
        if self.s.seats[self.s.acting].tech.active(QUIET) {
            radius *= r.studies.fx.quiet.noise
        }
        self.near.visit(p, radius, |i| {
            let u = &mut self.s.units[i];
            if u.asleep && u.pos.dist2(p) <= radius * radius {
                u.asleep = false
            }
            true
        });
    }
}
impl Knowledge {
    pub fn munition(&self, r: &Rules, u: &mut Body, tick: u32, m: Missile, out: &mut Events) -> bool {
        if !u.alive() || u.seat == m.seat {
            return false;
        }
        u.credit = Some(m.seat);
        u.cause = crate::seats::Cause::of(&m);
        u.hit = tick;
        u.asleep = false;
        let d = &r.units[u.k];
        let mut bonus = u.armor_extra(r, tick);
        if m.kind == Projectile::Snipe && self.active(PIERCE) {
            bonus = (bonus - r.studies.fx.pierce.armor).max(-d.armor)
        }
        u.wound(
            r,
            tick,
            r.damage(m.damage, m.attack, d, bonus)
                .burning(matches!(m.kind, Projectile::Flame | Projectile::Incendiary)),
            false,
            out,
        );
        out.sharpen(m.critical);
        match m.kind {
            Projectile::Bolt if self.active(BARB) => u.barb = tick + ticks(r.studies.fx.barb.time),
            Projectile::Flame | Projectile::Mortar | Projectile::Incendiary => u.burn = ticks(r.burn.dur),
            FROST_BOLT => u.frost = tick + u.strains.slow(r, r.studies.shots.frost_time),
            DEEP_FROST => u.winter = tick + u.strains.slow(r, r.studies.shots.frost_time),
            _ => {}
        }
        if !u.alive() {
            u.ash = self.active(OIL)
                && matches!(
                    m.kind,
                    Projectile::Flame
                        | Projectile::Mortar
                        | Projectile::Acid
                        | Projectile::Unit(ELITE | CHAMPION)
                        | Projectile::Arrow
                        | Projectile::Frost
                        | Projectile::DeepFrost
                        | Projectile::Incendiary
                        | Projectile::Tower
                );
        }
        !u.alive()
    }
}
impl Sim {
    pub fn hunt_target(&self, r: &Rules, seat: SeatId, p: P) -> u32 {
        let foes = self.s.teams.foes(seat);
        let base = r.units[UnitKind::GUARD].taunt;
        let taunt = base.max(r.studies.fx.shield.taunt);
        let range = r.zombie.sol_range * self.s.weather(r).z_see;
        let mut closest = math::square(range);
        let mut best = math::square(taunt);
        let mut target = 0;
        let mut guard = 0;
        self.near.matching(p, range.max(taunt), foes, |i| {
            let u = &self.s.units[i];
            if u.seat.in_set(foes) && u.alive() && u.id != self.near.cloaked[u.seat.index()] {
                // Rival packs share the field leading to cities. A troop screened by its
                // nest cannot be reached along that field. Keep marching to the next opening.
                if self.s.mode.waves.len() > 1 && !self.s.teams.guided(u.seat) && !self.field.straight(seat, p, u.pos) {
                    return true;
                }
                let d = p.dist2(u.pos);
                let lure = if u.k == UnitKind::GUARD {
                    if self.s.seats[u.seat].tech.active(SHIELD) { r.studies.fx.shield.taunt } else { base }
                } else if r.units[u.k].contract {
                    r.units[u.k].taunt
                } else {
                    0.
                };
                if lure > 0. && d <= lure * lure && d <= best {
                    best = d;
                    guard = u.id;
                }
                if d <= closest {
                    closest = d;
                    target = u.id
                }
            }
            best > 0.01
        });
        if guard != 0 { guard } else { target }
    }
}
