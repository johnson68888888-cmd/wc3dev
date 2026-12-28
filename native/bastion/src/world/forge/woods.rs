//! Noise woods, lone trees, the solid border and the groves near the camp. Closed clearings get a trail.
use super::{noise::Noise, noise::smooth, *};
use crate::data::profile::Density;
use crate::math::double;
use std::collections::VecDeque;
const SMALLEST: f64 = 0.62;
const RANGE: f64 = 0.48;
/// Open ground up to this many cells may stay closed.
pub const POCKET: usize = 30;
/// Threshold shift, factor on lone trees, groves, and how much wider each grove is.
fn density(d: Density) -> (f64, f64, usize, f64) {
    match d {
        Density::Sparse => (0.14, 0.45, 3, 0.75),
        Density::Normal => (0., 1., 4, 1.),
        Density::Dense => (-0.1, 2.2, 6, 1.35),
        Density::Lush => (-0.2, 3.8, 8, 1.7),
    }
}
impl Ground<'_> {
    fn plant(&mut self, r: &mut Draw, c: usize, pine: f64, range: f64) {
        let (x, z) = self.at(c);
        self.block[c] = TREE;
        let x = x + (r.roll() - 0.5) * 0.5;
        let z = z + (r.roll() - 0.5) * 0.5;
        let dead = r.roll() >= pine;
        let size = SMALLEST + r.roll() * range;
        self.trees.push(Trunk { x, z, cell: c, size, turn: r.roll() * TAU, dead })
    }
    pub(super) fn forests(&mut self, keep: &[bool]) {
        let mut r = Draw::new(self.spec.seed);
        let patch = (r.roll() * 512., r.roll() * 512.);
        let noise = Noise::new();
        let mut f = noise.sheet(self.n, patch, 0., 0.042, 4);
        // One octave of the layers is half the noise itself.
        let detail = noise.sheet(self.n, patch, 3., 0.15, 1);
        f.iter_mut().zip(detail).for_each(|(v, d)| *v += 0.12 * (2. * d));
        let (shift, lone, groves, wider) = density(self.spec.trees);
        let pick = self.spec.spawn == Spawn::Pick;
        for (c, &f) in f.iter().enumerate() {
            if self.block[c] != FREE || keep[c] {
                continue;
            }
            let (x, z) = self.at(c);
            let d = self.away(x, z);
            let mut least = 0.16 + shift - 0.1 * if pick { 0.35 } else { smooth(30., 60., d) };
            if d < if pick { 4. } else { 21. } {
                least = f64::INFINITY
            } else if !pick && d < 32. {
                least += (32. - d) * 0.02
            }
            let tree = f > least || d > if pick { 4. } else { 24. } && r.roll() < 0.012 * lone;
            if tree || x.abs().max(z.abs()) > self.half - 3.5 {
                self.plant(&mut r, c, 0.82, RANGE)
            }
        }
        for k in 0..groves {
            let a = k as f64 * TAU / groves as f64 + 0.6;
            let x = f64::from(self.camp.0) + double::cos(a) * 25.;
            let z = f64::from(self.camp.1) + double::sin(a) * 25.;
            self.grove(&mut r, keep, (x, z), wider)
        }
        self.crowns()
    }
    fn grove(&mut self, r: &mut Draw, keep: &[bool], (gx, gz): (f64, f64), wider: f64) {
        let span = if wider > 1. { 5 } else { 4 };
        for j in -span..=span {
            for i in -span..=span {
                if f64::from(i * i + j * j) > 14. * wider + r.roll() * 6. * wider {
                    continue;
                }
                if let Some(c) = self.cell(gx + f64::from(i), gz + f64::from(j))
                    && self.block[c] == FREE
                    && !keep[c]
                {
                    self.plant(r, c, 0.85, 0.45)
                }
            }
        }
    }
    /// Young trees line the clearings, older crowns cluster inside.
    fn crowns(&mut self) {
        let n = self.n;
        for t in self.trees.iter_mut().filter(|t| !t.dead) {
            let shade = double::sin(t.x * 0.26 + t.z * 0.17) + double::cos(t.z * 0.36 - t.x * 0.11);
            let edge = [t.cell.wrapping_sub(1), t.cell + 1, t.cell.wrapping_sub(n), t.cell + n]
                .iter()
                .any(|&o| self.block.get(o) == Some(&FREE));
            let size = (t.size + shade * 0.15).min(SMALLEST + RANGE) * if edge { 0.66 } else { 1. };
            t.size = size.max(SMALLEST * 0.66)
        }
    }
    /// Fells the fewest trees that join every larger clearing to the camp's ground.
    pub(super) fn open_pockets(&mut self) {
        let (id, size) = self.patches(|c| if self.block[c] == FREE { 0 } else { -1 });
        let home = id[self.home()];
        let mut from = vec![usize::MAX; id.len()];
        let mut queue: VecDeque<usize> = (0..id.len()).filter(|&c| id[c] == home).collect();
        queue.iter().for_each(|&c| from[c] = c);
        let mut met = vec![false; size.len()];
        let mut cut = Vec::new();
        while let Some(c) = queue.pop_front() {
            if let Ok(p) = usize::try_from(id[c])
                && id[c] != home
                && size[p] > POCKET
                && !std::mem::replace(&mut met[p], true)
            {
                let mut at = c;
                while from[at] != at {
                    if self.block[at] == TREE {
                        cut.push(at)
                    }
                    at = from[at]
                }
            }
            for o in self.beside(c) {
                if from[o] != usize::MAX || !matches!(self.block[o], FREE | TREE) {
                    continue;
                }
                from[o] = c;
                if self.block[o] == FREE { queue.push_front(o) } else { queue.push_back(o) }
            }
        }
        self.fell(&cut)
    }
}
