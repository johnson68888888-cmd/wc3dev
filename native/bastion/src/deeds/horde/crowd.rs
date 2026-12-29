//! Those of the crowd with a craft of their own: the bloater and the stone breaker burst, the ram splits wood, the
//! witch calls the dead of her side back up.
use super::*;
use crate::kinds::Building;

#[derive(Clone, Deserialize)]
pub struct Bloat {
    pub unit: UnitKind,
    /// The first wave with them, and their share of its walkers.
    from: u32,
    share: f32,
    pub r: f32,
    amount: f32,
    sound: usize,
}
#[derive(Clone, Deserialize)]
pub struct Breaker {
    pub unit: UnitKind,
    /// The first wave with them, their share of its fat ones, the most at once, and how many dead walk for each.
    from: u32,
    share: f32,
    max: usize,
    per: usize,
    pub r: f32,
    /// Damage to a building, and to a fighter.
    site: f32,
    amount: f32,
    sound: usize,
}
#[derive(Clone, Deserialize)]
pub struct Ram {
    pub unit: UnitKind,
    from: u32,
    share: f32,
    /// Times as much against the wooden ones.
    times: f32,
    wood: Vec<Building>,
}
#[derive(Clone, Deserialize)]
pub struct Witch {
    pub unit: UnitKind,
    /// The first wave with them, and how many lead a wave of the two highest difficulties.
    from: u32,
    max: u32,
    r: f32,
    every: f32,
    /// Raised by one call, and by all calls of a wave.
    count: u32,
    most: u32,
    sound: usize,
}
#[derive(Clone, Deserialize)]
pub struct Crowd {
    pub bloat: Bloat,
    pub breaker: Breaker,
    pub ram: Ram,
    pub witch: Witch,
}
#[derive(Clone, Copy, PartialEq, Eq, Debug, Deserialize, Serialize)]
pub enum Trace {
    Venom,
    FireVenom,
    Rubble,
    Splinters,
    Grave,
}
/// What one of them leaves where it struck or fell. Only the picture asks for it.
#[derive(Clone, Copy, Deserialize, Serialize)]
pub struct Scar {
    pub kind: Trace,
    pub p: P,
    pub yaw: f32,
    pub r: f32,
    pub at: u32,
}
#[derive(Clone, Default, Deserialize, Serialize)]
pub struct Rabble {
    pub scars: Vec<Scar>,
    /// Bodies that have burst already.
    spent: Vec<u32>,
    /// When each witch calls next.
    calls: BTreeMap<u32, u32>,
    /// The wave, and how many were raised in it.
    pub(super) risen: (u32, u32),
}
impl Rabble {
    pub(super) fn summons(&self, id: u32) -> bool {
        self.calls.contains_key(&id)
    }
    pub fn fresh(&self) -> bool {
        self.scars.is_empty() && self.spent.is_empty() && self.calls.is_empty() && self.risen.1 == 0
    }
}
/// Seconds the longest trace lasts, the witch stands still, and a dead man takes to climb out.
const STAYS: f32 = 2.1;
const CHANT: f32 = 1.;
const CLIMB: f32 = 1.;
/// The difficulty from which a witch leads the later waves.
const HARD: f32 = 1.5;
/// Steps between two calls in the laboratory.
const ROUND: u32 = 4 * HZ;

/// A share of all ids that never touches a stream of dice, so the rest of a wave comes as it always did.
fn picked(id: u32, salt: u32, share: f32) -> bool {
    ((id.wrapping_mul(salt) >> 8 & 0xffff) as f32) < share * 65536.
}
impl Sim {
    /// Witches at the head of wave `n`: one on hard, more above, none below.
    pub(crate) fn witches(&self, r: &Rules, n: u32) -> u32 {
        let c = &r.legion.crowd.witch;
        if n < c.from || self.s.difficulty < HARD {
            0
        } else if self.s.difficulty < crate::waves::NIGHTMARE {
            1
        } else {
            c.max
        }
    }
    /// Who comes in the place of an ordinary `k` of wave `n`: some walkers and fat ones have a craft of their own.
    pub(crate) fn crafted(&self, r: &Rules, seat: SeatId, k: UnitKind, n: u32) -> UnitKind {
        let c = &r.legion.crowd;
        let id = self.s.next_id + 1;
        if k == UnitKind::FATTY {
            let b = &c.breaker;
            if n < b.from || self.s.difficulty < 1. || !picked(id, 0x9e37_79b1, b.share) {
                return k;
            }
            let dead = || self.s.units.iter().filter(|u| u.seat == seat && u.alive());
            let have = dead().filter(|u| u.k == b.unit).count();
            if have < b.max && (have + 1) * b.per <= dead().count() { b.unit } else { k }
        } else if !UnitKind::WALKERS.contains(&k) {
            k
        } else if n >= c.bloat.from && picked(id, 0x85eb_ca6b, c.bloat.share) {
            c.bloat.unit
        } else if n >= c.ram.from && picked(id, 0xc2b2_ae35, c.ram.share) {
            c.ram.unit
        } else {
            k
        }
    }
    pub(super) fn step_rabble(&mut self, r: &Rules) {
        let c = &r.legion.crowd;
        let now = self.s.step;
        for i in 0..self.s.units.len() {
            let u = self.s.units[i];
            if u.k == c.breaker.unit {
                // It goes to pieces with the first wall it reaches.
                if u.alive() && u.target_site && u.windup > 0 {
                    self.s.units[i].hp = 0.
                }
                if self.newly_dead(i) {
                    self.shatter(r, &u)
                }
            } else if u.k == c.bloat.unit && self.newly_dead(i) {
                self.burst(r, &u)
            } else if u.k == c.witch.unit && u.alive() {
                self.call(r, i)
            } else if u.k == c.ram.unit
                && self.s.teams.guided(u.seat)
                && u.swing > 0
                && now - u.swing == ticks(r.units[u.k].rate * r.zombie.hit_at)
            {
                self.scar(Trace::Splinters, u.pos.along(u.yaw, 0.9), u.yaw, 1.5)
            }
        }
        if self.s.band.rabble.fresh() {
            return;
        }
        let mut b = std::mem::take(&mut self.s.band.rabble);
        b.scars.retain(|s| now - s.at < ticks(STAYS));
        b.spent.retain(|id| self.s.units.iter().any(|u| u.id == *id));
        b.calls.retain(|id, _| self.near.index_of(id).is_some());
        self.s.band.rabble = b
    }
    fn newly_dead(&mut self, i: usize) -> bool {
        let u = &self.s.units[i];
        let b = &mut self.s.band.rabble;
        if u.alive() || b.spent.contains(&u.id) {
            return false;
        }
        b.spent.push(u.id);
        true
    }
    fn scar(&mut self, kind: Trace, p: P, yaw: f32, r: f32) {
        self.s.band.rabble.scars.push(Scar { kind, p, yaw, r, at: self.s.step })
    }
    fn burst(&mut self, r: &Rules, u: &Body) {
        let c = &r.legion.crowd.bloat;
        let by = self.s.who(u);
        for q in self.foes_near(r, u.seat, u.pos, c.r) {
            if q.p.dist2(u.pos) <= c.r * c.r {
                self.harm_as(r, by, q.i, c.amount, DamageKind::MAGIC)
            }
        }
        let kind = if u.burn > 0 {
            self.as_seat(u.seat, |g| g.scorch(r, u.pos, c.r, false));
            Trace::FireVenom
        } else {
            Trace::Venom
        };
        self.scar(kind, u.pos, u.yaw, c.r);
        self.s.emit(Event::Horde { p: u.pos, index: c.sound })
    }
    fn shatter(&mut self, r: &Rules, u: &Body) {
        let c = &r.legion.crowd.breaker;
        let by = self.s.who(u);
        for j in 0..self.s.sites.len() {
            let b = &self.s.sites[j];
            if b.hp > 0. && self.s.teams.hostile(u.seat, b.seat) && b.edge(r, u.pos).dist2(u.pos) <= c.r * c.r {
                self.as_seat(u.seat, |g| g.s.strike_site(r, j, DamageKind::SIEGE, c.site))
            }
        }
        for q in self.foes_near(r, u.seat, u.pos, c.r) {
            if q.p.dist2(u.pos) <= c.r * c.r {
                self.harm_as(r, by, q.i, c.amount, DamageKind::SIEGE)
            }
        }
        self.scar(Trace::Rubble, u.pos, u.yaw, c.r);
        self.s.emit(Event::Horde { p: u.pos, index: c.sound })
    }
    /// The log goes in. Returns how much harder it strikes the wooden building `site`.
    pub(crate) fn rammed(&mut self, r: &Rules, u: &Body, site: Option<usize>, p: P) -> f32 {
        let c = &r.legion.crowd.ram;
        if u.k != c.unit {
            return 1.;
        }
        self.scar(Trace::Splinters, p, u.yaw, 1.5);
        if site.is_some_and(|j| c.wood.contains(&self.s.sites[j].k)) { c.times } else { 1. }
    }
    /// She strikes nobody herself, and stands while she calls.
    fn call(&mut self, r: &Rules, i: usize) {
        let c = &r.legion.crowd.witch;
        let now = self.s.step;
        let u = &mut self.s.units[i];
        let (id, p, seat) = (u.id, u.pos, u.seat);
        if u.windup > 0 {
            (u.windup, u.swing) = (0, 0)
        }
        u.cool = now + 3;
        if u.asleep || u.stun > now || u.rise > now {
            return;
        }
        let next = *self.s.band.rabble.calls.entry(id).or_insert(now + ticks(c.every));
        let shown = self.lab.as_ref().is_some_and(|l| l.slot().is_some());
        if shown && (next > now + ROUND || next == now + HZ) {
            self.lay_out(r, id, seat);
            self.s.band.rabble.calls.insert(id, now + HZ - 1);
            return;
        }
        if next > now {
            return;
        }
        self.s.band.rabble.calls.insert(id, now + if shown { ROUND } else { ticks(c.every) });
        if self.wake_dead(r, p, seat) > 0 {
            let u = &mut self.s.units[i];
            u.swing = now;
            u.condition.casting = now + ticks(CHANT);
            self.s.emit(Event::Horde { p, index: c.sound })
        }
    }
    pub(super) fn wake_dead(&mut self, r: &Rules, p: P, seat: SeatId) -> u32 {
        let c = &r.legion.crowd.witch;
        let wave = self.s.phase().number;
        if self.s.band.rabble.risen.0 != wave {
            self.s.band.rabble.risen = (wave, 0)
        }
        let rests = |q: &Body| {
            !q.alive()
                && !q.ash
                && q.burn == 0
                && q.age <= ticks(r.zombie.corpse_t)
                && r.units[q.k].scales_with_waves
                && q.k != UnitKind::KING
                && !crate::war::lord(q.k)
                && self.s.teams.friendly(seat, q.seat)
                && q.pos.dist2(p) <= c.r * c.r
                && !self.s.land.flame.contains_key(&q.pos.cell())
        };
        let left = c.count.min(c.most.saturating_sub(self.s.band.rabble.risen.1)) as usize;
        let room = crate::model::MAX_BODIES.saturating_sub(self.s.units.len());
        let bodies = self.s.units.iter().enumerate().rev().filter(|(_, q)| rests(q)).map(|(j, _)| j);
        let dead: Vec<usize> = bodies.take(left.min(room)).collect();
        for &j in &dead {
            self.s.units[j].ash = true;
            let q = self.s.units[j].pos;
            self.s.spawn(r, seat, UnitKind::WALKER, q, false);
            let new = self.s.units.last_mut().unwrap();
            new.hp *= 0.5;
            new.rise = self.s.step + ticks(CLIMB);
            self.scar(Trace::Grave, q, 0., 1.)
        }
        self.s.band.rabble.risen.1 += dead.len() as u32;
        dead.len() as u32
    }
    /// Three fresh bodies before her, for the laboratory.
    fn lay_out(&mut self, r: &Rules, witch: u32, seat: SeatId) {
        let p = self.s.units.iter().find(|u| u.id == witch).unwrap().pos;
        self.s.units.retain(|u| u.id == witch || u.seat != seat);
        for (x, z) in [(-2., 2.4), (0.3, 3.4), (2.3, 2.)] {
            self.s.spawn(r, seat, UnitKind::WALKER, p.offset(x, z), false);
            let u = self.s.units.last_mut().unwrap();
            (u.hp, u.age) = (0., HZ)
        }
        self.near.rebuild(&self.s.units);
        self.s.band.rabble.risen.1 = 0
    }
}
