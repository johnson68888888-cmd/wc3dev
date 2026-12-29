//! Local steering over a shared flow field. Do not run path searches per individual.
use crate::math;
use crate::space::reach::Reach;
use crate::{game::Sim, model::*};
impl Sim {
    pub fn march(&mut self, r: &Rules) {
        self.near.prepare(r, &self.s.units);
        let assault = self.s.assault(r);
        let mut closing = 0;
        let mut thin = 0;
        for i in 0..self.s.waves.len() {
            if let Some((owner, single)) = self.s.last_approach(r, i) {
                closing |= owner.bit();
                if single {
                    thin |= owner.bit()
                }
            }
        }
        let t = self.s.step;
        let weather = self.s.weather(r);
        let cold = self.s.night(r) && self.s.trip.is_some_and(|t| t.cold || t.sky == 2);
        let speed = weather.z_spd;
        let pace = speed * if self.s.night(r) { r.climate.night.spd } else { 1. };
        for i in 0..self.s.units.len() {
            let mut u = self.s.units[i];
            if !u.alive() || crate::war::lord(u.k) {
                continue;
            }
            if u.condition.casting <= t {
                u.prev = u.pos;
            }
            if u.burn > 0 {
                u.burn -= 1;
                if u.burn.is_multiple_of(ticks(r.burn.tick)) {
                    u.wound(
                        r,
                        self.s.step,
                        r.damage(r.burn.dps * r.burn.tick, r.burn.attack, &r.units[u.k], u.armor_extra(r, t))
                            .burning(true),
                        false,
                        &mut self.s.events,
                    );
                    if !u.alive() || crate::war::lord(u.k) {
                        u.ash = u.credit.is_some_and(|owner| self.s.seats[owner].tech.active(crate::research::OIL));
                        self.s.units[i] = u;
                        continue;
                    }
                }
            }
            if u.condition.casting > t || u.stun > t || u.rise > t || u.hero() && self.s.seats[u.seat].leader.busy() {
                self.s.units[i] = u;
                continue;
            }
            if u.portal > 0 && self.as_seat(u.seat, |g| g.travel(r, &mut u)) {
                self.near.moved(i, u.pos);
                self.s.units[i] = u;
                continue;
            }
            if u.asleep {
                if (t + u.id).is_multiple_of(8)
                    && (u.camp == 0 && self.field.dist[u.pos.cell()] < r.zombie.wake_flow as u16
                        || self
                            .near
                            .nearest(
                                r,
                                &self.s.units,
                                u.pos,
                                Reach::bare(r.zombie.wake_soldier * weather.z_see),
                                self.s.teams.foes(u.seat),
                            )
                            .is_some())
                {
                    u.asleep = false;
                }
                self.s.units[i] = u;
                continue;
            }
            let column = assault.column(&u);
            let mut target = if self.s.teams.guided(u.seat) {
                self.guard(r, &mut u)
            } else if column.is_none() {
                self.patrol(r, &mut u)
            } else {
                self.hunt(r, &mut u)
            };
            // The final boss must reach combat before the ordinary end-of-wave passage opens.
            // A distant boss pinned by the crowd can take the same clear route on its own.
            let delayed = (u.k == KING || u.k == r.unsealed.hell.father) && self.s.late_boss(r, &u);
            let mut delta = if u.hold {
                P::default()
            } else if let Some(seat) = column
                && (delayed || seat.in_set(closing))
                && u.victim == 0
                && let Some(q) = target
            {
                // Finish the approach without sleepers becoming permanent walls. Respect solid terrain on both axes.
                if !self.field.free(P(q.0, u.pos.1)) && !self.field.free(P(u.pos.0, q.1)) {
                    target = self.field.next_open(u.pos).or(target)
                }
                if delayed || seat.in_set(thin) {
                    P::default()
                } else {
                    self.near.passing_sleepers(&u, &self.s.units, r)
                }
            } else {
                self.near.push(&u, &self.s.units, r)
            };
            if let Some(p) = target {
                let dx = p.0 - u.pos.0;
                let dz = p.1 - u.pos.1;
                let len = math::hypot(dx, dz);
                if len > 0.005 {
                    let speed = if self.s.teams.guided(u.seat) {
                        self.stats(r, &u).speed * weather.s_spd
                    } else {
                        r.units[u.k].speed
                            * pace
                            * self.chilled_speed(r, &u)
                            * if cold && u.burn == 0 { r.region.cold } else { 1. }
                    };
                    let speed = if self.s.land.vigil.is_some_and(|w| w.tide) {
                        speed * self.s.tidal_speed(r, &u)
                    } else {
                        speed
                    };
                    let speed = (speed * DT * if u.condition.drain > 0. { r.wild.thirst.spd } else { 1. }).min(len);
                    delta = delta.offset(dx * speed / len, dz * speed / len);
                    u.yaw = math::atan2(dx, dz);
                }
            }
            let a = u.pos.offset(delta.0, 0.);
            if self.field.pass(a, u.seat) {
                u.pos = a
            }
            let b = u.pos.offset(0., delta.1);
            if self.field.pass(b, u.seat) {
                u.pos = b
            }
            self.near.moved(i, u.pos);
            u.phase = math::fract(u.phase + math::sqrt(u.pos.dist2(u.prev)) / r.units[u.k].stride);
            self.s.units[i] = u;
        }
    }
    fn guard(&mut self, r: &Rules, u: &mut Body) -> Option<P> {
        if self.s.tactics.active(u.id) {
            return self.directive(r, u);
        }
        if let Some(goal) = u.goal {
            let dist = goal.dist2(u.pos);
            let radius = u.tolerance.max(0.55);
            if dist <= radius * radius || u.due >= ticks(r.soldier.stuck_t) {
                u.goal = None;
                u.portal = 0;
                u.due = 0;
            } else {
                // An unplanned rally may be within one exit stride and still outside
                // the ordinary arrival radius when several recruits crowd the same door.
                let last = if self.s.combined() && !u.hero() && u.post == 0 {
                    r.build.rally_ahead + r.build.rally_spread * 0.5
                } else {
                    0.9
                };
                if dist < math::square(radius + last) {
                    u.due += 1
                }
                return Some(self.field.walk(u.seat, u.pos, Some(goal)));
            }
        }
        let d = &r.units[u.k];
        let stats = self.stats(r, u);
        if d.hand_to_hand()
            && !u.hold
            && self.s.step >= u.swing + ticks(stats.rate)
            && let Some(i) = self.near.nearest(
                r,
                &self.s.units,
                u.pos,
                Reach::of(d, r.soldier.melee_acquire),
                self.s.teams.foes(u.seat),
            )
        {
            let foe = self.s.units[i];
            let (p, reach) = (foe.pos, Reach::of(d, stats.range));
            if !reach.holds(p.dist2(u.pos), reach.body(r, foe.k)) {
                return Some(p);
            }
        }
        None
    }
    /// Whom a raider goes for until it looks round again.
    fn choose_prey(&self, r: &Rules, u: &mut Body) {
        let (t, d) = (self.s.step, &r.units[u.k]);
        u.due = t + 5 + u.id % 5;
        u.victim = self.hunt_target(r, u.seat, u.pos);
        if d.skill == crate::rules::Skill::Acid {
            u.due = t + ticks(r.climate.spit.think);
            if u.victim == 0
                && let Some(j) =
                    self.near.nearest(r, &self.s.units, u.pos, Reach::bare(d.range), self.s.teams.foes(u.seat))
            {
                u.victim = self.s.units[j].id;
            }
        }
        u.target_site = false
    }
    fn hunt(&mut self, r: &Rules, u: &mut Body) -> Option<P> {
        let t = self.s.step;
        let d = &r.units[u.k];
        if u.windup > 0 && u.workshop_troop() && self.legion_advance(r, u) {
            return None;
        }
        if !u.target_site && u.victim != 0 && self.near.cloaked.contains(&u.victim) {
            u.windup = 0;
            u.due = t;
            u.victim = 0;
        }
        if u.windup > 0 {
            u.windup -= 1;
            if u.windup == 0 {
                self.blow(r, u)
            }
            return None;
        }
        // The witch walks with the horde and stops only to call, or beside whoever she would have to strike.
        let witch = u.k == r.legion.crowd.witch.unit;
        if t < u.cool || witch && t < u.condition.casting {
            return None;
        }
        let seek = t >= u.due;
        if seek {
            self.choose_prey(r, u)
        }
        let mut target = None;
        let mut arm = 0.;
        if !u.target_site
            && let Some(&i) = self.near.index_of(&u.victim)
        {
            let foe = &self.s.units[i];
            target = Some(foe.pos);
            arm = self.claws(r, d, foe)
        }
        let soldier = target.is_some_and(|p| u.pos.dist2(p) <= arm * arm);
        // A rival hive can block the chase far away from all cities. Test its footprint on
        // target refresh only. The shared distance field deliberately leads to human cities.
        let rival = seek
            && self.s.mode.waves.len() > 1
            && self.s.mode.waves.iter().any(|w| self.s.teams.hostile(u.seat, w.seat));
        let site = if !soldier && d.skill != crate::rules::Skill::Acid && (self.field.dist[u.pos.cell()] <= 4 || rival)
        {
            self.field.site_near(u.seat, u.pos, d.body + r.zombie.reach_building)
        } else {
            0
        };
        if soldier || site != 0 {
            if site != 0 {
                u.target_site = true;
                u.victim = site;
                target = self.s.sites.iter().find(|b| b.id == site).map(|b| b.p);
            }
            u.yaw = u.pos.aim(target.unwrap_or(P::default()));
            if witch {
                return None;
            }
            u.swing = t;
            if u.workshop_troop() && self.legion_start(r, u, target.unwrap_or(u.pos)) {
                return None;
            }
            u.windup = ticks(d.rate * r.zombie.hit_at).max(1);
            u.cool = t + ticks(d.rate);
            return None;
        }
        if let Some(q) = target {
            let yaw = u.pos.aim(q);
            if self.field.free(u.pos.offset(math::sin(yaw) * 0.5, math::cos(yaw) * 0.5)) {
                return Some(q);
            }
        }
        if u.victim == 0
            && self.s.seal.freed != 0
            && let Some(order) = self.escort_order(r, u)
        {
            return order;
        }
        Some(self.field.walk(u.seat, u.pos, None))
    }
}
