//! Repair the previous shortest-path forest. Revisit edges touching a changed cell and invalidate
//! only paths that depended on a lost edge or source. The regular spread handles decreases and ties.

use super::{Flow, OPEN, SOLID};

const KNOWN: u8 = 1;
const CURRENT: u8 = 2;
const LOST: u8 = 4;
const EDGE: u8 = 8;

pub(super) struct Repair {
    tags: Vec<u8>,
    sites: Vec<usize>,
    lost: Vec<usize>,
    edge: Vec<(usize, f32)>,
}

impl Repair {
    pub(super) fn new(nn: usize) -> Self {
        Self {
            tags: vec![0; nn],
            sites: Vec::with_capacity(nn),
            lost: Vec::with_capacity(nn),
            edge: Vec::with_capacity(nn),
        }
    }

    pub(super) fn clear(&mut self) {
        self.tags.fill(0);
        self.sites.clear();
        self.lost.clear();
        self.edge.clear();
    }

    pub(super) fn source(&mut self, c: usize) {
        if self.tags[c] & KNOWN == 0 {
            self.sites.push(c);
        }
        self.tags[c] |= CURRENT | KNOWN;
    }

    fn lose(&mut self, c: usize) {
        if self.tags[c] & LOST == 0 {
            self.tags[c] |= LOST;
            self.lost.push(c);
        }
    }

    fn seed(&mut self, c: usize) {
        if self.tags[c] & (LOST | EDGE) == 0 {
            self.tags[c] |= EDGE;
            self.edge.push((c, 0.0));
        }
    }

    fn retire(&mut self) {
        let mut end = 0;
        for i in 0..self.sites.len() {
            let c = self.sites[i];
            if self.tags[c] & CURRENT != 0 {
                self.sites[end] = c;
                end += 1;
                self.tags[c] &= !CURRENT;
            } else {
                self.tags[c] &= !KNOWN;
                self.lose(c);
            }
        }
        self.sites.truncate(end);
    }
}

/// Include the centre. Corner cutting depends on the two orthogonal neighbours of each step.
#[inline]
fn patch(n: usize, c: usize, mut visit: impl FnMut(usize)) {
    let x = c % n;
    let z = c / n;
    for y in z.saturating_sub(1)..=(z + 1).min(n - 1) {
        for i in x.saturating_sub(1)..=(x + 1).min(n - 1) {
            visit(y * n + i);
        }
    }
}

impl Flow {
    pub(super) fn change(&mut self, c: usize, enter: f64, flags: u8) {
        let p = c + 2 * (c / self.n) + self.w + 1;
        let old = std::mem::replace(&mut self.flags[p], flags);
        let cost = std::mem::replace(&mut self.enter[c], enter);
        if cost == enter && flags == old {
            return;
        }
        if old & !flags & OPEN != 0 {
            self.repair.lose(c);
        }
        let corner = flags & !old & SOLID != 0;
        patch(self.n, c, |v| {
            let to = self.next[v];
            // A newly closed corner only invalidates diagonals between two neighbours of c.
            let diagonal = corner
                && to >= 0
                && ((v.abs_diff(c) == self.n && (to as usize).abs_diff(c) == 1)
                    || (v.abs_diff(c) == 1 && (to as usize).abs_diff(c) == self.n));
            if (enter > cost && to == c as i32) || diagonal {
                self.repair.lose(v);
            } else {
                self.repair.seed(v);
            }
        });
    }

    fn invalidate(&mut self) {
        let mut i = 0;
        while i < self.repair.lost.len() {
            if self.repair.lost.len() > self.dist.len() / 4 || self.repair.sites.is_empty() {
                self.dist.fill(f32::INFINITY);
                self.next.fill(-1);
                return;
            }
            let c = self.repair.lost[i];
            i += 1;
            self.dist[c] = f32::INFINITY;
            self.next[c] = -1;
            patch(self.n, c, |v| {
                if self.next[v] == c as i32 {
                    self.repair.lose(v);
                } else if self.dist[v].is_finite() {
                    self.repair.seed(v);
                }
            });
        }
    }

    pub(super) fn prepare(&mut self) {
        self.q.clear();
        self.repair.retire();
        self.invalidate();
        let r = &mut self.repair;
        // Buckets require the lowest starting key first. Active roots are never lost.
        for &c in &r.sites {
            self.dist[c] = 0.0;
            self.next[c] = -1;
            self.q.push(0.0, c as i32);
        }
        for c in r.lost.drain(..) {
            r.tags[c] &= !LOST;
        }
        let mut max_key = 0.0f32;
        r.edge.retain_mut(|(c, d)| {
            r.tags[*c] &= !EDGE;
            *d = self.dist[*c];
            if !d.is_finite() || *d == 0.0 {
                return false;
            }
            max_key = max_key.max(*d);
            true
        });
        if max_key <= (self.n * 8).max(64) as f32 {
            for (c, d) in r.edge.drain(..) {
                self.q.push(d, c as i32);
            }
        } else {
            self.merge_seeds();
        }
    }

    // A small opening deep in an expensive detour can have a huge starting distance.
    // Feed those seeds lazily. A seed improved by an earlier step is already in the queue.
    fn merge_seeds(&mut self) {
        self.repair.edge.sort_unstable_by_key(|&(_, d)| d as i64);
        for i in 0..self.repair.edge.len() {
            let (c, d) = self.repair.edge[i];
            while self.q.has_before(d) {
                self.advance();
            }
            if self.dist[c] == d {
                self.q.push(d, c as i32);
            }
        }
        self.repair.edge.clear();
    }
}
