//! Jump points for an eight-way square grid. Only cells between a wall and a newly open side
//! can force a change of heading on a straight run. Cache signed run lengths across a whole order.
//! A diagonal can end at any cell with a usable horizontal or vertical branch.
const EMPTY: i16 = i16::MIN;
const DIAGONALS: [(usize, usize); 4] = [(0, 2), (0, 3), (1, 2), (1, 3)];

pub(super) struct Rays {
    pub w: usize,
    step: [i32; 8],
    free: Vec<u8>,
    leaps: Vec<[i16; 8]>,
}

impl Rays {
    pub fn new(n: usize) -> Self {
        let w = n + 2;
        let a = w as i32;
        Self {
            w,
            step: [1, -1, a, -a, 1 + a, 1 - a, a - 1, -a - 1],
            free: vec![0; w * w],
            leaps: vec![[EMPTY; 8]; w * w],
        }
    }

    pub fn reset(&mut self, mask: &[u8]) {
        self.leaps.fill([EMPTY; 8]);
        let n = self.w - 2;
        for z in 0..n {
            let at = (z + 1) * self.w + 1;
            self.free[at..at + n].copy_from_slice(&mask[z * n..(z + 1) * n]);
        }
    }

    #[inline(always)]
    pub fn open(&self, c: i32) -> bool {
        self.free[c as usize] != 0
    }

    // Stop when either shoulder is clear here but was blocked one step behind.
    #[inline(always)]
    fn forced(&self, c: i32, k: usize) -> bool {
        let side = self.step[(k & 2) ^ 2];
        let before = c - self.step[k];
        (self.open(c + side) && !self.open(before + side)) || (self.open(c - side) && !self.open(before - side))
    }

    // Positive up to a turn, negative up to the last open cell before a wall.
    fn measure(&mut self, from: i32, k: usize) -> i32 {
        let d = self.step[k];
        let mut c = from;
        let mut distance = 0;
        let mut sign = -1;
        while self.open(c + d) {
            c += d;
            distance += 1;
            if self.forced(c, k) {
                sign = 1;
                break;
            }
            let prior = self.leaps[c as usize][k];
            if prior != EMPTY {
                sign = if prior > 0 { 1 } else { -1 };
                distance += i32::from(prior).abs();
                break;
            }
        }
        let mut fill = from;
        let mut remaining = distance;
        while fill != c {
            self.leaps[fill as usize][k] = (remaining * sign) as i16;
            fill += d;
            remaining -= 1;
        }
        if distance == 0 {
            self.leaps[c as usize][k] = 0;
        }
        distance * sign
    }

    #[inline(always)]
    fn straight(&mut self, from: i32, k: usize, dx: i32, dz: i32) -> i32 {
        let h = self.leaps[from as usize][k];
        let run = if h == EMPTY {
            self.measure(from, k)
        } else {
            i32::from(h)
        };
        let aligned = if k < 2 { dz == 0 } else { dx == 0 };
        if aligned {
            let t = [dx, -dx, dz, -dz][k];
            if t > 0 && t <= run.abs() {
                return t;
            }
        }
        run.max(0)
    }

    fn measure_diagonal(&mut self, from: i32, k: usize) -> i32 {
        let (h, v) = DIAGONALS[k - 4];
        let mut c = from;
        let mut d = 0;
        let mut sign = -1;
        while self.open(c + self.step[h]) && self.open(c + self.step[v]) && self.open(c + self.step[k]) {
            c += self.step[k];
            d += 1;
            if self.straight(c, h, 0, 0) > 0 || self.straight(c, v, 0, 0) > 0 {
                sign = 1;
                break;
            }
            let prior = self.leaps[c as usize][k];
            if prior != EMPTY {
                sign = if prior > 0 { 1 } else { -1 };
                d += i32::from(prior).abs();
                break;
            }
        }
        self.leaps[from as usize][k] = (d * sign) as i16;
        d * sign
    }

    #[inline(always)]
    fn diagonal(&mut self, from: i32, k: usize, dx: i32, dz: i32) -> i32 {
        let h = self.leaps[from as usize][k];
        let run = if h == EMPTY {
            self.measure_diagonal(from, k)
        } else {
            i32::from(h)
        };
        if run == 0 {
            return 0;
        }
        let (x, z) = DIAGONALS[k - 4];
        let a = if x == 0 { dx } else { -dx };
        let b = if z == 2 { dz } else { -dz };
        let t = a.min(b);
        if t > 0 && t <= run.abs() {
            let mid = from + t * self.step[k];
            let axis = if a > b { x } else { z };
            if a == b
                || self.straight(
                    mid,
                    axis,
                    if a > b { dx - t * self.step[x] } else { 0 },
                    if b > a { dz - t * if z == 2 { 1 } else { -1 } } else { 0 },
                ) > 0
            {
                return t;
            }
        }
        run.max(0)
    }

    #[inline(always)]
    pub fn jump(&mut self, c: i32, k: usize, dx: i32, dz: i32) -> (i32, i32) {
        let run = if k < 4 {
            self.straight(c, k, dx, dz)
        } else {
            self.diagonal(c, k, dx, dz)
        };
        (c + self.step[k] * run, run)
    }

    /// A forced turn allows a side step or the forward diagonal. Both have to be offered
    /// with the no-corner-cutting rule. A diagonal can also continue along either axis.
    #[inline(always)]
    pub fn next(&self, c: i32, k: usize) -> u8 {
        let mut mask = 1u8 << k;
        if k >= 4 {
            let (h, v) = DIAGONALS[k - 4];
            return mask | (1 << h) | (1 << v);
        }
        let before = c - self.step[k];
        let side = (k & 2) ^ 2;
        for s in side..side + 2 {
            if self.open(c + self.step[s]) && !self.open(before + self.step[s]) {
                let diag = if k < 2 {
                    4 + k * 2 + (s & 1)
                } else {
                    4 + s * 2 + (k & 1)
                };
                mask |= (1 << s) | (1 << diag);
            }
        }
        mask
    }
}
