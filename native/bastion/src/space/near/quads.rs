//! The bodies of a phase four abreast, sorted by cell. They rule out most of a crowd without opening its rows.
//! Whoever moves or falls while they are in use has to be reported.
use super::*;
use crate::math;
use glam::Vec4;

pub(super) struct Quad {
    pub x: [f32; 4],
    pub z: [f32; 4],
    pub radius: [f32; 4],
    /// Their rows in the list of units.
    pub rows: [u16; 4],
    pub seats: [SeatId; 4],
    /// The lanes of those who draw the horde on themselves.
    pub lures: u8,
}
const _: () = assert!(MAX_BODIES <= u16::MAX as usize + 1);
impl Quad {
    /// Nobody stands infinitely far away: an empty lane and a dead body fail every test of distance.
    pub const EMPTY: Self = Self {
        x: [f32::INFINITY; 4],
        z: [0.; 4],
        radius: [0.; 4],
        rows: [0; 4],
        seats: [SeatId(u8::MAX); 4],
        lures: 0,
    };
    /// The square of the way from each of the four to `p`.
    #[inline]
    pub fn dist2(&self, p: (Vec4, Vec4)) -> Vec4 {
        let x = p.0 - Vec4::from_array(self.x);
        let z = p.1 - Vec4::from_array(self.z);
        x * x + z * z
    }
    #[inline]
    pub fn radius(&self) -> Vec4 {
        Vec4::from_array(self.radius)
    }
}
/// The same place in all four lanes.
#[inline]
pub(super) fn wide(p: P) -> (Vec4, Vec4) {
    (Vec4::splat(p.0), Vec4::splat(p.1))
}
/// The lanes whose bits are set, from the first.
#[inline]
pub(super) fn lanes(mut bits: u64) -> impl Iterator<Item = usize> {
    std::iter::from_fn(move || {
        let lane = (bits != 0).then_some(bits.trailing_zeros() as usize);
        bits &= bits.wrapping_sub(1);
        lane
    })
}

/// What holds for all bodies of a cell, wherever they went since they were sorted into it.
pub(super) struct Group {
    /// Its first quad.
    pub first: u32,
    min: P,
    max: P,
    pub widest: f32,
    /// Bits of all whom somebody here is about to strike.
    pub threats: u64,
    /// Somebody here draws the horde on himself.
    pub lures: bool,
}
pub(super) fn tag(id: u32) -> u64 {
    1 << (id & 63)
}
impl Group {
    pub fn at(first: u32) -> Self {
        let (min, max) = (P(f32::INFINITY, f32::INFINITY), P(-f32::INFINITY, -f32::INFINITY));
        Self { first, min, max, widest: 0., threats: 0, lures: false }
    }
    #[inline]
    fn stretch(&mut self, p: P) {
        self.min = P(self.min.0.min(p.0), self.min.1.min(p.1));
        self.max = P(self.max.0.max(p.0), self.max.1.max(p.1));
    }
    /// Squared metres from `p` to the nearest place a middle can be. Never more than the distance to one of them.
    #[inline]
    pub fn dist2(&self, p: P) -> f32 {
        let x = (self.min.0 - p.0).max(p.0 - self.max.0).max(0.);
        let z = (self.min.1 - p.1).max(p.1 - self.max.1).max(0.);
        math::square(x) + math::square(z)
    }
    fn threatens(&mut self, u: &Body, t: u32) {
        if u.victim != 0 && (u.windup > 0 || u.cool > t) {
            self.threats |= tag(u.victim)
        }
    }
}

impl Nearby {
    /// Copies the places of the living. They hold until `dismiss`, or until the bodies are sorted again.
    pub fn survey(&mut self, r: &Rules, units: &[Body], t: u32) {
        self.surveyed = true;
        self.resting = false;
        self.quads.clear();
        self.groups.clear();
        self.lanes.clear();
        self.lanes.resize(self.homes.len(), NOWHERE);
        for &home in &self.used {
            let mut group = Group::at(self.quads.len() as u32);
            let c = self.cells[home as usize];
            for four in self.order[c.first as usize..c.end as usize].chunks(4) {
                let mut q = Quad::EMPTY;
                for (lane, &i) in four.iter().enumerate() {
                    self.lanes[i as usize] = (self.quads.len() * 4 + lane) as u32;
                    let u = &units[i as usize];
                    if !u.alive() {
                        continue;
                    }
                    self.resting |= u.asleep;
                    let d = &r.units[u.k];
                    group.stretch(u.pos);
                    group.widest = group.widest.max(d.body);
                    if d.lures(u.k) {
                        group.lures = true;
                        q.lures |= 1 << lane
                    }
                    group.threatens(u, t);
                    q.x[lane] = u.pos.0;
                    q.z[lane] = u.pos.1;
                    q.radius[lane] = d.body;
                    q.rows[lane] = i as u16;
                    q.seats[lane] = u.seat;
                }
                self.quads.push(q)
            }
            self.groups.push(group)
        }
    }
    pub fn dismiss(&mut self) {
        self.surveyed = false
    }
    /// Somebody has chosen another victim.
    pub fn update_mark(&mut self, i: usize, u: &Body, t: u32) {
        if self.surveyed
            && let Some(&home) = self.homes.get(i).filter(|home| **home != NOWHERE)
        {
            self.groups[home as usize].threatens(u, t)
        }
    }
    #[inline]
    pub fn moved(&mut self, i: usize, p: P) {
        if !self.surveyed || self.homes.get(i).is_none_or(|home| *home == NOWHERE) {
            return;
        }
        self.groups[self.homes[i] as usize].stretch(p);
        let at = self.lanes[i] as usize;
        let (q, lane) = (&mut self.quads[at / 4], at % 4);
        q.x[lane] = p.0;
        q.z[lane] = p.1
    }
    /// Takes out whoever has died since the last call. `news` is the outbox of the step.
    #[inline]
    pub fn bury(&mut self, news: &[crate::events::Message]) {
        for message in &news[self.heard..] {
            if let Event::Hit { target, body: Some(body), .. } = message.event
                && body.fatal
                && let Some(&i) = self.live.get(target)
            {
                let at = self.lanes[i] as usize;
                self.quads[at / 4].x[at % 4] = f32::INFINITY
            }
        }
        self.heard = news.len()
    }
    #[inline]
    pub(super) fn quads(&self, c: &Cell, group: &Group) -> &[Quad] {
        &self.quads[group.first as usize..][..(c.end - c.first).div_ceil(4) as usize]
    }
    /// Every test that marches also proves that nobody moved or fell unnoticed.
    #[cfg(test)]
    pub fn inspect(&mut self, s: &State) {
        self.bury(&s.events.rows);
        for (u, &at) in s.units.iter().zip(&self.lanes).filter(|(_, at)| **at != NOWHERE) {
            let (q, lane) = (&self.quads[at as usize / 4], at as usize % 4);
            let place = if u.alive() { u.pos } else { P(f32::INFINITY, q.z[lane]) };
            assert_eq!(P(q.x[lane], q.z[lane]), place, "{:?} {}", u.k, u.id)
        }
    }
}
