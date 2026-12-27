//! Evaluate footprints at the moment of impact. Every soldier touched by the area is considered.
use super::force::Blow;
use super::rites::Contact;
use super::*;
use crate::math;
#[derive(Clone, Copy)]
struct Point {
    x: f32,
    z: f32,
    r: f32,
    wall: bool,
}
impl Point {
    fn strip(self, from: f32, to: f32, wide: f32) -> bool {
        self.z > from - self.r && self.z < to + self.r && self.x.abs() < wide + self.r
    }
    fn ring(self, x: f32, z: f32, r: f32) -> bool {
        math::square(self.x - x) + math::square(self.z - z) <= math::square(r + self.r)
    }
    fn fan(self, range: f32, fan: f32) -> bool {
        self.ring(0., 0., range) && self.z >= -self.r && self.x.abs() < self.z.max(0.) * math::tan(fan) + self.r
    }
}
impl Rite {
    fn point(&self, f: &Form, p: P, width: f32, wall: bool) -> Point {
        let o = if self.clip == ULT { self.target } else { self.origin };
        let (s, c) = math::sin_cos(self.yaw);
        let dx = p.0 - o.0;
        let dz = p.1 - o.1;
        Point { x: (c * dx - s * dz) / f.scale, z: (s * dx + c * dz) / f.scale, r: width / f.scale, wall }
    }
    fn touch(&mut self, c: &Council, a: Point, event: Contact, id: u32) -> Option<Blow> {
        use Contact::*;
        if self.clip == BASIC {
            return self.ordinary(c, a, event);
        }
        match (self.form, event) {
            (SLAB, Main(k)) => {
                let d = &c.slab;
                if a.strip(-d.long, d.long, d.wide) {
                    if k == 0 {
                        return (!a.wall).then_some(Blow { lift: d.toss, hold: 1., ..Blow::damage(d.share) });
                    }
                    Some(Blow { swallow: true, ..Blow::damage(if a.wall { d.wall } else { d.crush }) })
                } else {
                    (k > 0 && a.strip(-d.long - d.rim, d.long + d.rim, d.wide + d.rim)).then_some(Blow::damage(d.spill))
                }
            }
            (SUNDER, Main(k)) => {
                let d = &c.fault;
                if k == 0 {
                    return a.strip(d.from, d.to, d.half).then_some(Blow { hold: 0.4, ..Blow::damage(d.share) });
                }
                (a.strip(d.from, d.to, d.wide) && a.x.abs() > d.safe + a.r).then_some(Blow {
                    hold: 0.8,
                    side: true,
                    shove: -1.5,
                    ..Blow::damage(d.pane)
                })
            }
            (VIGIL, Main(0)) => a.ring(0., 0., c.vigil.r).then_some(Blow { hold: 0.6, ..Blow::damage(c.vigil.share) }),
            (VIGIL, Main(_)) => {
                a.ring(0., 0., c.vigil.wave).then_some(Blow { lift: 2.5, shove: 4., ..Blow::damage(c.vigil.burst) })
            }
            (JAWS, Main(_)) => {
                let d = &c.jaws;
                let share = if math::hypot(a.x, a.z) < d.throat { d.swallow } else { d.share };
                a.ring(0., 0., d.r).then_some(Blow { swallow: true, hold: d.daze, ..Blow::damage(share) })
            }
            (JAWS, Pull) => {
                (!a.wall && a.ring(0., 0., c.jaws.r)).then_some(Blow { shove: -c.jaws.drag * DT, ..Blow::default() })
            }
            (CANNON, Main(k)) => a.ring(0., 9., c.beats.r).then_some(Blow {
                hold: if k == 0 { c.beats.daze } else { 0. },
                lift: c.beats.jolt,
                ..Blow::default()
            }),
            (CANNON, Pass { j, back }) => {
                let d = &c.beats;
                let len = (d.to - d.from) * 0.125;
                let z = d.from + j as f32 * len;
                if !a.strip(z, z + len, d.half) {
                    return None;
                }
                let already = if back { &mut self.counter } else { &mut self.victims };
                if already.contains(&id) {
                    return None;
                }
                already.push(id);
                let share = if back {
                    d.echo
                } else if a.wall {
                    d.wall
                } else {
                    d.share
                };
                Some(Blow { lift: d.toss, side: true, shove: if back { 1. } else { 2.4 }, ..Blow::damage(share) })
            }
            _ => None,
        }
    }
    fn ordinary(&self, c: &Council, a: Point, event: Contact) -> Option<Blow> {
        if let Contact::After(i) = event {
            let [z, _, x] = c.forms[self.form].clips[BASIC].at[i];
            let d = &c.decree.lane;
            let pt = Point { x: a.x - x, z: a.z - z, ..a };
            return pt.strip(d.from, d.to, d.half).then_some(Blow::damage(d.share));
        }
        let Contact::Main(i) = event else { return None };
        let [z, _, x] = c.forms[self.form].clips[BASIC].at[i];
        match self.form {
            SLAB => a.ring(x, z, c.decree.r).then_some(Blow::damage(c.decree.shares[i])),
            SUNDER | VIGIL => {
                let d = if self.form == SUNDER { &c.cleave } else { &c.talons };
                a.fan(d.reach, d.fan).then_some(Blow::damage(d.share))
            }
            JAWS => a
                .fan(c.bite.reach, c.bite.fan)
                .then_some(Blow { crack: c.bite.sunder_time, ..Blow::damage(c.bite.share) }),
            _ if i < 2 => {
                let d = if i == 0 { &c.fury.jab } else { &c.fury.rip };
                a.strip(d.from, d.to, d.half).then_some(Blow { shove: d.push, lift: d.toss, ..Blow::damage(d.share) })
            }
            _ => a
                .ring(x, z, c.fury.slam.r)
                .then_some(Blow { lift: c.fury.slam.toss, ..Blow::damage(c.fury.slam.share) }),
        }
    }
}
impl Sim {
    pub(super) fn contact(&mut self, r: &Rules, rite: &mut Rite, event: Contact) {
        let c = &r.war;
        let f = &c.forms[rite.form];
        let mut touched = Vec::new();
        let center = if rite.clip == ULT { rite.target } else { rite.origin };
        let area = if rite.form == CANNON && rite.clip == ULT {
            c.beats.to * f.scale + 2.
        } else if rite.form == SUNDER {
            (c.fault.to + c.fault.wide) * f.scale + 2.
        } else {
            19. * f.scale + 2.
        };
        self.near.visit(center, area, |i| {
            let u = &self.s.units[i];
            if self.s.teams.hostile(rite.seat, u.seat) && u.alive() {
                let a = rite.point(f, u.pos, 0.35, false);
                if let Some(w) = rite.touch(c, a, event, u.id) {
                    touched.push((i, w));
                }
            }
            true
        });
        for (i, w) in touched {
            self.suffer(r, i, rite, w)
        }
        for i in 0..self.s.sites.len() {
            let b = &self.s.sites[i];
            if b.hp <= 0. || !self.s.teams.hostile(rite.seat, b.seat) {
                continue;
            }
            let d = b.spec(r, &self.s.seats[b.seat].tech);
            let a = rite.point(f, b.p, math::sqrt((d.width * d.depth) as f32) * 0.5, true);
            if let Some(w) = rite.touch(c, a, event, b.id) {
                self.ruin(r, i, rite, w);
            }
        }
        if rite.clip == BASIC
            && let Contact::Main(i) = event
        {
            let [z, _, x] = f.clips[BASIC].at[i];
            let p = rite.origin.along(rite.yaw, z * f.scale).along(rite.yaw + std::f32::consts::FRAC_PI_2, x * f.scale);
            let landing = if rite.form == VIGIL { rite.target } else { p };
            self.s.action(Act::LordStrike(rite.form), rite.origin, landing, 0., 0.73);
        }
    }
}
