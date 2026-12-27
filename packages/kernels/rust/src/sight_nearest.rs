//! One pass for ordinary shots: keep only the nearest possible surface. The game rechecks the
//! winner for faction, height, and special priorities. With no winner it can skip the whole crowd.
use super::{Overlap, PAD, SLOTS, Shot, Sight, Target};

#[path = "sight_approach.rs"]
mod approach;

struct Best {
    distance: f64,
    far: f64,
    bound: f64,
    wide: f64,
    position: usize,
}

impl Best {
    #[inline(always)]
    fn inspect(
        &mut self,
        shot: &mut Shot,
        grid: &Overlap,
        cur: &Target,
        q: usize,
        visible: &impl Fn(&mut Shot, f64, f64, f64) -> bool,
    ) {
        let dx = grid.sx[q] - shot.x;
        let dz = grid.sz[q] - shot.z;
        let d2 = dx * dx + dz * dz;
        let i = grid.list[q] as usize;
        let radius = cur.radius[i];
        // The broad span uses the largest body; the squared cutoff can use this body's radius.
        if (radius < 0.) | (d2 > (self.distance + radius + PAD).powi(2)) {
            return;
        }
        let d = d2.sqrt() - radius;
        if d > self.distance || (d == self.distance && q >= self.position) {
            return;
        }
        let x = cur.x[i] as f64;
        let z = cur.z[i] as f64;
        if (x - shot.x).powi(2) + (z - shot.z).powi(2) > (self.far + radius + PAD).powi(2)
            || !visible(shot, x, z, radius)
        {
            return;
        }
        self.distance = d;
        self.bound = d + self.wide + PAD;
        self.position = q;
    }
}

impl Shot<'_> {
    #[inline(always)]
    fn cached_row(
        &mut self,
        grid: &Overlap,
        cur: &mut Target,
        s: usize,
        row: usize,
        best: &mut Best,
        visible: &impl Fn(&mut Shot, f64, f64, f64) -> bool,
    ) {
        let base = row * grid.cols;
        let (left, right) = self.chord(grid, row, best.bound);
        let (live, drift) = cur.tiles.window(base + left, right + 1 - left);
        let mut todo = live & (!cur.cover[s].shadows(row, left) | drift);
        // Visit the closest nonempty cell first to tighten the next row's reach early.
        let mid = (grid.axis(self.x, grid.min[0], grid.cols) - left) as u32;
        let mask = (1 << mid) - 1;
        let r = (todo & !mask).trailing_zeros();
        let l = (todo & mask).leading_zeros();
        // The nearest occupied column to the left is 31-l, the one to the right is r.
        // If both halves are empty the loop cannot use the sentinel 32.
        let mut next = if l < 32 && (r == 32 || mid - (31 - l) <= r - mid) {
            31 - l
        } else {
            r
        };
        while todo != 0 {
            let column = left + next as usize;
            todo &= !(1 << next);
            next = todo.trailing_zeros();
            if best.position == usize::MAX
                && drift & (1 << (column - left)) == 0
                && cur.cover[s].skip(self, grid, row, column) > 0
            {
                continue;
            }
            let from = grid.start[base + column] as usize;
            let last = grid.start[base + column + 1] as usize;
            for q in from..last {
                best.inspect(self, grid, cur, q, visible);
            }
        }
    }

    // Sweep out from the centre row. Each newly accepted surface clips the remaining rows and columns.
    fn nearest(
        &mut self,
        grid: &Overlap,
        cur: &mut Target,
        slot: i32,
        tracked: bool,
        mut best: Best,
        visible: impl Fn(&mut Shot, f64, f64, f64) -> bool,
    ) -> i32 {
        let (x0, x1) = grid.span(self.x, best.bound, grid.min[0], grid.cols);
        let (z0, z1) = grid.span(self.z, best.bound, grid.min[1], grid.rows);
        let mid = grid.axis(self.z, grid.min[1], grid.rows);
        let s = (slot as usize) % SLOTS;
        let cached = tracked && slot >= 0 && cur.cover[s].prepare(self, (x0, x1), (z0, z1));
        for k in 0..=2 * (mid - z0).max(z1 - mid) {
            let offset = k.div_ceil(2);
            if offset > 0 && (offset - 1) as f64 * grid.cell > best.bound {
                break;
            }
            let row = if k & 1 == 0 {
                mid + offset
            } else {
                mid.wrapping_sub(offset)
            };
            if row < z0 || row > z1 {
                continue;
            }
            if cached {
                self.cached_row(grid, cur, s, row, &mut best, &visible);
            } else {
                let base = row * grid.cols;
                let (left, right) = self.chord(grid, row, best.bound);
                // Clip empty or dead flanks before visiting a dense melee row.
                let (left, right) = if tracked && right - left < u32::BITS as usize {
                    let live = cur.tiles.window(base + left, right + 1 - left).0;
                    if live == 0 {
                        continue;
                    }
                    (left + live.trailing_zeros() as usize, left + live.ilog2() as usize)
                } else {
                    (left, right)
                };
                let from = grid.start[base + left] as usize;
                let last = grid.start[base + right + 1] as usize;
                for q in from..last {
                    best.inspect(self, grid, cur, q, &visible);
                }
            }
        }
        if best.position == usize::MAX {
            -1
        } else {
            grid.list[best.position] as i32
        }
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn sight_nearest(
    s: &mut Sight,
    grid: &Overlap,
    x: f64,
    z: f64,
    range: f64,
    live: f64,
    wide: f64,
    shift: f64,
    near: f64,
    step: f64,
    a: u8,
    b: u8,
    slot: i32,
    tracked: u8,
) -> i32 {
    let bound = range + wide + PAD;
    if !(step > 0. && near >= step && range >= 0. && live >= 0. && wide >= 0. && shift >= 0.)
        || s.n == 0
        || !x.is_finite()
        || !z.is_finite()
        || !near.is_finite()
        || (bound + shift) / step > 1.0e6
    {
        return -2;
    }
    let mut shot = Shot {
        n: s.n,
        mask: &s.mask,
        opaque: [a, b],
        x,
        z,
        shift,
        near,
        step,
        range2: bound * bound,
        surface: f64::INFINITY,
        shadow: [f64::INFINITY; 5],
    };
    let best = Best {
        distance: range,
        far: live,
        bound,
        wide,
        position: usize::MAX,
    };
    shot.nearest(grid, &mut s.data, slot, tracked != 0, best, |s, x, z, _| {
        s.visible(x, z)
    })
}
