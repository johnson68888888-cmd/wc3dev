//! Physical responses are independent of damage and persist through rewind, death and landing.
use super::*;
use crate::math;
#[derive(Default, Serialize, Deserialize, Clone, Copy)]
pub struct Lift {
    pub start: u32,
    pub high: f32,
    pub duration: u32,
    /// Whose number it is that hangs in the air, 0 for a throw.
    pub hung: u32,
}
impl Lift {
    pub fn y(self, t: u32) -> f32 {
        if self.duration == 0 || t < self.start || t >= self.start + self.duration {
            return 0.;
        }
        if self.hung > 0 {
            return self.aloft((t - self.start) as f32 * DT, self.duration as f32 * DT);
        }
        let f = (t - self.start) as f32 / self.duration as f32;
        self.high * 4. * f * (1. - f)
    }
    /// Gravity turns over for `lasts` seconds.
    pub fn hang(t: u32, lasts: f32, hung: u32) -> Self {
        Self { start: t, high: 0., duration: ticks(lasts), hung }
    }
    /// Up slowly, straining, and down at once.
    pub fn aloft(self, t: f32, lasts: f32) -> f32 {
        let dice = |k| crate::deeds::show::dice(self.hung as i32, k);
        let u = ((t - 0.25 * dice(1)) / 1.35).clamp(0., 1.);
        let top = if self.high > 0. { self.high * (0.8 + 0.4 * dice(2)) } else { 3.4 + 4.2 * dice(2) };
        let high = top * u * u * (3. - 2. * u) + 0.3 * u * math::sin(t * 2.6 + self.hung as f32);
        let last = 0.9 * ((t - lasts + 0.35) / 0.25).clamp(0., 1.);
        (high + last) * (1. - math::square(((t - lasts + 0.1) / 0.09).clamp(0., 1.)))
    }
    pub fn toss(u: &mut Body, t: u32, high: f32, scale: f32) {
        if high <= 0. {
            return;
        }
        let high = high * math::powf(scale, 0.45) * if u.hero() { 0.5 } else { 1. };
        u.lift = Self { start: t, high, duration: step(math::sqrt(0.36 * high)), hung: 0 }
    }
}
#[derive(Default, Clone, Copy)]
pub struct Blow {
    pub share: f32,
    pub hold: f32,
    pub lift: f32,
    pub shove: f32,
    pub crack: f32,
    pub swallow: bool,
    pub side: bool,
}
impl Blow {
    pub fn damage(share: f32) -> Self {
        Self { share, ..Self::default() }
    }
}
impl Sim {
    pub fn shove(&self, u: &mut Body, aim: f32, by: f32) {
        let dest = u.pos.along(aim, by);
        if dest.inside() && self.field.pass(dest, u.seat) {
            u.pos = dest
        }
    }
    pub fn suffer(&mut self, r: &Rules, j: usize, rite: &Rite, blow: Blow) {
        let mut u = self.s.units[j];
        let stats = self.stats(r, &u);
        let c = &r.war;
        let form = &c.forms[rite.form];
        let s = &mut self.s;
        let tick = s.step;
        let d = s.actor_spec(r, u.k);
        let base = blow.share * form.damage * rite.might;
        let mut wound = r
            .damage(base * if u.hero() { 1. } else { form.weight.man }, c.siege, d, stats.armor - d.armor)
            .against(r, &u);
        if u.hero() {
            wound = wound.max(d.hp * (form.weight.hero * base / c.wounds.of).min(c.wounds.most));
        }
        wound *= s.guard_factor(r, &u);
        if blow.hold > 0. {
            u.stun = u.stun.max(tick + step(if u.hero() { blow.hold.min(0.35) } else { blow.hold }));
        }
        if blow.crack > 0. {
            u.weak = tick + step(blow.crack)
        }
        Lift::toss(&mut u, tick, blow.lift, form.scale);
        if wound > 0. {
            s.war.strikes[slot(rite.form)] += 1;
            s.war.wounds[slot(rite.form)] += wound.min(u.hp);
            u.damage(tick, wound, &mut s.events);
            u.hit = tick;
            u.credit = Some(rite.seat);
            if !u.alive() {
                s.war.losses[slot(rite.form)] += 1;
                u.ash = blow.swallow && !u.hero()
            }
        }
        if blow.shove != 0. {
            let dir = if blow.side {
                let (a, b) = math::sin_cos(rite.yaw);
                let side = (u.pos.0 - rite.origin.0) * b - (u.pos.1 - rite.origin.1) * a;
                rite.yaw + math::sign(side) * std::f32::consts::FRAC_PI_2
            } else {
                rite.target.aim(u.pos)
            };
            self.shove(&mut u, dir, blow.shove * math::powf(form.scale, 0.45));
        }
        self.s.units[j] = u;
    }
    pub fn ruin(&mut self, r: &Rules, index: usize, rite: &Rite, blow: Blow) {
        if blow.share <= 0. {
            return;
        }
        let f = &r.war.forms[rite.form];
        let take = self.s.fort_factor(r, self.s.sites[index].seat);
        let b = &mut self.s.sites[index];
        let d = b.spec(r, &self.s.seats[b.seat].tech);
        let base = f.damage * rite.might * blow.share * f.weight.house;
        let factor = 1. - r.studies.garrison.armor * b.crew.len() as f32;
        let wound = r.damage(base * factor * take, r.war.siege, d, 0.).power;
        self.s.war.wounds[slot(rite.form)] += wound.min(b.hp);
        self.s.war.strikes[slot(rite.form)] += 1;
        b.damage(self.s.step, wound, &mut self.s.events);
    }
}
