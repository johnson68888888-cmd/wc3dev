//! Who stands where before a step of a fight, sorted into squares. In an army everybody asks for the nearest foe, and
//! walking the whole list for each of them costs more than the fight itself.
use super::*;

/// Metres of one side of a square.
const SQUARE: f32 = 4.;
/// Far more than rounding can move somebody across the line between two squares.
const SLACK: f32 = 0.01;

pub(super) struct Man {
    pub p: P,
    pub id: u32,
    pub body: f32,
    seat: u16,
    row: u32,
}
#[derive(Default)]
pub(super) struct Ground {
    low: P,
    wide: usize,
    deep: usize,
    /// Where the men of each square begin, and whose they are.
    starts: Vec<u32>,
    seats: Vec<u16>,
    men: Vec<Man>,
    /// Square and row of everybody who stands, as the list has them and by squares.
    homes: Vec<(u32, u32)>,
    order: Vec<u32>,
    present: u16,
    widest: f32,
}
impl Ground {
    pub fn rebuild(&mut self, r: &Rules, units: &[Body]) {
        let standing = || units.iter().enumerate().filter(|(_, u)| u.alive());
        let mut high = P(f32::NEG_INFINITY, f32::NEG_INFINITY);
        (self.low, self.present, self.widest) = (P(f32::INFINITY, f32::INFINITY), 0, r.widest);
        for (_, u) in standing() {
            self.low = P(self.low.0.min(u.pos.0), self.low.1.min(u.pos.1));
            high = P(high.0.max(u.pos.0), high.1.max(u.pos.1));
            self.present |= u.seat.bit()
        }
        let squares = |from: f32, to: f32| ((to - from) / SQUARE).max(0.) as usize + 1;
        (self.wide, self.deep) = (squares(self.low.0, high.0), squares(self.low.1, high.1));
        self.starts.clear();
        self.starts.resize(self.wide * self.deep + 1, 0);
        self.seats.clear();
        self.seats.resize(self.wide * self.deep, 0);
        self.homes.clear();
        for (i, u) in standing() {
            let home = self.column(u.pos.0) + self.wide * self.line(u.pos.1);
            self.homes.push((home as u32, i as u32));
            self.starts[home] += 1;
            self.seats[home] |= u.seat.bit()
        }
        for i in 1..self.starts.len() {
            self.starts[i] += self.starts[i - 1]
        }
        self.order.clear();
        self.order.resize(self.homes.len(), 0);
        for &(home, row) in self.homes.iter().rev() {
            let at = &mut self.starts[home as usize];
            *at -= 1;
            self.order[*at as usize] = row
        }
        self.men.clear();
        self.men.extend(self.order.iter().map(|&row| {
            let u = &units[row as usize];
            Man { p: u.pos, id: u.id, body: r.units[u.k].body, seat: u.seat.bit(), row }
        }))
    }
    fn column(&self, x: f32) -> usize {
        (((x - self.low.0) / SQUARE) as usize).min(self.wide - 1)
    }
    fn line(&self, z: f32) -> usize {
        (((z - self.low.1) / SQUARE) as usize).min(self.deep - 1)
    }
    fn square(&self, home: usize) -> &[Man] {
        &self.men[self.starts[home] as usize..self.starts[home + 1] as usize]
    }
    /// The man of `seats` nearest to `p` and the square of his distance. Of two just as far off the first in the list
    /// counts. `p` is the place of somebody who stands.
    pub fn nearest(&self, p: P, seats: u16) -> Option<(f32, &Man)> {
        if self.present & seats == 0 {
            return None;
        }
        let (x0, z0) = (self.column(p.0) as isize, self.line(p.1) as isize);
        let (columns, lines) = (0..self.wide as isize, 0..self.deep as isize);
        let mut best: Option<(f32, &Man)> = None;
        // Round after round of squares, until nobody farther out can be nearer.
        for ring in 0..self.wide.max(self.deep) as isize {
            for z in (z0 - ring..=z0 + ring).filter(|z| lines.contains(z)) {
                let step = if (z - z0).abs() == ring { 1 } else { ring * 2 };
                for x in (x0 - ring..=x0 + ring).step_by(step as usize).filter(|x| columns.contains(x)) {
                    let home = (x + z * columns.end) as usize;
                    if self.seats[home] & seats == 0 {
                        continue;
                    }
                    for m in self.square(home).iter().filter(|m| m.seat & seats != 0) {
                        let d2 = m.p.dist2(p);
                        if best.is_none_or(|(far, other)| d2 < far || d2 == far && m.row < other.row) {
                            best = Some((d2, m))
                        }
                    }
                }
            }
            if best.is_some_and(|(d2, _)| d2 < math::square((ring as f32 * SQUARE - SLACK).max(0.))) {
                break;
            }
        }
        best
    }
    /// Whether anybody but `id` stands within `room` of `p`, counted from the edge of his body.
    pub fn taken(&self, p: P, id: u32, room: f32) -> bool {
        let far = self.widest + room + SLACK;
        (self.line(p.1 - far)..=self.line(p.1 + far)).any(|z| {
            (self.column(p.0 - far)..=self.column(p.0 + far)).any(|x| {
                let near = |m: &Man| m.id != id && m.p.dist2(p) < math::square(m.body + room);
                self.square(x + z * self.wide).iter().any(near)
            })
        })
    }
}
