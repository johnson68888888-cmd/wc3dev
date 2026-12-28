use super::*;
use crate::math;
use std::f32::consts::FRAC_PI_2;
impl Body {
    pub fn armor_extra(&self, r: &Rules, t: u32) -> f32 {
        let armor = self.growth * r.wave.armor_per_wave;
        if self.condition.sunder > t { (armor - r.wild.stag[2].sunder).max(-r.units[self.k].armor) } else { armor }
    }
}
impl Wilderness {
    pub(super) fn arrival(&self, kind: Aspect, slot: usize, x: f32, z: f32, run: f32) -> Option<f32> {
        let d = self.spell(kind, slot);
        let dist = math::hypot(x, z);
        let delay = if kind == FIRE {
            if dist > self.forge.arena {
                return None;
            }
            let (x, z) = (x / self.scale, z / self.scale);
            let until = match slot {
                0 => {
                    let u = (z - self.rift.z) / self.rift.length;
                    if (x - self.rift.x).abs() > self.rift.half_width || !(0. ..=1.).contains(&u) {
                        return None;
                    }
                    u * self.rift.travel
                }
                1 => {
                    self.targets.iter().position(|[a, b]| math::hypot(x - a, z - b) <= self.bolide.radius)? as f32
                        * self.bolide.delay
                }
                _ => {
                    let u = dist / (self.nova.radius * self.scale);
                    if u > 1. {
                        return None;
                    }
                    u * self.nova.travel
                }
            };
            until * d.duration
        } else {
            match slot {
                0 if x.abs() <= d.half && z >= d.near && z <= d.far => (z - d.near) / (d.far - d.near) * d.wave,
                1 if dist <= d.radius => dist / d.radius * d.wave,
                2 if run > 0. && x.abs() <= d.half && z >= 0. && z <= run + d.chest => {
                    (z - d.chest).max(0.) / run * d.dash
                }
                _ => return None,
            }
        };
        Some(d.contact + delay)
    }
}
impl Sim {
    pub(crate) fn protected(&self, u: &Body) -> bool {
        u.k == KING
            || crate::war::lord(u.k)
            || u.camp > 0 && self.s.camps.get(u.camp as usize - 1).is_some_and(|g| g.chief == u.id)
    }
    pub(super) fn ancient_aura(&mut self, r: &Rules, a: &mut Ancient, b: Body) {
        let w = &r.wild;
        let fire = a.kind == FIRE;
        let radius = if fire { w.heat.radius } else { w.thirst.radius };
        let t = self.s.step;
        self.near.visit(b.pos, radius, |j| {
            let u = &mut self.s.units[j];
            if u.alive()
                && self.s.teams.hostile(b.seat, u.seat)
                && u.pos.dist2(b.pos) <= radius * radius
                && u.k != KING
                && !crate::war::lord(u.k)
                && !(u.camp > 0 && self.s.camps.get(u.camp as usize - 1).is_some_and(|g| g.chief == u.id))
            {
                if fire && r.units[u.k].wild != FIRE {
                    let (seen, n) = a.heat.entry(u.id).or_default();
                    *seen = t;
                    *n += 1;
                    if *n >= ticks(w.heat.interval) {
                        *n = 0;
                        let burn = (w.heat.flat + w.heat.fraction * u.max).min(u.hp);
                        u.wound(r, t, burn, false, &mut self.s.events);
                        u.hit = t;
                        u.credit = Some(b.seat);
                        u.asleep = false
                    }
                } else if !fire {
                    u.condition.drain = 1. - w.thirst.heal;
                    a.marked.push(u.id)
                }
            }
            true
        });
        a.heat.retain(|_, (t0, _)| *t0 == t);
    }
    pub(super) fn ancient_contact(&mut self, r: &Rules, j: usize, kind: Aspect, c: &mut Casting) {
        let t = self.s.step;
        let d = r.wild.spell(kind, c.slot);
        let age = (t - c.start) as f32 * DT;
        let b = self.s.units[j];
        self.s.units[j].prev = b.pos;
        if age < d.contact {
            return;
        }
        if kind == STAG && c.slot == 2 {
            let p = c.origin.along(c.yaw, c.run * ((age - d.contact) / d.dash).clamp(0., 1.));
            if self.field.pass(p, b.seat) {
                self.s.units[j].pos = p
            }
        }
        let span =
            if kind == FIRE { d.duration * r.wild.nova.travel.max(r.wild.rift.travel) } else { d.wave.max(d.dash) };
        if age > d.contact + span + DT {
            return;
        }
        let mut victims = vec![];
        let radius = if kind == FIRE { r.wild.forge.arena } else { r.wild.stag[0].far + 1. };
        self.near.visit(c.origin, radius, |i| {
            let u = &self.s.units[i];
            if self.s.teams.hostile(b.seat, u.seat) && u.alive() {
                let (x, z) = local(c.origin, c.yaw, u.pos);
                if let Some(at) = r.wild.arrival(kind, c.slot, x, z, c.run)
                    && math::ceil(at * HZ as f32) as u32 == t - c.start
                    && c.hit.insert(u.id)
                {
                    victims.push((i, x, z))
                }
            }
            true
        });
        for v in victims {
            self.ancient_strike(r, c, b, kind, v)
        }
    }
    fn ancient_strike(&mut self, r: &Rules, c: &Casting, b: Body, kind: Aspect, (i, x, z): (usize, f32, f32)) {
        let t = self.s.step;
        let w = &r.wild;
        let d = w.spell(kind, c.slot);
        let mut u = self.s.units[i];
        let (power, atk) = if kind == FIRE { (d.damage, w.magic) } else { (r.units[b.k].damage * d.mul, w.chaos) };
        let def = self.s.actor_spec(r, u.k);
        let extra = if self.s.teams.guided(u.seat) { self.stats(r, &u).armor - def.armor } else { u.armor_extra(r, t) };
        let factor = if self.s.teams.guided(u.seat) { self.s.guard_factor(r, &u) } else { 1. };
        u.hit = t;
        u.asleep = false;
        u.wound(r, t, r.damage(power, atk, def, extra) * factor, false, &mut self.s.events);
        if u.alive() && !self.protected(&u) {
            let mut stun = d.daze;
            let mut push = d.knock;
            if kind == FIRE {
                if c.slot == 1 {
                    stun = w.blow.stun
                }
                if c.slot == 2 {
                    push = w.blow.knock
                }
            } else if c.slot == 0 && z >= d.far - d.bite.long {
                stun += d.bite.daze
            }
            if stun > 0. {
                u.stun = u.stun.max(t + ticks(stun));
                u.windup = 0
            }
            if d.sunder > 0. {
                u.condition.sunder = t + ticks(d.sunder_time)
            }
            if push > 0. {
                let yaw = if d.sunder > 0. {
                    c.yaw + if x < 0. { -FRAC_PI_2 } else { FRAC_PI_2 }
                } else {
                    c.origin.aim(u.pos)
                };
                self.slide_foe(&mut u, yaw, push)
            }
        }
        self.s.units[i] = u
    }
    pub fn slide_foe(&self, u: &mut Body, yaw: f32, by: f32) {
        let origin = u.pos;
        let steps = math::ceil(by.abs() * 4.) as usize;
        for k in 1..=steps {
            let q = origin.along(yaw, by * k as f32 / steps as f32);
            if !self.field.pass(q, u.seat) {
                break;
            }
            u.pos = q;
        }
    }
}
