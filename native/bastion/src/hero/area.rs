//! One damage path for directional and radial hero powers, including impacts at a later tick.
use super::*;
use crate::math;

#[derive(Clone, Copy, Default)]
pub(super) struct Strike {
    pub power: f32,
    pub buildings: bool,
    pub attack: DamageKind,
    pub stun: f32,
    pub chill: f32,
    pub shatter: f32,
    pub burn: f32,
    pub lightning: bool,
    pub skip: u32,
    pub summon: bool,
}
impl Body {
    pub fn winter_hit(&mut self, r: &Rules, t: u32, enabled: bool, summon: bool) -> f32 {
        if !enabled {
            return 1.;
        }
        let set = &r.stores.sets[3];
        let bonus = self.frost_mark > t;
        if summon {
            self.frost_mark = t + ticks(set.dur)
        }
        if bonus { set.mul } else { 1. }
    }
}
impl State {
    pub fn frozen_host(&self) -> bool {
        self.seats[self.acting].leader.id > 0
            && self.seats[self.acting].hero == Some(UnitKind::FROST_KNIGHT)
            && self.seats[self.acting].kit.mods.sets[3] >= 3
    }
}
impl Strike {
    pub fn new(r: &Rules, key: usize, power: f32) -> Self {
        let spell = &r.champion.spells[key];
        Self { power, attack: spell.attack, buildings: spell.affects_buildings, ..Self::default() }
    }
    pub fn magic(r: &Rules, power: f32) -> Self {
        Self { power, attack: r.champion.magic, ..Self::default() }
    }
    pub fn hit(self, r: &Rules, t: u32, seat: SeatId, u: &mut Body, out: &mut Events) -> f32 {
        if !u.alive() || u.id == self.skip {
            return 0.;
        }
        let shatter = if u.stun > t || u.chill > t { self.shatter } else { 0. };
        u.asleep = false;
        if self.stun > 0. && u.k != KING && !crate::war::lord(u.k) {
            let duration = if self.chill > 0. { u.strains.slow(r, self.stun) } else { ticks(self.stun) };
            u.stun = u.stun.max(t + duration);
            u.windup = 0;
        }
        if self.chill > 0. {
            u.chill = u.chill.max(t + u.strains.slow(r, self.chill));
        }
        if self.burn > 0. {
            u.burn = u.burn.max(ticks(self.burn))
        }
        if self.power <= 0. {
            return 0.;
        }
        u.credit = Some(seat);
        u.cause = crate::seats::Cause::Skill;
        u.hit = t;
        let amt = r.damage(self.power * (1. + shatter), self.attack, &r.units[u.k], u.armor_extra(r, t));
        let dealt = u.wound(r, t, amt.burning(self.burn > 0.), !self.summon, out);
        u.hurt += dealt;
        if !u.alive() {
            u.slain = !self.summon
        }
        dealt
    }
}
impl Sim {
    pub(super) fn area(&mut self, r: &Rules, p: P, radius: f32, s: Strike) -> u32 {
        let mut kills = 0;
        if s.buildings {
            self.s.damage_sites(r, s.attack, s.power, |b| b.id != s.skip && b.edge(r, p).dist2(p) <= radius * radius);
        }
        let frozen = self.s.frozen_host();
        self.near.visit(p, radius + 3., |i| {
            let u = &mut self.s.units[i];
            if self.s.teams.hostile(self.s.acting, u.seat)
                && u.alive()
                && u.pos.dist2(p) <= math::square(radius + r.units[u.k].body)
            {
                let bonus = u.winter_hit(r, self.s.step, frozen, s.summon);
                Strike { power: s.power * bonus, ..s }.hit(r, self.s.step, self.s.acting, u, &mut self.s.events);
                if s.burn > 0. && !u.alive() && self.s.seats[self.s.acting].tech.active(crate::research::OIL) {
                    u.ash = true;
                }
                kills += u32::from(!u.alive());
            }
            true
        });
        kills
    }
    pub(super) fn mend(&mut self, p: P, radius: f32, amount: f32) {
        self.near.visit(p, radius, |i| {
            let u = &mut self.s.units[i];
            if self.s.teams.friendly(self.s.acting, u.seat) && u.pos.dist2(p) <= radius * radius {
                u.heal(amount)
            }
            true
        })
    }
    fn sweep_sites(&mut self, r: &Rules, s: Strike, mid: P, (dx, dz): (f32, f32), len: f32, width: f32) {
        self.s.damage_sites(r, s.attack, s.power, |b| {
            if b.id == s.skip {
                return false;
            }
            let (w, h) = r.buildings[b.k].dims(b.vertical);
            let (x, z) = (b.p.0 - mid.0, b.p.1 - mid.1);
            let (a, c) = (w as f32 * 0.5, h as f32 * 0.5);
            let (u, v) = (dx.abs(), dz.abs());
            let (l, k) = (len * 0.5, width * 0.5);
            // Separating axes of the weapon strip and the rectangular footprint.
            x.abs() <= a + u * l + v * k
                && z.abs() <= c + v * l + u * k
                && (x * dx + z * dz).abs() <= l + u * a + v * c
                && (x * dz - z * dx).abs() <= k + v * a + u * c
        });
    }
    pub(super) fn sweep(&mut self, r: &Rules, p: P, q: P, width: f32, s: Strike) -> (u32, u32, P) {
        let mut kills = 0;
        let mut hits = 0;
        let (dx, dz) = math::sin_cos(p.aim(q));
        let len = math::sqrt(p.dist2(q));
        let mid = P((p.0 + q.0) * 0.5, (p.1 + q.1) * 0.5);
        if s.buildings {
            self.sweep_sites(r, s, mid, (dx, dz), len, width);
        }
        let mut far = -1.;
        let mut first = None;
        let mut earliest = f32::MAX;
        let mut last = p;
        self.near.visit(mid, len * 0.5 + width + 3., |i| {
            let u = &mut self.s.units[i];
            if !self.s.teams.hostile(self.s.acting, u.seat) || !u.alive() {
                return true;
            }
            let body = r.units[u.k].body;
            let x = u.pos.0 - p.0;
            let z = u.pos.1 - p.1;
            let dot = x * dx + z * dz;
            if dot >= -body && dot <= len + body && (x * dz - z * dx).abs() <= width * 0.5 + body {
                if s.lightning {
                    if dot < earliest {
                        first = Some(i);
                        earliest = dot;
                    }
                    return true;
                }
                s.hit(r, self.s.step, self.s.acting, u, &mut self.s.events);
                hits += 1;
                kills += u32::from(!u.alive());
                if dot > far {
                    far = dot;
                    last = u.pos;
                }
            }
            true
        });
        if let Some(i) = first {
            let art = self.s.seats[self.s.acting].kit.mods.art;
            let power = s.power * art.dmg;
            last = self.s.units[i].pos;
            hits = self.arcs(r, i, art.jumps, art.r, power);
            Strike::magic(r, power).hit(r, self.s.step, self.s.acting, &mut self.s.units[i], &mut self.s.events);
        }
        (hits, kills, last)
    }
}
