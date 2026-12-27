//! Releases are independent from the presentation clock. Every cue records resolved geometry.
use super::*;
impl Sim {
    pub(super) fn release(&mut self, r: &Rules, i: usize, c: Cast) {
        let spell = &r.champion.spells[c.skill];
        let t = self.s.step;
        let p = self.s.units[i].pos;
        let v = self.s.kit.mods.rank(c.skill, spell.ranks[c.lv]);
        let power = v.dmg * self.sheet.amp[c.skill % 5];
        let mut strike = Strike::new(r, c.skill, power);
        strike.stun = v.stun;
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
            DAWN | STOMP => {
                self.area(r, p, v.r, strike);
                if c.skill == DAWN {
                    self.mend(p, v.r, v.heal)
                } else if self.sheet.has(Perk::Aftershock) {
                    let echo = r.champion.perks.aftershock;
                    let at = t + ticks(echo.delay);
                    self.s.leader.zones.push(FieldSpell {
                        skill: STOMP,
                        next: at,
                        end: at + 1,
                        p,
                        range: v.r,
                        power: power * echo.pct,
                        stun: v.stun * 0.5,
                    });
                }
            }
            BULWARK | UNBOWED => {
                let h = &mut self.s.leader;
                if c.skill == UNBOWED {
                    h.ward = until
                } else {
                    h.wall = until
                }
                h.raised = t;
                h.thorns = t;
                self.taunt(p, v.r, until);
                life = v.dur;
            }
            WINDWALK => {
                self.s.leader.wind = until;
                life = 0.6;
            }
            STORM => {
                self.s.leader.storm = until;
                self.s.leader.pulse = t;
                life = v.dur;
            }
            NOVA => {
                q = c.target;
                strike.chill = v.slow;
                if self.sheet.has(Perk::NovaShatter) {
                    strike.shatter = r.champion.perks.nova_shatter
                }
                self.area(r, q, v.r, strike);
            }
            RAISE => {
                self.raise(r, p, v);
                radius = v.ring;
            }
            WYRM => {
                // Leave the caster visible below the wing. Range and breath use this same airborne location.
                let wing = if p.0 < -(self.s.width() as f32 * 0.5) + v.r { v.r } else { -v.r };
                let entry = p.offset(wing, 0.);
                self.s.leader.dragon = Dragon {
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
                life = v.arrive;
            }
            _ => return,
        }
        self.relic_cast(r, i, c.skill, p, q, v);
        if c.skill == FLARE && self.s.relic(EMBER) {
            life += r.stores.legends[EMBER].dur
        }
        self.s.cue(&spell.key, p, q, radius, life);
    }
    fn flare(&mut self, r: &Rules, p: P, v: Rank) {
        let t = self.s.step;
        if self.sheet.has(Perk::Meteor) {
            let m = r.champion.perks.meteor;
            self.area(r, p, v.r, Strike { stun: m.stun, ignite: true, ..Strike::new(r, FLARE, m.dmg) });
            self.s.cue("meteor", p, p, v.r, 0.85);
        }
        self.s.leader.zones.push(FieldSpell {
            skill: FLARE,
            next: t,
            end: t + ticks(v.dur),
            p,
            range: v.r,
            power: v.dps * v.tick * self.sheet.amp[FLARE],
            stun: 0.,
        });
    }
    fn sweep_cast(&mut self, r: &Rules, i: usize, c: Cast, v: Rank, strike: Strike) -> P {
        let p = self.s.units[i].pos;
        let yaw = p.aim(c.target);
        let e = &r.champion.perks;
        let t = self.s.step;
        if c.skill == PIERCE {
            let q = p.along(yaw, v.len);
            let (hits, _, last) = self.sweep(r, p, q, v.width, strike);
            if self.s.relic(SPLIT) {
                let d = &r.stores.legends[SPLIT];
                for side in [-1., 1.] {
                    let end = p.along(yaw + side * d.angle.to_radians(), v.len);
                    self.sweep(r, p, end, v.width, Strike { power: strike.power * d.dmg, ..strike });
                    self.s.cue("pierce", p, end, v.width, 0.52);
                }
            }
            let b = e.pierce_boom;
            if self.sheet.has(Perk::PierceBoom) && hits >= b.hits {
                let cd = &mut self.s.leader.cooldown[0];
                *cd = t + cd.saturating_sub(t) / 2;
                self.area(r, last, b.r, Strike { power: strike.power * b.pct, ..strike });
                self.s.cue("pierceBoom", last, last, b.r, 0.58);
            }
            return q;
        }
        let mut dist = p.dist2(c.target).sqrt().min(v.range);
        while dist > 0. && !self.field.free(p.along(yaw, dist)) {
            dist -= 0.25;
        }
        if dist <= 0. {
            return p;
        }
        let q = p.along(yaw, dist);
        let (_, kills, _) = self.sweep(r, p, q, v.width, strike);
        if kills > 0 {
            let cd = &mut self.s.leader.cooldown[1];
            let left = cd.saturating_sub(t) as f32 * DT;
            *cd = t + ticks(if self.sheet.has(Perk::DashReset) && kills >= e.dash_reset {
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
        self.s.leader.p = q;
        q
    }
    fn taunt(&mut self, p: P, radius: f32, until: u32) {
        self.near.visit(p, radius, |i| {
            let u = &mut self.s.units[i];
            if !u.ally() && u.alive() && u.k != KING && !crate::war::lord(u.k) && u.pos.dist2(p) <= radius.powi(2) {
                u.asleep = false;
                u.victim = self.s.leader.id;
                u.target_site = false;
                u.due = until;
                u.windup = 0;
            }
            true
        });
    }
    pub(super) fn zones(&mut self, r: &Rules) {
        let t = self.s.step;
        for i in (0..self.s.leader.zones.len()).rev() {
            let z = self.s.leader.zones[i];
            if t >= z.end {
                self.s.leader.zones.swap_remove(i);
                continue;
            }
            if z.next > t {
                continue;
            }
            let mut s = Strike::new(r, z.skill, z.power);
            s.stun = z.stun;
            if z.skill == FLARE {
                self.scorch(r, z.p, z.range, false);
                let dt = r.champion.spells[FLARE].ranks[0].tick;
                self.s.leader.zones[i].next += ticks(dt);
                s.chill = dt * 2.;
                s.ignite = true;
            } else {
                self.s.leader.zones.swap_remove(i);
                self.s.cue("echo", z.p, z.p, z.range, 0.8);
            }
            self.area(r, z.p, z.range, s);
        }
    }
}
