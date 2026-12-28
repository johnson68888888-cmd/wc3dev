//! Ramps on straight cliffs that face open valleys. Every plateau gets one, large ones a second or fourth.
use super::*;
use crate::math::double;
/// Cells up and down from the cliff, and the half width of the broad ramp.
const LEN: i32 = 2;
const BROADEST: i32 = 2;
#[derive(Clone, Copy)]
struct Ramp {
    c: usize,
    d: usize,
    half: i32,
    top: usize,
    bottom: usize,
    plateau: usize,
    level: u8,
    score: f64,
}
struct Cuts {
    keep: Vec<bool>,
    done: Vec<Ramp>,
    count: Vec<usize>,
    faces: Vec<u8>,
    size: Vec<usize>,
    gap: f64,
}
impl Ground<'_> {
    /// The cell `k` steps down the ramp and `p` across it.
    fn slope(&self, c: usize, d: usize, k: i32, p: i32) -> Option<usize> {
        let (dx, dz) = DIRS[d];
        self.step(c, k * dx - p * dz, k * dz + p * dx)
    }
    fn suits(&self, o: Option<usize>, k: i32, level: u8) -> bool {
        o.is_some_and(|o| {
            self.block[o] == if k == 0 { CLIFF } else { FREE } && self.level[o] == if k > 0 { level - 1 } else { level }
        })
    }
    fn fits(&self, c: usize, d: usize, half: i32) -> bool {
        let level = self.level[c];
        (-LEN - 1..=LEN + 1).all(|k| (-half..=half).all(|p| self.suits(self.slope(c, d, k, p), k, level)))
    }
    fn run(&self, c: usize, d: usize, sign: i32) -> i32 {
        let level = self.level[c];
        (1..=12).take_while(|s| [0, -1, 1].iter().all(|&k| self.suits(self.slope(c, d, k, s * sign), k, level))).count()
            as i32
    }
    fn candidate(&self, c: usize, d: usize, id: &[i32], mid: &[(f64, f64)], r: &mut Draw) -> Option<Ramp> {
        let half = [BROADEST, 1].into_iter().find(|&h| self.fits(c, d, h))?;
        let level = self.level[c];
        let top = self.slope(c, d, -LEN - 1, 0)?;
        let bottom = self.slope(c, d, LEN + 1, 0)?;
        let plateau = usize::try_from(id[top]).ok()?;
        let (left, right) = (self.run(c, d, -1), self.run(c, d, 1));
        let centred = f64::from(left.min(right)) * 6. + f64::from((left + right).min(20)) * 1.4;
        let (dx, dz) = (f64::from(DIRS[d].0), f64::from(DIRS[d].1));
        let goal = if self.spec.spawn == Spawn::Pick { (0, 0) } else { self.camp };
        let (vx, vz) = (f64::from(goal.0) - mid[plateau].0, f64::from(goal.1) - mid[plateau].1);
        let far = double::sqrt(vx * vx + vz * vz);
        let inward = if far > 12. { (dx * vx + dz * vz) / far * 32. } else { 16. };
        let (bx, bz) = self.at(bottom);
        let rim = self.half - bx.abs().max(bz.abs()) < 16. && dx * bx + dz * bz > 0.;
        let rim = rim && !(self.spec.relief == Relief::Citadel && far <= 14.);
        let mut score = centred + inward - if rim { 22. } else { 0. };
        for p in [-2, 2] {
            for (k, h) in [(-LEN - 2, level), (LEN + 2, level - 1)] {
                if self.slope(c, d, k, p).is_some_and(|o| self.block[o] == FREE && self.level[o] == h) {
                    score += 4.
                }
            }
        }
        score += if half == BROADEST { 34. } else { 0. } + r.roll() * 0.5;
        Some(Ramp { c, d, half, top, bottom, plateau, level, score })
    }
    fn cut(&mut self, x: Ramp, cuts: &mut Cuts) {
        for k in -LEN - 3..=LEN + 3 {
            for p in -x.half - 2..=x.half + 2 {
                let Some(o) = self.slope(x.c, x.d, k, p) else { continue };
                let level = if k > 0 { x.level - 1 } else { x.level };
                let near = k.abs() <= LEN + 1 && p.abs() <= x.half + 1;
                if near || self.block[o] == FREE && self.level[o] == level {
                    cuts.keep[o] = true
                }
                if k.abs() <= LEN && p.abs() <= x.half {
                    self.block[o] = FREE;
                    self.height[o] = ((f64::from(x.level) - f64::from(k + LEN) / f64::from(2 * LEN)) * STEP) as f32
                }
            }
        }
        cuts.done.push(x);
        cuts.count[x.plateau] += 1;
        cuts.faces[x.plateau] |= 1 << x.d
    }
    fn room(&self, cuts: &Cuts, x: &Ramp, gap: f64) -> bool {
        let (px, pz) = self.at(x.c);
        self.fits(x.c, x.d, x.half)
            && cuts.done.iter().all(|o| {
                let (ox, oz) = self.at(o.c);
                double::sqrt(double::square(ox - px) + double::square(oz - pz)) >= gap
            })
    }
    fn wanted(&self, level: u8, area: f64) -> usize {
        let nn = (self.n * self.n) as f64;
        if level == 1 && self.spec.relief == Relief::Citadel && area >= nn * 0.045 {
            4
        } else if level >= 2 {
            if area >= nn * 0.02 { 2 } else { 1 }
        } else if area < nn * 0.018 {
            1
        } else {
            2
        }
    }
    /// First one ramp for every plateau, so all of them connect.
    fn connect(&mut self, all: &[Ramp], cuts: &mut Cuts) {
        let (walk, size) = self.patches(|c| if self.block[c] == FREE { 0 } else { -1 });
        let mut root: Vec<usize> = (0..size.len()).collect();
        let find = |root: &[usize], c: usize| {
            let mut p = walk[c] as usize;
            while root[p] != p {
                p = root[p]
            }
            p
        };
        for x in all {
            let (a, b) = (find(&root, x.top), find(&root, x.bottom));
            if a != b && self.room(cuts, x, cuts.gap * 0.7) {
                root[a] = b;
                self.cut(*x, cuts)
            }
        }
    }
    /// Then more ways up: other faces first, the same face when a long ridge has no other.
    fn enrich(&mut self, all: &[Ramp], cuts: &mut Cuts, other_face: bool) {
        for x in all {
            let area = cuts.size[x.plateau] as f64;
            if cuts.count[x.plateau] >= self.wanted(x.level, area)
                || other_face && cuts.faces[x.plateau] & 1 << x.d != 0
            {
                continue;
            }
            let (pad, most, share) = if other_face { (0., 34., 0.52) } else { (4., 38., 0.6) };
            let gap = (double::sqrt(area) * share).min(most).max(cuts.gap + pad);
            if self.room(cuts, x, gap) {
                self.cut(*x, cuts)
            }
        }
    }
    /// Cuts the ramps. Returns the cells to keep clear of trees.
    pub(super) fn ramps(&mut self) -> Vec<bool> {
        let keep = vec![false; self.block.len()];
        if self.spec.relief == Relief::Flat {
            return keep;
        }
        let (id, size) = self.patches(|c| if self.block[c] == FREE { self.level[c].into() } else { -1 });
        let mut mid = vec![(0., 0.); size.len()];
        for (c, &p) in id.iter().enumerate() {
            if p >= 0 {
                let ((x, z), m) = (self.at(c), &mut mid[p as usize]);
                m.0 += x;
                m.1 += z
            }
        }
        for (m, &count) in mid.iter_mut().zip(&size) {
            *m = (m.0 / count as f64, m.1 / count as f64)
        }
        let mut r = Draw::new(self.spec.seed.wrapping_add(0x7a3e));
        let mut all = Vec::new();
        for c in 0..self.block.len() {
            if self.block[c] == CLIFF {
                for d in 0..4 {
                    all.extend(self.candidate(c, d, &id, &mid, &mut r))
                }
            }
        }
        all.sort_by(|a, b| b.score.total_cmp(&a.score));
        let plateaus = size.len();
        let gap = if self.n <= 144 { 14. } else { 20. };
        let mut cuts = Cuts { keep, done: vec![], count: vec![0; plateaus], faces: vec![0; plateaus], size, gap };
        self.connect(&all, &mut cuts);
        self.enrich(&all, &mut cuts, true);
        self.enrich(&all, &mut cuts, false);
        cuts.keep
    }
}
