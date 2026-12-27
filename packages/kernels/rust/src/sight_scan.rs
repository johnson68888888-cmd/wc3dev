//! Preserve grid order for priority and focus fire. A moving target only invalidates its tile.
//! Wide searches without a cover slot still take the full sweep.
use super::{Overlap, SLOTS, Shot, Target, cover};

const RUN: usize = 3;

impl Shot<'_> {
    #[inline(always)]
    fn collect<const TRACKED: bool>(
        &mut self,
        grid: &Overlap,
        cur: &mut Target,
        span: std::ops::Range<usize>,
        n: &mut usize,
        limit: usize,
    ) -> bool {
        for q in span {
            let dx = grid.sx[q] - self.x;
            let dz = grid.sz[q] - self.z;
            let i = grid.list[q] as usize;
            // The broad circle includes the largest possible body. Test the actual
            // surface before tracing a ray or spending a slot in the short hit list.
            let d2 = dx * dx + dz * dz;
            if d2 > self.range2
                || (TRACKED && (cur.radius[i] < 0. || d2 > (self.surface + cur.radius[i]).powi(2)))
                || !self.visible(cur.x[i] as f64, cur.z[i] as f64)
            {
                continue;
            }
            if *n == limit {
                return false;
            }
            cur.hits[*n] = q as u32;
            *n += 1;
        }
        true
    }

    fn scan_live(
        &mut self,
        grid: &Overlap,
        cur: &mut Target,
        s: usize,
        radius: f64,
        rows: std::ops::RangeInclusive<usize>,
        limit: usize,
    ) -> i32 {
        let mut n = 0;
        for row in rows {
            let base = grid.cols * row;
            let (left, right) = self.chord(grid, row, radius);
            let (live, drift) = cur.tiles.window(base + left, right + 1 - left);
            let mut todo = live & (!cur.cover[s].shadows(row, left) | drift);
            while todo != 0 {
                let bit = todo.trailing_zeros();
                todo &= todo - 1;
                let col = left + bit as usize;
                if drift & (1 << bit) == 0 && cur.cover[s].skip(self, grid, row, col) > 0 {
                    continue;
                }
                let from = grid.start[base + col] as usize;
                let last = grid.start[base + col + 1] as usize;
                if !self.collect::<true>(grid, cur, from..last, &mut n, limit) {
                    return -1;
                }
            }
        }
        n as i32
    }

    pub(super) fn scan<const TRACKED: bool>(
        &mut self,
        grid: &Overlap,
        cur: &mut Target,
        slot: i32,
        r: f64,
        limit: usize,
    ) -> i32 {
        let (x0, x1) = grid.span(self.x, r, grid.min[0], grid.cols);
        let (z0, z1) = grid.span(self.z, r, grid.min[1], grid.rows);
        let s = (slot as usize) % SLOTS;
        let cached =
            slot >= 0 && (TRACKED || self.shift <= cover::DRIFT) && cur.cover[s].prepare(self, (x0, x1), (z0, z1));
        if TRACKED && cached {
            return self.scan_live(grid, cur, s, r, z0..=z1, limit);
        }
        let mut n = 0;
        for row in z0..=z1 {
            let base = row * grid.cols;
            let mut from = grid.start[base + x0] as usize;
            let last = grid.start[base + x1 + 1] as usize;
            while from < last {
                let l = grid.keys[grid.list[from] as usize] - base;
                let first = from;
                if cached {
                    let cells = cur.cover[s].skip(self, grid, row, l);
                    from = grid.start[base + l + cells.max(1)] as usize;
                    if cells > 0 {
                        continue;
                    }
                } else {
                    from = last.min(grid.start[base + (l + RUN).min(grid.cols)] as usize);
                    let b = grid.keys[grid.list[from - 1] as usize] - base;
                    if from > first + 2 && self.hidden(grid, row, l..=b, None) {
                        continue;
                    }
                }
                if !self.collect::<TRACKED>(grid, cur, first..from, &mut n, limit) {
                    return -1;
                }
            }
        }
        n as i32
    }
}
