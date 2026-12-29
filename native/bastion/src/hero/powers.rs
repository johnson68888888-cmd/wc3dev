//! Releases are independent from the presentation clock. Every cue records resolved geometry.
use super::*;
use crate::math;
impl Sim {
    fn cast_strike(&self, r: &Rules, c: Cast, v: Rank) -> Strike {
        let power = v.dmg * self.s.seats[self.s.acting].sheet.amp[c.skill % 5];
        let mut strike = Strike::new(r, c.skill, power);
        strike.stun = v.stun;
        let art = self.s.seats[self.s.acting].kit.mods.art;
        if c.skill == STOMP {
            strike.burn = art.burn
        }
        if c.skill == PIERCE && art.jumps > 0 {
            strike.lightning = true;
            strike.buildings = false
        }
        strike
    }
    fn dawn_or_stomp(&mut self, r: &Rules, skill: usize, p: P, v: Rank, strike: Strike) {
        let power = strike.power;
        let t = self.s.step;
        self.area(r, p, v.r, strike);
        if skill == DAWN {
            self.mend(p, v.r, v.heal)
        } else if self.s.seats[self.s.acting].sheet.has(Perk::Aftershock) {
            let echo = r.champion.perks.aftershock;
            let at = t + ticks(echo.delay);
            self.s.seats[self.s.acting].leader.zones.push(FieldSpell {
                skill: STOMP,
                next: at,
                end: at + 1,
                p,
                range: v.r,
                power: power * echo.pct,
                stun: v.stun * 0.5,
                burn: strike.burn,
            });
        }
    }
    fn raise_shield(&mut self, r: &Rules, skill: usize, p: P, v: Rank, until: u32) {
        let t = self.s.step;
        let art = self.s.seats[self.s.acting].kit.mods.art;
        let h = &mut self.s.seats[self.s.acting].leader;
        if skill == UNBOWED {
            h.ward = until
        } else {
            h.wall = until
        }
        h.raised = t;
        h.thorns = t;
        self.taunt(p, v.r, until);
        if skill == UNBOWED && art.mend > 0. {
            self.mend_buildings(r, p, v.r, art.mend)
        }
    }
    fn summon_wyrm(&mut self, r: &Rules, i: usize, c: Cast, v: Rank, until: u32, mut strike: Strike) {
        let t = self.s.step;
        let p = self.s.units[i].pos;
        // Leave the caster visible below the wing. Range and breath use this same airborne location.
        let wing = if p.0 < -(self.s.width() as f32 * 0.5) + v.r { v.r } else { -v.r };
        let entry = p.offset(wing, 0.);
        self.s.seats[self.s.acting].leader.dragon = Dragon {
            born: t,
            until,
            next: t + ticks(v.arrive),
            shot: 0,
            pos: entry,
            prev: entry,
            yaw: self.s.units[i].yaw,
            lv: c.lv,
        };
        strike.chill = v.slow;
        strike.stun = 0.;
        strike.power *= 0.5;
        strike.summon = true;
        self.area(r, p, v.r, strike);
    }
    pub(super) fn release(&mut self, r: &Rules, i: usize, c: Cast) {
        let spell = &r.champion.spells[c.skill];
        let t = self.s.step;
        let p = self.s.units[i].pos;
        let v = self.s.seats[self.s.acting].kit.mods.rank(c.skill, spell.ranks[c.lv]);
        let Some((q, radius, mut life)) = self.cast_effect(r, i, c, v, p, t) else { return };
        self.relic_cast(r, i, c.skill, p, q, v);
        if c.skill == FLARE && self.s.relic(EMBER) {
            life += r.stores.legends[EMBER].dur
        }
        self.s.action(Act::Hero(c.skill), p, q, radius, life);
    }
    fn cast_effect(&mut self, r: &Rules, i: usize, c: Cast, v: Rank, p: P, t: u32) -> Option<(P, f32, f32)> {
        let strike = self.cast_strike(r, c, v);
        let until = t + ticks(v.dur);
        let mut q = p;
        let mut radius = v.r;
        let mut life = 1.15;
        match c.skill {
            PIERCE | DASH => {
                q = self.sweep_cast(r, i, c, v, strike);
                radius = v.width;
                life = 0.52;
            }
            FLARE => {
                q = c.target;
                self.flare(r, q, v);
                life = v.dur;
            }
            DAWN | STOMP => self.dawn_or_stomp(r, c.skill, p, v, strike),
            BULWARK | UNBOWED => {
                self.raise_shield(r, c.skill, p, v, until);
                life = v.dur;
            }
            WINDWALK => {
                self.s.seats[self.s.acting].leader.wind = until;
                life = 0.6;
            }
            STORM => {
                self.s.seats[self.s.acting].leader.storm = until;
                self.s.seats[self.s.acting].leader.pulse = t;
                life = v.dur;
            }
            NOVA => {
                q = c.target;
                self.frost_nova(r, q, v, strike);
            }
            RAISE => {
                self.raise(r, p, v);
                radius = v.ring;
            }
            WYRM => {
                self.summon_wyrm(r, i, c, v, until, strike);
                life = v.arrive;
            }
            _ => return None,
        }
        Some((q, radius, life))
    }
    fn frost_nova(&mut self, r: &Rules, q: P, v: Rank, mut strike: Strike) {
        strike.chill = v.slow;
        if self.s.seats[self.s.acting].sheet.has(Perk::NovaShatter) {
            strike.shatter = r.champion.perks.nova_shatter
        }
        self.area(r, q, v.r, strike);
    }
    fn flare(&mut self, r: &Rules, p: P, v: Rank) {
        let t = self.s.step;
        if self.s.seats[self.s.acting].sheet.has(Perk::Meteor) {
            let m = r.champion.perks.meteor;
            self.area(r, p, v.r, Strike { stun: m.stun, burn: r.burn.dur, ..Strike::new(r, FLARE, m.dmg) });
            self.s.action(Act::Meteor, p, p, v.r, 0.85);
        }
        let owner = &mut self.s.seats[self.s.acting];
        owner.leader.zones.push(FieldSpell {
            skill: FLARE,
            next: t,
            end: t + ticks(v.dur),
            p,
            range: v.r,
            power: v.dps * v.tick * owner.sheet.amp[FLARE],
            stun: 0.,
            burn: 0.,
        });
    }
    fn piercing_shot(&mut self, r: &Rules, p: P, yaw: f32, v: Rank, strike: Strike) -> P {
        let e = &r.champion.perks;
        let t = self.s.step;
        let q = p.along(yaw, v.len);
        let (mut hits, _, last) = self.sweep(r, p, q, v.width, strike);
        if self.s.relic(SPLIT) {
            let d = &r.stores.legends[SPLIT];
            for side in [-1., 1.] {
                let end = p.along(yaw + side * math::radians(d.angle), v.len);
                hits += self.sweep(r, p, end, v.width, Strike { power: strike.power * d.dmg, ..strike }).0;
                self.s.action(Act::Pierce, p, end, v.width, 0.52);
            }
        }
        let b = e.pierce_boom;
        if self.s.seats[self.s.acting].sheet.has(Perk::PierceBoom) && hits >= b.hits {
            let cd = &mut self.s.seats[self.s.acting].leader.cooldown[0];
            *cd = t + cd.saturating_sub(t) / 2;
            self.area(r, last, b.r, Strike { power: strike.power * b.pct, ..strike });
            self.s.action(Act::PierceBoom, last, last, b.r, 0.58);
        }
        q
    }
    fn sweep_cast(&mut self, r: &Rules, i: usize, c: Cast, v: Rank, strike: Strike) -> P {
        let p = self.s.units[i].pos;
        let yaw = p.aim(c.target);
        let e = &r.champion.perks;
        let t = self.s.step;
        if c.skill == PIERCE {
            return self.piercing_shot(r, p, yaw, v, strike);
        }
        let mut dist = math::sqrt(p.dist2(c.target)).min(v.range);
        while dist > 0. && !self.field.free(p.along(yaw, dist)) {
            dist -= 0.25;
        }
        if dist <= 0. {
            return p;
        }
        let q = p.along(yaw, dist);
        let (_, kills, _) = self.sweep(r, p, q, v.width, strike);
        if kills > 0 {
            let owner = &mut self.s.seats[self.s.acting];
            let cd = &mut owner.leader.cooldown[1];
            let left = cd.saturating_sub(t) as f32 * DT;
            *cd = t + ticks(if owner.sheet.has(Perk::DashReset) && kills >= e.dash_reset {
                (left * 0.5).max(2.5)
            } else {
                (left * 0.6).max(left - kills as f32 * v.refund)
            });
        }
        let hero = &mut self.s.units[i];
        hero.pos = q;
        hero.prev = q;
        self.s.tactics.cancel(hero.id);
        hero.victim = 0;
        hero.goal = None;
        hero.portal = 0;
        self.s.seats[self.s.acting].leader.p = q;
        q
    }
    fn taunt(&mut self, p: P, radius: f32, until: u32) {
        self.near.visit(p, radius, |i| {
            let u = &mut self.s.units[i];
            if self.s.teams.hostile(self.s.acting, u.seat)
                && u.alive()
                && u.k != KING
                && !crate::war::lord(u.k)
                && u.pos.dist2(p) <= math::square(radius)
            {
                u.asleep = false;
                u.victim = self.s.seats[self.s.acting].leader.id;
                u.target_site = false;
                u.due = until;
                u.windup = 0;
            }
            true
        });
    }
    pub(super) fn zones(&mut self, r: &Rules) {
        let t = self.s.step;
        for i in (0..self.s.seats[self.s.acting].leader.zones.len()).rev() {
            let z = self.s.seats[self.s.acting].leader.zones[i];
            if t >= z.end {
                self.s.seats[self.s.acting].leader.zones.swap_remove(i);
                continue;
            }
            if z.next > t {
                continue;
            }
            let mut s = Strike::new(r, z.skill, z.power);
            s.stun = z.stun;
            s.burn = z.burn;
            if z.skill == FLARE {
                self.scorch(r, z.p, z.range, false);
                let dt = r.champion.spells[FLARE].ranks[0].tick;
                self.s.seats[self.s.acting].leader.zones[i].next += ticks(dt);
                s.chill = dt * 2.;
                s.burn = r.burn.dur;
            } else {
                self.s.seats[self.s.acting].leader.zones.swap_remove(i);
                self.s.action(Act::Echo, z.p, z.p, z.range, 0.8);
            }
            self.area(r, z.p, z.range, s);
        }
    }
}
