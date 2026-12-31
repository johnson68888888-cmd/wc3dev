//! The shape of a wall: a gate towards the foe with a length on either side, or a closed court round a nest with a gate
//! before and behind and a yard in front. Nothing here looks at the ground but the last test: no wall may part what
//! hung together.
use super::*;
use crate::space::{Field, footprint};

/// The sides of a court in the order they are paid: the front, both flanks, the rear. The yard comes last.
pub(super) const REAR: u8 = 3;
pub(super) const YARD: u8 = 4;
/// Cells round a wall in which a way past it has to be found.
const MARGIN: i32 = 6;

#[derive(Clone, Copy, PartialEq, Serialize, Deserialize)]
pub(super) struct Court {
    pub nest: u32,
    pub p: P,
    /// How many of its sides were paid for.
    pub paid: u8,
}
#[derive(Clone, Copy, PartialEq, Serialize, Deserialize)]
pub(super) struct Line {
    /// The middle of the gate.
    pub p: P,
    /// It looks along x, so the gate spans z.
    pub vertical: bool,
    /// The way to the foe along that axis, 1 or -1.
    pub out: i8,
    /// Lengths of wall on either side of the gate.
    pub wing: i32,
    /// There is room for a yard before the gate.
    pub yard: bool,
    pub court: Option<Court>,
}
#[derive(Clone, Copy, PartialEq, Debug)]
pub(super) struct Piece {
    pub k: Building,
    pub p: P,
    pub vertical: bool,
}
impl Piece {
    pub fn cells(&self, r: &Rules) -> impl Iterator<Item = usize> + use<> {
        footprint(self.p, r.buildings[self.k].dims(self.vertical))
    }
}
impl Line {
    /// A gate on the side of `from` where `goal` lies, `reach` metres away.
    pub fn facing(from: P, goal: P, reach: i32, wing: i32) -> Self {
        let (dx, dz) = (goal.0 - from.0, goal.1 - from.1);
        let vertical = dx.abs() > dz.abs();
        let out = if (if vertical { dx } else { dz }) < 0. { -1 } else { 1 };
        let mut line = Self { p: from, vertical, out, wing, yard: false, court: None };
        line.p = line.at(reach, 0);
        line
    }
    pub fn round(nest: u32, p: P, goal: P, reach: i32) -> Self {
        Self { court: Some(Court { nest, p, paid: 0 }), ..Self::facing(p, goal, reach, reach - 1) }
    }
    /// So many metres before the gate and beside it.
    pub fn spot(&self, ahead: f32, aside: f32) -> P {
        let ahead = ahead * self.out as f32;
        if self.vertical { self.p.offset(ahead, aside) } else { self.p.offset(aside, ahead) }
    }
    pub fn at(&self, ahead: i32, aside: i32) -> P {
        self.spot(ahead as f32, aside as f32)
    }
    /// How far a place lies before the gate and beside it.
    fn local(&self, p: P) -> (f32, f32) {
        let (x, z) = (p.0 - self.p.0, p.1 - self.p.1);
        if self.vertical { (x * self.out as f32, z) } else { (z * self.out as f32, x) }
    }
    pub fn sides(&self) -> u8 {
        match self.court {
            Some(_) => YARD + u8::from(self.yard),
            None => 1,
        }
    }
    pub fn paid(&self) -> u8 {
        self.court.map_or(1, |c| c.paid)
    }
    fn face(&self, ahead: i32, wing: i32) -> Vec<Piece> {
        let mut v = vec![Piece { k: B::MAW, p: self.at(ahead, 0), vertical: self.vertical }];
        v.extend((2..=wing + 1).flat_map(|j| [-j, j]).map(|j| self.stone(ahead, j)));
        v
    }
    fn stone(&self, ahead: i32, aside: i32) -> Piece {
        Piece { k: B::RAMPART, p: self.at(ahead, aside), vertical: false }
    }
    pub fn outline(&self, side: u8, w: &Walls) -> Vec<Piece> {
        let reach = self.wing + 1;
        match side {
            0 => self.face(0, self.wing),
            REAR => self.face(-2 * reach, self.wing),
            YARD => {
                let mut v = self.face(w.apron, w.bastion - 1);
                v.extend((1..w.apron).flat_map(|d| [-w.bastion, w.bastion].map(|k| self.stone(d, k))));
                v
            }
            _ => (1..2 * reach).map(|d| self.stone(-d, if side == 1 { -reach } else { reach })).collect(),
        }
    }
    /// What has to be built on a side: water, cliffs and trees do for the rest.
    pub fn pieces(&self, side: u8, w: &Walls, field: &Field) -> Vec<Piece> {
        let mut v = self.outline(side, w);
        v.retain(|o| o.k == B::MAW || !field.wild(o.p.cell()));
        v
    }
    /// The court, the way round it and the yard stay free of every other building.
    pub fn claims(&self, p: P, (width, depth): (i32, i32), w: &Walls) -> bool {
        let Some(c) = self.court else { return false };
        let (x, z) = (width as f32 * 0.5, depth as f32 * 0.5);
        let reach = self.wing as f32 + 2.5;
        if (p.0 - c.p.0).abs() < reach + x && (p.1 - c.p.1).abs() < reach + z {
            return true;
        }
        let (ahead, aside) = self.local(p);
        let (long, wide) = if self.vertical { (x, z) } else { (z, x) };
        self.yard && ahead > 0. && ahead < w.apron as f32 + 1.5 + long && aside.abs() < w.bastion as f32 + 1.5 + wide
    }
    /// Whether the colony still gets from everywhere to everywhere through its gates, and everybody else round the
    /// outside, once the whole of it stands.
    pub fn keeps_ways(&self, r: &Rules, field: &Field) -> bool {
        let all: Vec<_> = (0..self.sides()).flat_map(|k| self.pieces(k, &r.outworks.wall, field)).collect();
        let (walls, gates): (Vec<_>, Vec<_>) = all.iter().partition(|o| o.k == B::RAMPART);
        let cells = |v: Vec<&Piece>| v.into_iter().flat_map(|o| o.cells(r)).collect::<Vec<_>>();
        keeps_ways(field, &cells(walls), &cells(gates))
    }
}

#[derive(Clone, Copy, PartialEq)]
enum Ground {
    Shut,
    Free,
    Wall,
    Gate,
}
struct Patch {
    n: usize,
    ground: Vec<Ground>,
}
impl Patch {
    fn new(field: &Field, walls: &[usize], gates: &[usize]) -> Self {
        let side = crate::model::SIDE as i32;
        let spot = |i: usize| (i as i32 % side, i as i32 / side);
        let ends = |v: &mut dyn Iterator<Item = i32>| v.fold((i32::MAX, 0), |(a, b), x| (a.min(x), b.max(x)));
        let both = || walls.iter().chain(gates).map(|&i| spot(i));
        let (x, z) = (ends(&mut both().map(|p| p.0)), ends(&mut both().map(|p| p.1)));
        let n = (x.1 - x.0).max(z.1 - z.0) + 1 + 2 * MARGIN;
        let (left, top) = (x.0 - MARGIN, z.0 - MARGIN);
        let map = 0..side;
        let ground = (0..n * n)
            .map(|k| (left + k % n, top + k / n))
            .map(|(x, z)| map.contains(&x) && map.contains(&z) && field.cells[(x + z * side) as usize] == 0)
            .map(|free| if free { Ground::Free } else { Ground::Shut })
            .collect();
        let mut patch = Self { n: n as usize, ground };
        for (v, kind) in [(walls, Ground::Wall), (gates, Ground::Gate)] {
            for &i in v {
                let (x, z) = spot(i);
                patch.ground[(x - left + (z - top) * n) as usize] = kind
            }
        }
        patch
    }
    fn rim(&self, i: usize) -> bool {
        let (x, z) = (i % self.n, i / self.n);
        x == 0 || z == 0 || x + 1 == self.n || z + 1 == self.n
    }
    /// The number of the region that each cell belongs to, over ground that `open` admits. Zero is none.
    fn regions(&self, open: impl Fn(Ground) -> bool) -> Vec<u16> {
        let mut mark = vec![0; self.ground.len()];
        let mut work = vec![];
        let mut last = 0;
        for start in 0..mark.len() {
            if mark[start] != 0 || !open(self.ground[start]) {
                continue;
            }
            last += 1;
            mark[start] = last;
            work.push(start);
            while let Some(i) = work.pop() {
                let (x, z) = (i % self.n, i / self.n);
                let near = [
                    (x > 0).then(|| i - 1),
                    (x + 1 < self.n).then(|| i + 1),
                    (z > 0).then(|| i - self.n),
                    (z + 1 < self.n).then(|| i + self.n),
                ];
                for j in near.into_iter().flatten() {
                    if mark[j] == 0 && open(self.ground[j]) {
                        mark[j] = last;
                        work.push(j)
                    }
                }
            }
        }
        mark
    }
}
/// Every region of before is still one: for the colony all of it, for others as much of it as is not walled in.
pub(super) fn keeps_ways(field: &Field, walls: &[usize], gates: &[usize]) -> bool {
    let patch = Patch::new(field, walls, gates);
    let whole = patch.regions(|g| g != Ground::Shut);
    let ours = patch.regions(|g| matches!(g, Ground::Free | Ground::Gate));
    let theirs = patch.regions(|g| g == Ground::Free);
    let outside: std::collections::BTreeSet<u16> =
        (0..theirs.len()).filter(|&i| patch.rim(i)).map(|i| theirs[i]).collect();
    let one = |now: &[u16], counts: &dyn Fn(usize) -> bool| {
        let mut part = vec![0; whole.len() + 1];
        (0..whole.len()).filter(|&i| patch.ground[i] == Ground::Free && counts(i)).all(|i| {
            let first = &mut part[whole[i] as usize];
            if *first == 0 {
                *first = now[i]
            }
            *first == now[i]
        })
    };
    one(&ours, &|_| true) && one(&theirs, &|i| outside.contains(&theirs[i]))
}
