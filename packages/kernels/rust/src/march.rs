//! Batched jump point search. Only open endpoints in a known connected component are submitted.
//! Share jump distances, not goals: the front and rear ranks may need different gates.
use std::cmp::Reverse;
use std::collections::BinaryHeap;
#[path = "march_rays.rs"]
mod rays;
#[path = "march_smooth.rs"]
mod smooth;
use rays::Rays;

const BATCH: usize = 512;
// Integer costs approximating sqrt(2) to 9 ppm make equal runs independent of addition order.
const STRAIGHT: i32 = 239;
const DIAG: i32 = 338;

#[derive(Clone, Copy, Default)]
struct Node {
    seen: u32,
    prev: i32,
    cost: i32,
}

// 29 bits of cost, 11 of distance to break ties, then padded cell (21) and arrival heading.
type Entry = Reverse<u64>;

pub struct March {
    n: usize,
    rays: Rays,
    lines: smooth::Lines,
    mask: Vec<u8>,
    orders: Vec<[i32; 2]>,
    paths: Vec<i32>,
    nodes: Vec<Node>,
    queue: BinaryHeap<Entry>,
    stamp: u32,
    bias: i32,
}

impl March {
    fn new(n: usize) -> Self {
        let rays = Rays::new(n);
        Self {
            n,
            nodes: vec![Node::default(); rays.w * rays.w],
            rays,
            lines: smooth::Lines::new(),
            mask: vec![0; n * n],
            orders: vec![[0; 2]; BATCH],
            paths: vec![0; n * n + BATCH],
            queue: BinaryHeap::with_capacity((n * n).min(32768)),
            stamp: 0,
            bias: 0,
        }
    }

    fn padded(&self, c: i32) -> i32 {
        let n = self.n as i32;
        c + 2 * (c / n) + n + 3
    }

    fn path(&mut self, s: i32, mut c: i32, at: usize) -> usize {
        let mut used = at + 1;
        let width = self.rays.w as i32;
        let mut last = 0;
        while c != s {
            let prev = self.nodes[c as usize].prev;
            let step = (c - prev).signum();
            let heading = if c / width == prev / width {
                step
            } else {
                width * step + (c % width - prev % width).signum()
            };
            if last != heading {
                if used == self.paths.len() {
                    return at;
                }
                self.paths[used] = c - width + 1 - 2 * (c / width);
                used += 1;
                last = heading;
            }
            c = prev;
        }
        let used = self.shorten(s - width + 1 - 2 * (s / width), at, used);
        self.paths[at] = (used - at - 1) as i32;
        used
    }

    fn search(&mut self, s: i32, end: i32) -> bool {
        self.queue.clear();
        self.stamp = self.stamp.wrapping_add(2);
        if self.stamp == 0 {
            self.nodes.fill(Node::default());
            self.stamp = 2;
        }
        self.nodes[s as usize] = Node {
            seen: self.stamp,
            cost: 0,
            prev: -1,
        };
        self.queue.push(Reverse((s as u64) << 3));
        let w = self.rays.w as i32;
        let tx = end % w;
        let tz = end / w;
        while let Some(Reverse(entry)) = self.queue.pop() {
            let c = ((entry >> 3) & 0x1fffff) as i32;
            if c == end {
                return true;
            }
            let from = &mut self.nodes[c as usize];
            if from.seen != self.stamp {
                continue;
            }
            from.seen += 1;
            let cost = from.cost;
            let mut mask = if c == s {
                255
            } else {
                self.rays.next(c, (entry & 7) as usize)
            };
            let dx = tx - c % w;
            let dz = tz - c / w;
            while mask != 0 {
                let k = mask.trailing_zeros() as usize;
                mask &= mask - 1;
                let (to, d) = self.rays.jump(c, k, dx, dz);
                if d == 0 {
                    continue;
                }
                let next = &mut self.nodes[to as usize];
                let g = cost + d * if k < 4 { STRAIGHT } else { DIAG };
                if next.seen == self.stamp + 1 || (next.seen == self.stamp && next.cost <= g) {
                    continue;
                }
                *next = Node {
                    seen: self.stamp,
                    prev: c,
                    cost: g,
                };
                let x = (tx - to % w).abs();
                let z = (tz - to / w).abs();
                let h = x.max(z) * STRAIGHT + x.min(z) * (DIAG - STRAIGHT);
                let priority = ((g + h + h * self.bias / 100) as u64) << 35 | ((x + z) as u64) << 24;
                if self.queue.len() == self.queue.capacity() {
                    return false;
                }
                self.queue.push(Reverse(priority | (to as u64) << 3 | k as u64));
            }
        }
        false
    }

    // Return a prefix only when the packed results fill the scratch buffer. -1 requests
    // standard search for one exceptional pair (e.g. a blocked start or a full frontier).
    fn run(&mut self, count: usize) -> usize {
        let mut at = 0;
        for i in 0..count {
            if at == self.paths.len() {
                return i;
            }
            let [a, b] = self.orders[i];
            if a >= 0 && b >= 0 && a.max(b) < (self.n * self.n) as i32 {
                let s = self.padded(a);
                let end = self.padded(b);
                if self.rays.open(s) && self.rays.open(end) && self.search(s, end) {
                    let next = self.path(s, end, at);
                    if next == at {
                        return i;
                    }
                    at = next;
                    continue;
                }
            }
            self.paths[at] = -1;
            at += 1;
        }
        count
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn march_new(n: usize) -> *mut March {
    Box::into_raw(Box::new(March::new(n)))
}

#[unsafe(no_mangle)]
pub extern "C" fn march_free(s: *mut March) {
    // SAFETY: one free per pointer returned by march_new.
    drop(unsafe { Box::from_raw(s) });
}

#[unsafe(no_mangle)]
pub extern "C" fn march_buffer(s: &March, k: usize) -> *const u8 {
    match k {
        0 => s.mask.as_ptr(),
        1 => s.orders.as_ptr().cast(),
        _ => s.paths.as_ptr().cast(),
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn march_commit(s: &mut March, r: f64, bias: i32) {
    s.bias = bias;
    s.lines.set(r);
    s.rays.reset(&s.mask);
}

#[unsafe(no_mangle)]
pub extern "C" fn march_run(s: &mut March, count: usize) -> usize {
    s.run(count.min(BATCH))
}
