//! Wide passages of a new bastion3d map (games/bastion3d wide-paths.ts): roomy cells joined to the camp, and the trees
//! to fell so every spawn side and larger clearing joins them. Cell codes and tie-breaking match the TypeScript.

use crate::buckets::Buckets;

const TREE: u8 = 1;
const WATER: u8 = 3;
const CLIFF: u8 = 4;
const FREE: u8 = 0;
const UNSEEN: i32 = -2;
const DIRS4: [(f64, f64); 4] = [(1.0, 0.0), (-1.0, 0.0), (0.0, 1.0), (0.0, -1.0)];

/// The map and the rule numbers, as JS passes them.
pub struct Wide<'a> {
    n: usize,
    block: &'a mut [u8],
    wide: &'a mut [u8],
    camp: usize,
    half: f64,
    /// spawn band: inner, outer, side (m in from the map edge)
    band: [f64; 3],
    tree_cost: f32,
    pocket: i32,
    /// per cell: a 3 × 3 block inside the map without water or cliff (felling never changes it)
    clearable: Vec<bool>,
    /// per cell: trees in its 3 × 3 block, for the clearable cells
    trees: Vec<u8>,
}

impl Wide<'_> {
    /// Fills `clearable`; border cells never are.
    fn find_clearable(&mut self) {
        let hard: Vec<u8> = self.block.iter().map(|&b| (b == WATER || b == CLIFF) as u8).collect();
        let sums = block_sums(self.n, &hard);
        let n = self.n;
        for (c, v) in self.clearable.iter_mut().enumerate() {
            let (ix, iz) = (c % n, c / n);
            *v = sums[c] == 0 && ix >= 1 && iz >= 1 && ix < n - 1 && iz < n - 1;
        }
    }
    fn count_trees(&mut self) {
        let tree: Vec<u8> = self.block.iter().map(|&b| (b == TREE) as u8).collect();
        self.trees = block_sums(self.n, &tree);
    }
    fn roomy(&self, c: usize) -> bool {
        self.clearable[c] && self.trees[c] == 0
    }
    /// 4-connected patches of roomy cells in scan order (-1 elsewhere) and each patch's size.
    fn roomy_patches(&self) -> (Vec<i32>, Vec<i32>) {
        let n = self.n;
        let nn = n * n;
        let keys: Vec<bool> = (0..nn).map(|c| self.roomy(c)).collect();
        let mut id = vec![UNSEEN; nn];
        let mut size = Vec::new();
        let mut stack = vec![0usize; nn];
        for c0 in 0..nn {
            if id[c0] != UNSEEN {
                continue;
            }
            if !keys[c0] {
                id[c0] = -1;
                continue;
            }
            let p = size.len() as i32;
            id[c0] = p;
            stack[0] = c0;
            let mut top = 1;
            let mut count = 0;
            while top > 0 {
                top -= 1;
                let c = stack[top];
                count += 1;
                let ix = c % n;
                let mut visit = |o: usize| {
                    if id[o] == UNSEEN && keys[o] {
                        id[o] = p;
                        stack[top] = o;
                        top += 1;
                    }
                };
                if ix > 0 {
                    visit(c - 1);
                }
                if ix < n - 1 {
                    visit(c + 1);
                }
                if c >= n {
                    visit(c - n);
                }
                if c < nn - n {
                    visit(c + n);
                }
            }
            size.push(count);
        }
        (id, size)
    }
    fn mark_wide(&mut self) {
        self.count_trees();
        let (id, _) = self.roomy_patches();
        let home = id[self.camp];
        for (w, &i) in self.wide.iter_mut().zip(&id) {
            *w = (home >= 0 && i == home) as u8;
        }
    }
    fn in_side_band(&self, k: usize, c: usize) -> bool {
        let (sx, sz) = DIRS4[k];
        let x = (c % self.n) as f64 - self.half + 0.5;
        let z = (c / self.n) as f64 - self.half + 0.5;
        let along = x * sx + z * sz;
        let [inner, outer, side] = self.band;
        along > self.half - inner && along < self.half - outer && (x * sz - z * sx).abs() < self.half - side
    }
    fn targets(&self) -> Vec<i32> {
        let nn = self.n * self.n;
        let mut group = vec![-1; nn];
        let (id, size) = self.roomy_patches();
        for c in 0..nn {
            if id[c] >= 0 && self.wide[c] == 0 && size[id[c] as usize] > self.pocket {
                group[c] = 4 + id[c];
            }
        }
        for k in 0..4 {
            if (0..nn).any(|c| self.wide[c] != 0 && self.in_side_band(k, c)) {
                continue;
            }
            for (c, g) in group.iter_mut().enumerate() {
                if self.in_side_band(k, c) {
                    *g = k as i32;
                }
            }
        }
        group
    }
    /// Dijkstra from the wide ground over clearable cells: where each cell was reached from, each group's first cell.
    fn search(&self, group: &[i32]) -> (Vec<i32>, Vec<usize>) {
        let n = self.n;
        let nn = n * n;
        let mut from = vec![-2; nn];
        let mut dist = vec![f32::INFINITY; nn];
        let mut q = Buckets::new((9.0 * self.tree_cost + 2.0) as usize, nn);
        for c in 0..nn {
            if self.wide[c] != 0 {
                from[c] = -1;
                dist[c] = 0.0;
                q.push(0.0, c as i32);
            }
        }
        let mut firsts = Vec::new();
        let mut seen = vec![false; 4 + nn];
        while q.size != 0 {
            let (top, at) = q.pop();
            let at = at as usize;
            if top > dist[at] {
                continue;
            }
            let g = group[at];
            if g >= 0 && !seen[g as usize] {
                seen[g as usize] = true;
                firsts.push(at);
            }
            let ix = at % n;
            let mut nb = [usize::MAX; 4];
            if ix > 0 {
                nb[0] = at - 1;
            }
            if ix < n - 1 {
                nb[1] = at + 1;
            }
            if at >= n {
                nb[2] = at - n;
            }
            if at < nn - n {
                nb[3] = at + n;
            }
            for o in nb {
                if o == usize::MAX || !self.clearable[o] {
                    continue;
                }
                let d = dist[at] + 1.0 + self.tree_cost * self.trees[o] as f32;
                if d >= dist[o] {
                    continue;
                }
                dist[o] = d;
                from[o] = at as i32;
                q.push(d, o as i32);
            }
        }
        (from, firsts)
    }
    /// Fells the trees around every cell from each target back to the wide ground; returns the felled cells, then
    /// marks the wide ground again.
    fn open(&mut self, felled: &mut [i32]) -> usize {
        self.find_clearable();
        self.mark_wide();
        let group = self.targets();
        let (from, firsts) = self.search(&group);
        let n = self.n;
        let mut count = 0;
        for end in firsts {
            let mut c = end as i32;
            while c >= 0 {
                let (ix, iz) = (c as usize % n, c as usize / n);
                for z in iz.saturating_sub(1)..=(iz + 1).min(n - 1) {
                    for x in ix.saturating_sub(1)..=(ix + 1).min(n - 1) {
                        let o = z * n + x;
                        if self.block[o] == TREE {
                            self.block[o] = FREE;
                            felled[count] = o as i32;
                            count += 1;
                        }
                    }
                }
                c = from[c as usize];
            }
        }
        self.mark_wide();
        count
    }
}

/// Sum of `v` over the 3 × 3 block around each inner cell of an n × n grid (border cells: 0).
fn block_sums(n: usize, v: &[u8]) -> Vec<u8> {
    let mut out = vec![0; n * n];
    let mut col = vec![0u8; n];
    for iz in 1..n - 1 {
        let (a, b, c) = (&v[(iz - 1) * n..][..n], &v[iz * n..][..n], &v[(iz + 1) * n..][..n]);
        for (s, ((a, b), c)) in col.iter_mut().zip(a.iter().zip(b).zip(c)) {
            *s = a + b + c;
        }
        let row = &mut out[iz * n + 1..][..n - 2];
        for (s, w) in row.iter_mut().zip(col.windows(3)) {
            *s = w[0] + w[1] + w[2];
        }
    }
    out
}

/// openWidePaths over an n × n map: fells trees in `block` (codes as bastion3d CELL), writes `wide` (0 / 1) and the
/// felled cells into `felled` (room for n² entries); returns how many were felled.
#[unsafe(no_mangle)]
pub extern "C" fn wide_paths(
    n: usize,
    block: *mut u8,
    wide: *mut u8,
    felled: *mut i32,
    camp: usize,
    half: f64,
    inner: f64,
    outer: f64,
    side: f64,
    tree_cost: f32,
    pocket: i32,
) -> usize {
    let nn = n * n;
    // SAFETY: JS passes blocks of n² entries each from mem_alloc
    let (block, wide, felled) = unsafe {
        (
            std::slice::from_raw_parts_mut(block, nn),
            std::slice::from_raw_parts_mut(wide, nn),
            std::slice::from_raw_parts_mut(felled, nn),
        )
    };
    let mut w = Wide {
        n,
        block,
        wide,
        camp,
        half,
        band: [inner, outer, side],
        tree_cost,
        pocket,
        clearable: vec![false; nn],
        trees: Vec::new(),
    };
    w.open(felled)
}
