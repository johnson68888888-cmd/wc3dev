//! Boss target scoring uses local bins for soldiers and the short building list for armed towers and barriers.
use super::*;
use crate::math;
use std::f32::consts::TAU;
fn turn(yaw: f32, desired: f32) -> f32 {
    let d = math::rem_euclid(desired - yaw, TAU);
    if d > std::f32::consts::PI { d - TAU } else { d }
}
impl Sim {
    pub(crate) fn victim(&self, seat: SeatId, id: u32) -> Option<P> {
        if let Some(&i) = self.near.index_of(&id) {
            let u = &self.s.units[i];
            return (self.s.teams.hostile(seat, u.seat) && u.alive() && u.id != self.near.cloaked[u.seat.index()])
                .then_some(u.pos);
        }
        self.s.sites.iter().find(|b| b.id == id && b.hp > 0. && self.s.teams.hostile(seat, b.seat)).map(|b| b.p)
    }
    pub fn pivot(&self, f: &Form, a: &mut Lord) {
        self.pivot_by(f, a, 1.)
    }
    /// Where its mark is now.
    pub fn sight(&self, a: &mut Lord) {
        if let Some(p) = self.victim(a.seat, a.mark) {
            a.target = p
        }
    }
    /// The same at a share of its speed.
    pub fn pivot_by(&self, f: &Form, a: &mut Lord, share: f32) {
        self.sight(a);
        Self::lean(f, a, share)
    }
    /// Turns it towards its target as it is, at `share` of its usual speed.
    pub fn lean(f: &Form, a: &mut Lord, share: f32) {
        let delta = turn(a.yaw, a.last.aim(a.target));
        let limit = f.turn * share * DT;
        a.yaw += delta.clamp(-limit, limit)
    }
    fn site_priority(&self, r: &Rules, f: &Form, b: &Site) -> f32 {
        let taste = &f.taste;
        let d = b.spec(r, &self.s.seats[b.seat].tech);
        if b.k == CC {
            taste.house * 0.3
        } else if matches!(b.k, Building::WOOD | Building::STONE | Building::GATE) {
            taste.wall
        } else if d.damage > 0. {
            taste.gun
        } else if d.income != [0, 0] || b.k == MILL {
            taste.work
        } else {
            taste.house
        }
    }
    fn pick(&self, r: &Rules, seat: SeatId, f: &Form, p: P) -> (u32, P) {
        let mut mark = self
            .s
            .sites
            .iter()
            .filter(|b| b.k == CC && b.hp > 0. && self.s.teams.hostile(seat, b.seat))
            .min_by(|a, b| p.dist2(a.p).total_cmp(&p.dist2(b.p)))
            .map_or((0, p), |b| (b.id, b.p));
        let mut best = 0.;
        let taste = &f.taste;
        let mut weigh = |id: u32, q: P, bonus: f32| {
            let range = math::sqrt(q.dist2(p));
            if range > f.sight {
                return;
            }
            let score = bonus / (1. + range / f.scale);
            if score > best {
                mark = (id, q);
                best = score;
            }
        };
        self.near.visit(p, f.sight, |j| {
            let u = &self.s.units[j];
            if self.s.teams.hostile(seat, u.seat) && u.alive() && u.id != self.near.cloaked[u.seat.index()] {
                let d = self.s.actor_spec(r, u.k);
                weigh(
                    u.id,
                    u.pos,
                    if u.hero() {
                        taste.hero
                    } else if d.range > 3. {
                        taste.shot
                    } else {
                        taste.front
                    },
                )
            }
            true
        });
        for b in &self.s.sites {
            if b.hp <= 0. || !self.s.teams.hostile(seat, b.seat) {
                continue;
            }
            weigh(b.id, b.p, self.site_priority(r, f, b))
        }
        mark
    }
    /// Begins a clip where it is told: here as a rite, or in deeds/doom.
    pub fn unleash(&mut self, r: &Rules, a: &mut Lord, clip: usize, n: usize) {
        if told(a.form, clip) {
            self.begin_doom(r, a, clip)
        } else {
            self.s.begin_rite(r, a, clip, n);
            self.charge(r, a, clip, n)
        }
    }
    pub fn decide(&mut self, r: &Rules, a: &mut Lord, u: &mut Body, n: usize) {
        if self.s.seal.freed > 0 {
            return self.hunt_city(r, a, u, n);
        }
        let f = &r.war.forms[a.form];
        let t = self.s.step;
        if t >= a.look || self.victim(a.seat, a.mark).is_none() {
            (a.mark, a.target) = self.pick(r, a.seat, f, u.pos);
            a.look = t + step(0.5)
        }
        self.pivot(f, a);
        let angle = turn(a.yaw, u.pos.aim(a.target)).abs();
        let d = math::sqrt(u.pos.dist2(a.target));
        if let Some(clip) = self.doom_choice(r, a, u, n) {
            self.unleash(r, a, clip, n);
            return;
        }
        if angle < 0.46 && d <= f.reach + 0.6 {
            self.unleash(r, a, BASIC, n);
            return;
        }
        if angle > 1.14 {
            a.clip = IDLE;
            return;
        }
        if !self.march_lord(r, a, u) && angle < 0.55 {
            self.unleash(r, a, BASIC, n)
        }
    }
    /// Walks towards its target whatever stands around it.
    pub fn parade(&mut self, r: &Rules, a: &mut Lord, u: &mut Body) {
        self.pivot(&r.war.forms[a.form], a);
        if turn(a.yaw, u.pos.aim(a.target)).abs() > 1.14 {
            a.clip = IDLE
        } else {
            self.march_lord(r, a, u);
        }
    }
    /// One step of its walk. False when it is blocked.
    fn march_lord(&mut self, r: &Rules, a: &mut Lord, u: &mut Body) -> bool {
        if a.clip != WALK {
            a.clip = WALK;
            a.start = self.s.step;
        }
        let f = &r.war.forms[a.form];
        let speed = self.chilled_speed(r, u).max(r.war.hard.slowed) * f.speed;
        let p = u.pos.along(a.yaw, speed * DT);
        if self.field.free(p) {
            u.pos = p;
            return true;
        }
        let route = self.field.walk(u.seat, u.pos, None);
        let alt = u.pos.along(u.pos.aim(route), speed * DT);
        let free = self.field.free(alt);
        if free {
            u.pos = alt
        }
        free
    }
}
