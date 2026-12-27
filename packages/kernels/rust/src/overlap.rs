//! The cell order of a crowd and which of its round bodies overlap, all at once. Stable counting sort gives
//! the overlaps of a GridHash gather per body, in the same order. Four bodies at a time (f32x4).

#[path = "sight.rs"]
mod sight;

/// Margin of the f32 pre-test: its rounding stays far below this, so no overlap is lost; f64 decides.
const SLACK: f32 = 1.0 + 1e-5;
/// Added to every distance, so bodies at the same spot get a finite depth.
const APART: f64 = 1e-4;
/// Combine four 4-lane masks on dense grids. Pad the final partial run for unaligned reads.
const WIDE_RUN: usize = 16;
const PAD: usize = WIDE_RUN - 1;
const SAMPLE_STRIDE: usize = 64;
/// Skip blocks without points when building a sparse map's cell offsets.
const BLOCK: usize = 16;

/// The grid, the bodies and the overlaps of the last run.
pub struct Overlap {
    cols: usize,
    rows: usize,
    cell: f64,
    min: [f64; 2],
    /// largest radius looked for around a body: wider ones are found only from within its reach
    wide: f64,
    /// points in cell order: cell c holds start[c]..start[c + 1]; `list` is each one's index
    start: Vec<u32>,
    used: Vec<u8>,
    keys: Vec<usize>,
    sx: Vec<f64>,
    sz: Vec<f64>,
    list: Vec<u32>,
    px: Vec<f32>,
    pz: Vec<f32>,
    /// radius of each point, `wide` at most, in cell order (the pre-test)
    pr: Vec<f32>,
    /// by index: where a body asks from (NaN: it asks for nothing) and its radius (negative: no body)
    qx: Vec<f32>,
    qz: Vec<f32>,
    rad: Vec<f64>,
    /// body i's overlaps are at[i]..at[i + 1]
    at: Vec<u32>,
    hits: Vec<u32>,
    depth: Vec<f64>,
}

impl Overlap {
    /// Clamp a position to a cell. Two-metre cells have an exact reciprocal.
    fn axis(&self, p: f64, min: f64, size: usize) -> usize {
        let delta = p - min;
        let v = if self.cell == 2.0 {
            delta * 0.5
        } else {
            delta / self.cell
        };
        (v as usize).min(size - 1)
    }

    /// Cells from..=to that p - r..p + r covers on one axis, clamped to the grid.
    fn span(&self, p: f64, r: f64, min: f64, size: usize) -> (usize, usize) {
        let c = |v: f64| self.axis(v, min, size);
        (c(p - r), c(p + r))
    }

    /// Writes body i's overlaps from `n` on; returns where they end, or None when the buffers are too short: they
    /// never grow, as a growing memory would replace the arrays JS holds.
    fn query<const RUN: usize>(&mut self, i: usize, mut n: usize) -> Option<usize> {
        const {
            assert!(RUN <= WIDE_RUN && RUN.is_multiple_of(4));
        }
        let (x, z, rad) = (self.qx[i] as f64, self.qz[i] as f64, self.rad[i]);
        if x.is_nan() || z.is_nan() {
            return Some(n);
        }
        let reach = rad + self.wide;
        let (x0, x1) = self.span(x, reach, self.min[0], self.cols);
        let (z0, z1) = self.span(z, reach, self.min[1], self.rows);
        for gz in z0..=z1 {
            let from = self.start[gz * self.cols + x0] as usize;
            let to = self.start[gz * self.cols + x1 + 1] as usize;
            // The cell offsets are shared with JS. Check the whole row before the padded SIMD loads.
            if to > self.rad.len() || to < from || self.hits.len() < n + to - from {
                return None;
            }
            for q in (from..to).step_by(RUN) {
                let mut mask = 0;
                for offset in (0..RUN).step_by(4) {
                    mask |= self.touching(q + offset, self.qx[i], self.qz[i], rad as f32, i as u32) << offset;
                }
                if to - q < RUN {
                    mask &= (1 << (to - q)) - 1;
                }
                while mask != 0 {
                    let k = q + mask.trailing_zeros() as usize;
                    mask &= mask - 1;
                    let j = self.list[k];
                    let (dx, dz) = (self.px[k] as f64 - x, self.pz[k] as f64 - z);
                    let d2 = dx * dx + dz * dz;
                    let both = rad + self.rad[j as usize];
                    let d = d2.sqrt() + APART;
                    self.hits[n] = j;
                    self.depth[n] = (both - d) / d;
                    n += ((d2 < both * both) & (d2 <= reach * reach)) as usize;
                }
            }
        }
        Some(n)
    }

    /// Bit k: point q + k may overlap a body of radius r at (x, z).
    #[cfg(target_arch = "wasm32")]
    #[inline(always)]
    fn touching(&self, q: usize, x: f32, z: f32, r: f32, i: u32) -> u32 {
        use core::arch::wasm32::*;
        let load = |v: &[f32]| {
            // SAFETY: q is in a run that starts below count. The tail holds PAD more lanes.
            debug_assert!(q + 4 <= v.len());
            unsafe { v128_load(v.as_ptr().add(q).cast()) }
        };
        let dx = f32x4_sub(load(&self.px), f32x4_splat(x));
        let dz = f32x4_sub(load(&self.pz), f32x4_splat(z));
        let both = f32x4_add(load(&self.pr), f32x4_splat(r));
        let d2 = f32x4_add(f32x4_mul(dx, dx), f32x4_mul(dz, dz));
        let possible = f32x4_lt(d2, f32x4_mul(f32x4_mul(both, both), f32x4_splat(SLACK)));
        // SAFETY: list has the same padding as the position lanes.
        debug_assert!(q + 4 <= self.list.len());
        let index = unsafe { v128_load(self.list.as_ptr().add(q).cast()) };
        i32x4_bitmask(v128_and(possible, i32x4_ne(index, u32x4_splat(i)))) as u32
    }

    #[cfg(not(target_arch = "wasm32"))]
    fn touching(&self, q: usize, x: f32, z: f32, r: f32, i: u32) -> u32 {
        (0..4).fold(0, |mask, k| {
            let (dx, dz, both) = (self.px[q + k] - x, self.pz[q + k] - z, self.pr[q + k] + r);
            mask | ((self.list[q + k] != i && dx * dx + dz * dz < both * both * SLACK) as u32) << k
        })
    }
}

/// A grid of cols × rows cells from (min_x, min_z), for up to `cap` bodies; those wider than `wide` are found only
/// from within radius + `wide` of a body.
#[unsafe(no_mangle)]
pub extern "C" fn overlap_new(
    cols: usize,
    rows: usize,
    cell: f64,
    min_x: f64,
    min_z: f64,
    cap: usize,
    wide: f64,
) -> *mut Overlap {
    let floats = || vec![0.0; cap + PAD];
    Box::into_raw(Box::new(Overlap {
        cols,
        rows,
        cell,
        min: [min_x, min_z],
        wide,
        start: vec![0; cols * rows + 1],
        used: vec![0; (cols * rows + 1).div_ceil(BLOCK)],
        keys: vec![0; cap],
        sx: vec![0.0; cap],
        sz: vec![0.0; cap],
        list: vec![0; cap + PAD],
        px: floats(),
        pz: floats(),
        pr: floats(),
        qx: floats(),
        qz: floats(),
        rad: vec![0.0; cap],
        at: vec![0; cap + 1],
        hits: vec![0; 8 * cap],
        depth: vec![0.0; 8 * cap],
    }))
}

#[unsafe(no_mangle)]
pub extern "C" fn overlap_free(k: *mut Overlap) {
    // SAFETY: JS frees a kernel once, from overlap_new
    drop(unsafe { Box::from_raw(k) });
}

/// Address of buffer `which`: start, list, sx, sz, qx, qz, rad, at, hits, depth.
#[unsafe(no_mangle)]
pub extern "C" fn overlap_buffer(k: &Overlap, which: usize) -> *const u8 {
    match which {
        0 => k.start.as_ptr().cast(),
        1 => k.list.as_ptr().cast(),
        2 => k.sx.as_ptr().cast(),
        3 => k.sz.as_ptr().cast(),
        4 => k.qx.as_ptr().cast(),
        5 => k.qz.as_ptr().cast(),
        6 => k.rad.as_ptr().cast(),
        7 => k.at.as_ptr().cast(),
        8 => k.hits.as_ptr().cast(),
        _ => k.depth.as_ptr().cast(),
    }
}

/// Index the positions in qx and qz in stable cell order. Walk backwards so the ends of the buckets turn into
/// their starts in place. The sorted positions stay intact for JS queries, even after the overlap pass.
#[unsafe(no_mangle)]
pub extern "C" fn overlap_index(k: &mut Overlap, count: usize) {
    let (cols, rows) = (k.cols, k.rows);
    k.start.fill(0);
    if count == 0 {
        return;
    }
    for i in 0..count {
        let x = k.axis(k.qx[i] as f64, k.min[0], cols);
        let z = k.axis(k.qz[i] as f64, k.min[1], rows);
        let key = x + z * cols;
        k.keys[i] = key;
        k.start[key] += 1;
        k.used[key / BLOCK] = 1;
    }
    let mut sum = 0;
    for (ends, used) in k.start.chunks_mut(BLOCK).zip(&mut k.used) {
        if *used == 0 {
            if sum != 0 {
                ends.fill(sum);
            }
            continue;
        }
        *used = 0;
        for end in ends {
            sum += *end;
            *end = sum;
        }
    }
    for i in (0..count).rev() {
        let end = &mut k.start[k.keys[i]];
        *end -= 1;
        let q = *end as usize;
        k.list[q] = i as u32;
        k.sx[q] = k.qx[i] as f64;
        k.sz[q] = k.qz[i] as f64;
    }
}

/// Snapshot radii once, including points that will be in a later batch. Return whether to use wide scans.
fn prepare(k: &mut Overlap, count: usize, n: usize) -> bool {
    for q in 0..count {
        k.px[q] = k.sx[q] as f32;
        k.pz[q] = k.sz[q] as f32;
        let j = k.list[q] as usize;
        k.pr[q] = k.rad[j].min(k.wide) as f32;
        // no body: out of everyone's reach
        if j >= n || k.rad[j] < 0.0 {
            k.pr[q] = f32::NAN;
        }
    }
    // Sample cell sizes in the sorted snapshot, once per batch. Dense runs amortise a larger mask.
    let samples = count / SAMPLE_STRIDE;
    let mut sum = 0_u64;
    for i in 0..samples {
        let key = k.keys[k.list[i * SAMPLE_STRIDE] as usize];
        sum += u64::from(k.start[key + 1] - k.start[key]);
    }
    // Wide scans pay for themselves beyond 4.5 neighbours per sampled cell.
    sum * 2 > samples as u64 * 9
}

/// Forward prefix for random access. Points from n on have no body.
#[unsafe(no_mangle)]
pub extern "C" fn overlap_run(k: &mut Overlap, count: usize, n: usize) -> usize {
    if prepare(k, count, n) {
        overlaps::<WIDE_RUN>(k, n, false)
    } else {
        overlaps::<4>(k, n, false)
    }
}

/// Fill the same storage from body n-1 down, preserving the gather order within each row.
/// On a refill only the query range shrinks. The bodies already visited are still neighbours.
#[unsafe(no_mangle)]
pub extern "C" fn overlap_back(k: &mut Overlap, count: usize, n: usize, first: bool) -> usize {
    if first && !prepare(k, count, n) {
        overlaps::<4>(k, n, true)
    } else {
        overlaps::<WIDE_RUN>(k, n, true)
    }
}

fn overlaps<const RUN: usize>(k: &mut Overlap, n: usize, reverse: bool) -> usize {
    let mut end = 0;
    for i in 0..n {
        k.at[i] = end as u32;
        match k.query::<RUN>(if reverse { n - 1 - i } else { i }, end) {
            Some(e) => end = e,
            None => return i,
        }
    }
    k.at[n] = end as u32;
    n
}

#[cfg(test)]
#[path = "overlap_tests.rs"]
mod tests;
