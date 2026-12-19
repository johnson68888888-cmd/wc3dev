//! Which round bodies overlap, for a whole crowd at once, from a grid already sorted by cell (@wc3dev/core GridHash):
//! the overlaps of a GridHash gather per body, in the same order. Four bodies at a time (f32x4).

/// Margin of the f32 pre-test: its rounding stays far below this, so no overlap is lost; f64 decides.
const SLACK: f32 = 1.0 + 1e-5;
/// Added to every distance, so bodies at the same spot get a finite depth.
const APART: f64 = 1e-4;
/// Points read past the end of a run (the pre-test takes four at a time).
const PAD: usize = 3;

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
    /// Cells from..=to that p - r..p + r covers on one axis, clamped to the grid.
    fn span(&self, p: f64, r: f64, min: f64, size: usize) -> (usize, usize) {
        let c = |v: f64| (((v - min) / self.cell) as usize).min(size - 1);
        (c(p - r), c(p + r))
    }

    /// Writes body i's overlaps from `n` on; returns where they end, or None when the buffers are too short: they
    /// never grow, as a growing memory would replace the arrays JS holds.
    fn query(&mut self, i: usize, mut n: usize) -> Option<usize> {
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
            if self.hits.len() < n + to - from {
                return None;
            }
            for q in (from..to).step_by(4) {
                let mut mask = self.touching(q, self.qx[i], self.qz[i], rad as f32);
                if to - q < 4 {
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
                    n += (d2 < both * both && d2 <= reach * reach && j != i as u32) as usize;
                }
            }
        }
        Some(n)
    }

    /// Bit k: point q + k may overlap a body of radius r at (x, z).
    #[cfg(target_arch = "wasm32")]
    #[inline(always)]
    fn touching(&self, q: usize, x: f32, z: f32, r: f32) -> u32 {
        use core::arch::wasm32::*;
        let load = |v: &[f32]| {
            let four = &v[q..q + 4];
            // SAFETY: 16 bytes; v128_load takes any alignment
            unsafe { v128_load(four.as_ptr().cast()) }
        };
        let dx = f32x4_sub(load(&self.px), f32x4_splat(x));
        let dz = f32x4_sub(load(&self.pz), f32x4_splat(z));
        let both = f32x4_add(load(&self.pr), f32x4_splat(r));
        let d2 = f32x4_add(f32x4_mul(dx, dx), f32x4_mul(dz, dz));
        i32x4_bitmask(f32x4_lt(d2, f32x4_mul(f32x4_mul(both, both), f32x4_splat(SLACK)))) as u32
    }

    #[cfg(not(target_arch = "wasm32"))]
    fn touching(&self, q: usize, x: f32, z: f32, r: f32) -> u32 {
        (0..4).fold(0, |mask, k| {
            let (dx, dz, both) = (self.px[q + k] - x, self.pz[q + k] - z, self.pr[q + k] + r);
            mask | ((dx * dx + dz * dz < both * both * SLACK) as u32) << k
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
        list: vec![0; cap],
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

/// Address of buffer `which`: start, list, px, pz, qx, qz, rad, at, hits, depth.
#[unsafe(no_mangle)]
pub extern "C" fn overlap_buffer(k: &Overlap, which: usize) -> *const u8 {
    let floats = [&k.px, &k.pz, &k.qx, &k.qz];
    match which {
        0 => k.start.as_ptr().cast(),
        1 => k.list.as_ptr().cast(),
        2..=5 => floats[which - 2].as_ptr().cast(),
        6 => k.rad.as_ptr().cast(),
        7 => k.at.as_ptr().cast(),
        8 => k.hits.as_ptr().cast(),
        _ => k.depth.as_ptr().cast(),
    }
}

/// Finds the overlaps of bodies 0..n among the `count` points, for as many as the buffers hold; returns how many
/// that was. Points from n on have no body.
#[unsafe(no_mangle)]
pub extern "C" fn overlap_run(k: &mut Overlap, count: usize, n: usize) -> usize {
    for q in 0..count {
        let j = k.list[q] as usize;
        k.pr[q] = k.rad[j].min(k.wide) as f32;
        // no body: out of everyone's reach
        if j >= n || k.rad[j] < 0.0 {
            k.px[q] = f32::INFINITY;
        }
    }
    let mut end = 0;
    for i in 0..n {
        k.at[i] = end as u32;
        match k.query(i, end) {
            Some(e) => end = e,
            None => return i,
        }
    }
    k.at[n] = end as u32;
    n
}
