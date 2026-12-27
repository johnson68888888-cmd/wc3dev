//! Shorten a chain of straight and diagonal runs. Check the whole swept square,
//! including both shoulders, before deleting any turn between two cell centres.
use super::March;

const ENTRIES: usize = 32768;
pub(super) struct Lines {
    margin: f64,
    pairs: Vec<u64>,
}

impl Lines {
    pub fn new() -> Self {
        Self {
            margin: 0.0,
            pairs: vec![0; ENTRIES],
        }
    }

    pub fn set(&mut self, r: f64) {
        self.margin = if r >= 0.0 { 0.5 + r } else { 0.0 };
        self.pairs.fill(0);
    }

    fn clear(&mut self, mask: &[u8], n: i32, a: i32, b: i32) -> bool {
        let key = ((a as u64) << 21) | (b as u64);
        let i = ((a as usize).wrapping_mul(65537) ^ (b as usize).wrapping_mul(137)) & (ENTRIES - 1);
        let entry = self.pairs[i];
        if entry >> 1 == key && key != 0 {
            return entry & 1 == 1;
        }
        let ok = sweep(mask, n, a, b, self.margin);
        self.pairs[i] = key * 2 + u64::from(ok);
        ok
    }
}

// A blocked cell intersects the segment iff it is in the endpoints' bounding rectangle
// and |x * dz - z * dx| <= (0.5 + radius) * (dx + dz). Step integer residuals by column.
fn sweep(mask: &[u8], n: i32, start: i32, end: i32, margin: f64) -> bool {
    let x = end % n - start % n;
    let z = end / n - start / n;
    let (dx, dz, m, d) = if x.abs() >= z.abs() {
        (x.abs(), z.abs(), x.signum(), z.signum() * n)
    } else {
        (z.abs(), x.abs(), z.signum() * n, x.signum())
    };
    let band = (margin * f64::from(dx + dz)).floor() as i32;
    let mut c = start;
    let mut err = 0;
    let mut left = dz;
    for _ in 0..=dx {
        if err > band {
            c += d;
            left -= 1;
            err -= dx;
        }
        if mask[c as usize] == 0 {
            return false;
        }
        let mut more = err + band;
        let mut check = c;
        let mut remain = left;
        while more >= dx && remain > 0 {
            check += d;
            if mask[check as usize] == 0 {
                return false;
            }
            more -= dx;
            remain -= 1;
        }
        c += m;
        err += dz;
    }
    true
}

impl March {
    pub(super) fn shorten(&mut self, s: i32, at: usize, used: usize) -> usize {
        if self.lines.margin == 0.0 || used <= at + 2 {
            return used;
        }
        let mut out = at + 1;
        let mut to = self.paths[out];
        for i in at + 2..used {
            let before = if i + 1 < used { self.paths[i + 1] } else { s };
            if !self.lines.clear(&self.mask, self.n as i32, to, before) {
                to = self.paths[i];
                out += 1;
                self.paths[out] = to;
            }
        }
        out + 1
    }
}
