//! The last stretch of a birth belongs to the lair. Until the mouth
//! opens the unborn creature has no body, damage target or combat clock.
use super::*;
use crate::{deeds::doom::birth, dispatch::Notice};

impl Cradle {
    fn blocked(&self, r: &Rules, k: usize, b: &Site) -> bool {
        if b.id == self.site || b.hp <= 0. {
            return false;
        }
        let q = &r.unsealed.seal.sites[k];
        let [from, half, ..] = r.unsealed.breed.mouth;
        let base = self.front(r, k, -q.front * q.scale);
        let (x, z) = (b.p.0 - base.0, b.p.1 - base.1);
        let (s, c) = math::sin_cos(self.yaw);
        let d = &r.buildings[b.k];
        let rim = math::sqrt((d.width * d.depth) as f32) * 0.5;
        let along = x * s + z * c;
        along > from * q.scale && along - rim < q.front * q.scale + q.apron as f32 && (x * c - z * s).abs() - rim < half
    }
}
impl Sim {
    fn break_obstruction(&mut self, r: &Rules, k: usize, seat: SeatId) {
        let d = &r.unsealed.breed;
        let t = self.s.step;
        let c = &mut self.s.seal.lairs[k];
        if t - c.due < ticks(d.patience) || t.saturating_sub(c.struck) < ticks(d.batter) {
            return;
        }
        c.struck = t;
        let p = c.front(r, k, d.mouth[2]);
        for j in 0..self.s.sites.len() {
            if self.s.seal.lairs[k].blocked(r, k, &self.s.sites[j]) {
                self.as_seat(seat, |g| g.s.strike_site(r, j, DamageKind::SIEGE, d.blow));
            }
        }
        for i in 0..self.s.units.len() {
            let mut u = self.s.units[i];
            if u.alive()
                && self.s.teams.guided(u.seat)
                && self.s.teams.hostile(seat, u.seat)
                && p.dist2(u.pos) < math::square(d.mouth[3])
            {
                let aim = p.aim(u.pos);
                self.shove(&mut u, aim, d.push);
                self.s.units[i] = u;
            }
        }
    }
    pub(super) fn open_cradle(&mut self, r: &Rules, k: usize) {
        let seat = self.s.seal.seat.unwrap();
        let c = &self.s.seal.lairs[k];
        if self.s.sites.iter().any(|b| c.blocked(r, k, b)) {
            self.break_obstruction(r, k, seat);
            return;
        }
        if self.s.units.len() >= MAX_BODIES {
            return;
        }
        let yaw = c.yaw;
        // Its way out has to be free. It comes to stand where its lair lets it.
        let (p, out) = birth::ground(r, k, c.p, yaw);
        if self.field.opening_if(out, |p| self.s.inside(p)).is_none() || !self.s.inside(p) {
            return;
        }
        let t = self.s.step;
        self.s.spawn(r, seat, UnitKind::LORDS[k], p, false);
        let c = &mut self.s.seal.lairs[k];
        let u = self.s.units.last_mut().unwrap();
        u.max *= r.war.hard.life[self.s.war.tier];
        u.hp = u.max * c.share;
        u.yaw = yaw;
        u.hide = r.war.bond.hide * self.s.war.actors.iter().filter(|a| a.clip != war::DEATH).count() as f32;
        c.who = u.id;
        c.start = 0;
        c.due = 0;
        c.born = t;
        c.trail = Trail { since: t, stood: p, at: t, ..Default::default() };
        c.post = Some(Post { duty: Duty::Hold, point: c.front(r, k, r.unsealed.host.post) });
        let mut lord = war::Lord {
            seat,
            form: k,
            id: u.id,
            last: p,
            prev: p,
            yaw,
            old_yaw: yaw,
            hp: u.hp,
            max: u.max,
            start: t,
            hurt: t,
            ..Default::default()
        };
        self.deliver(r, &mut lord);
        self.s.war.actors.push(lord);
        self.s.emit(Event::Dispatch(Notice::Calamity { row: k, p, gold: 0, born: true }));
        self.form_escort(r, k, seat);
    }
    fn form_escort(&mut self, r: &Rules, k: usize, seat: SeatId) {
        let d = &r.unsealed;
        let [_, front, space, side, gap, width] = d.host.escort;
        let n = self.s.phase().number.max(1);
        let (s, c) = math::sin_cos(self.s.seal.lairs[k].yaw);
        for j in 0..r.war.hard.guards[self.s.war.tier] {
            if self.s.units.len() >= MAX_BODIES {
                break;
            }
            let a = self.s.seal.lairs[k].front(r, k, front + (j % 3) as f32 * space);
            let out = (side + (j / 2) as f32 * gap) % width * if j % 2 == 0 { -1. } else { 1. };
            let Some(p) = self.field.opening_if(a.offset(c * out, -s * out), |q| self.s.inside(q)) else { continue };
            let ranks = &d.breed.ranks;
            self.s.spawn_wave(r, seat, ranks[j % ranks.len()], p, n);
            self.s.seal.lairs[k].guards.push(self.s.units.last().unwrap().id);
        }
    }
}
