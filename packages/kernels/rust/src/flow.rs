//! Multi-source Dijkstra flow field on a square grid (Dial's buckets), the kernel of @wc3dev/rts createFlowField.
//! Same numbers as the TypeScript it replaced: a step's cost is rounded to f32 like `Math.fround`, ties go to the
//! predecessor nearer the source, then the lower cell, so any pop order inside a bucket yields the same field.

#[path = "flow_repair.rs"]
mod repair;
#[cfg(test)]
#[path = "flow_repair_tests.rs"]
mod repair_tests;

use crate::buckets::Buckets;

const SOLID: u8 = 1;
const OPEN: u8 = 2;
const DX: [i32; 8] = [1, -1, 0, 0, 1, 1, -1, -1];
const DZ: [i32; 8] = [0, 0, 1, -1, 1, -1, 1, -1];
const LEN: [f64; 8] = [
    1.0,
    1.0,
    1.0,
    1.0,
    std::f64::consts::SQRT_2,
    std::f64::consts::SQRT_2,
    std::f64::consts::SQRT_2,
    std::f64::consts::SQRT_2,
];

/// One field: rules and results live here, JS views them in place.
pub struct Flow {
    n: usize,
    w: usize,
    off: [i32; 8],
    pad: [i32; 8],
    enter: Vec<f64>,
    flags: Vec<u8>,
    dist: Vec<f32>,
    next: Vec<i32>,
    q: Buckets,
    repair: repair::Repair,
}

impl Flow {
    fn new(n: usize) -> Self {
        let nn = n * n;
        let w = n + 2;
        let off = std::array::from_fn(|k| DX[k] + DZ[k] * n as i32);
        let pad = std::array::from_fn(|k| DX[k] + DZ[k] * w as i32);
        Flow {
            n,
            w,
            off,
            pad,
            enter: vec![0.0; nn],
            flags: vec![0; w * w],
            dist: vec![f32::INFINITY; nn],
            next: vec![-1; nn],
            q: Buckets::new((n * 8).max(64), nn * 2),
            repair: repair::Repair::new(nn),
        }
    }

    fn reset(&mut self) {
        self.dist.fill(f32::INFINITY);
        self.next.fill(-1);
        self.q.clear();
        self.repair.clear();
    }

    fn source(&mut self, c: usize) {
        self.dist[c] = 0.0;
        self.next[c] = -1;
        self.repair.source(c);
    }

    #[inline(always)]
    fn relax(&mut self, c: usize, d: f32) {
        // SAFETY: c < n²; the padded ring keeps every neighbour flag index inside flags, and an open neighbour is on
        // the grid, so nc < n²
        unsafe {
            let e = *self.enter.get_unchecked(c);
            if e == f64::INFINITY {
                return;
            }
            let p = (c + 2 * (c / self.n) + self.w + 1) as i32;
            let w = self.w as i32;
            let flags = self.flags.as_ptr();
            let dist = self.dist.as_mut_ptr();
            let next = self.next.as_mut_ptr();
            for k in 0..8 {
                if *flags.add((p + self.pad[k]) as usize) & OPEN == 0 {
                    continue;
                }
                if k >= 4 && (*flags.add((p + DX[k]) as usize) | *flags.add((p + DZ[k] * w) as usize)) & SOLID != 0 {
                    continue;
                }
                let nc = (c as i32 + self.off[k]) as usize;
                let nd = (d as f64 + LEN[k] * e) as f32;
                let old = *dist.add(nc);
                if nd > old {
                    continue;
                }
                if nd == old {
                    let b = *next.add(nc);
                    let nearer = b < 0 || {
                        let db = *dist.add(b as usize);
                        let da = *dist.add(c);
                        da < db || (da == db && (c as i32) < b)
                    };
                    if !nearer {
                        continue;
                    }
                } else {
                    self.q.push(nd, nc as i32);
                }
                *dist.add(nc) = nd;
                *next.add(nc) = c as i32;
            }
        }
    }

    #[inline(always)]
    fn advance(&mut self) {
        let (d, c) = self.q.pop();
        let c = c as usize;
        // SAFETY: only cells of the grid are pushed
        if d <= unsafe { *self.dist.get_unchecked(c) } {
            self.relax(c, d);
        }
    }

    fn spread(&mut self) {
        self.prepare();
        while self.q.size != 0 {
            self.advance();
        }
    }
}

/// A new field for an n × n grid; every cell's rules zero until JS writes them.
#[unsafe(no_mangle)]
pub extern "C" fn flow_new(n: usize) -> *mut Flow {
    Box::into_raw(Box::new(Flow::new(n)))
}

/// Frees a field from `flow_new`.
#[unsafe(no_mangle)]
pub extern "C" fn flow_free(f: *mut Flow) {
    if !f.is_null() {
        drop(unsafe { Box::from_raw(f) });
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn flow_enter(f: &mut Flow) -> *mut f64 {
    f.enter.as_mut_ptr()
}
#[unsafe(no_mangle)]
pub extern "C" fn flow_flags(f: &mut Flow) -> *mut u8 {
    f.flags.as_mut_ptr()
}
#[unsafe(no_mangle)]
pub extern "C" fn flow_dist(f: &mut Flow) -> *mut f32 {
    f.dist.as_mut_ptr()
}
#[unsafe(no_mangle)]
pub extern "C" fn flow_next(f: &mut Flow) -> *mut i32 {
    f.next.as_mut_ptr()
}
#[unsafe(no_mangle)]
pub extern "C" fn flow_reset(f: &mut Flow) {
    f.reset();
}
#[unsafe(no_mangle)]
pub extern "C" fn flow_change(f: &mut Flow, c: usize, enter: f64, flags: u8) {
    f.change(c, enter, flags);
}
#[unsafe(no_mangle)]
pub extern "C" fn flow_source(f: &mut Flow, c: usize) {
    f.source(c);
}
#[unsafe(no_mangle)]
pub extern "C" fn flow_spread(f: &mut Flow) {
    f.spread();
}
