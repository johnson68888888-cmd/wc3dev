//! Shared targeting, damage and displacement for move contacts.
use super::*;
impl Sim {
    pub(super) fn preferred_foe(near: &[Foe], victim: u32) -> Option<Foe> {
        near.iter().find(|q| q.id == victim).or(near.first()).copied()
    }
    /// Living enemies of `seat` whose bodies reach into the circle, nearest first.
    pub(super) fn foes_near(&self, r: &Rules, seat: SeatId, p: P, reach: f32) -> Vec<Foe> {
        let mut out = vec![];
        self.near.visit(p, reach + 3., |i| {
            let u = &self.s.units[i];
            let body = r.units[u.k].body;
            if u.alive() && self.s.teams.hostile(seat, u.seat) && u.pos.dist2(p) <= math::square(reach + body) {
                out.push(Foe { i, id: u.id, p: u.pos, r: body })
            }
            true
        });
        out.sort_by(|a, b| a.p.dist2(p).total_cmp(&b.p.dist2(p)).then(a.id.cmp(&b.id)));
        out
    }
    pub(super) fn swing(&self, r: &Rules, by: Who) -> f32 {
        match self.near.index_of(&by.id) {
            Some(&i) if self.s.teams.guided(by.seat) => self.stats(r, &self.s.units[i]).damage,
            _ => r.units[by.k].damage,
        }
    }
    pub(super) fn harm(&mut self, r: &Rules, by: Who, i: usize, power: f32) {
        self.harm_as(r, by, i, power, r.units[by.k].attack)
    }
    pub(super) fn harm_as(&mut self, r: &Rules, by: Who, i: usize, power: f32, attack: DamageKind) {
        let t = self.s.step;
        let mut u = self.s.units[i];
        if !u.alive() {
            return;
        }
        let def = self.s.actor_spec(r, u.k);
        let led = self.s.teams.guided(u.seat);
        let extra = if led {
            self.stats(r, &u).armor - def.armor
        } else {
            (u.armor_extra(r, t) - self.s.band.broken(u.id, t)).max(-def.armor)
        };
        let factor = if led { self.s.guard_factor(r, &u) } else { 1. };
        u.hit = t;
        u.asleep = false;
        u.credit = Some(by.seat);
        u.wound(r, t, r.damage(power, attack, def, extra) * factor, false, &mut self.s.events);
        self.s.units[i] = u;
    }
    pub(super) fn stagger(&mut self, r: &Rules, i: usize, seconds: f32) {
        if !self.protected(&self.s.units[i]) && !self.firm(r, i) {
            let u = &mut self.s.units[i];
            u.stun = u.stun.max(self.s.step + ticks(seconds));
            u.windup = 0
        }
    }
    /// A sunken guard that stands its ground is not moved.
    pub(super) fn firm(&self, r: &Rules, i: usize) -> bool {
        let u = &self.s.units[i];
        self.protected(u)
            || r.tide.fighter(u.k).is_some_and(|f| f.skills.iter().any(|d| d.key == Move::Slam))
                && u.prev.dist2(u.pos) < 0.0001
    }
    pub(super) fn heave(&mut self, r: &Rules, i: usize, yaw: f32, by: f32) {
        if !self.firm(r, i) && self.s.units[i].alive() {
            let mut u = self.s.units[i];
            self.slide_foe(&mut u, yaw, by);
            self.s.units[i] = u;
        }
    }
}
