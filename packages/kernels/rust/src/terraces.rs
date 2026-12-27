//! Three elevation bands on a square grid. Square erosion and dilation use one bit per cell. A row's
//! unused bits are always zero: the outside of the grid must not seed either operation.
const BITS: usize = u64::BITS as usize;

struct Mask {
    n: usize,
    stride: usize,
    last: u64,
    words: Vec<u64>,
}

impl Mask {
    fn make(n: usize, input: &[u8], set: impl Fn(u8) -> bool) -> Self {
        let stride = n.div_ceil(BITS);
        let mut words = Vec::with_capacity(n * stride);
        for row in input.chunks_exact(n) {
            for chunk in row.chunks(BITS) {
                let mut word = 0;
                for (i, &v) in chunk.iter().enumerate() {
                    word |= u64::from(set(v)) << i;
                }
                words.push(word);
            }
        }
        Self {
            n,
            stride,
            last: u64::MAX >> (stride * BITS - n),
            words,
        }
    }

    fn intersect(&mut self, other: &Self) {
        for (word, filter) in self.words.iter_mut().zip(&other.words) {
            *word &= *filter;
        }
    }

    fn invert(&mut self) {
        for row in self.words.chunks_exact_mut(self.stride) {
            for word in &mut *row {
                *word = !*word;
            }
            row[self.stride - 1] &= self.last;
        }
    }

    /// Every cell with a set neighbour within Chebyshev radius r. First cover the row (carry into
    /// adjacent words), then OR the rows above and below. The caller supplies a radius smaller than 64.
    fn expand(&mut self, r: usize, tmp: &mut [u64]) {
        let w = self.stride;
        for (src, dst) in self.words.chunks_exact(w).zip(tmp.chunks_exact_mut(w)) {
            for (x, &v) in src.iter().enumerate() {
                let left = if x == 0 { 0 } else { src[x - 1] };
                let right = if x + 1 == w { 0 } else { src[x + 1] };
                let mut out = v;
                for s in 1..=r {
                    out |= (v << s) | (v >> s) | (left >> (BITS - s)) | (right << (BITS - s));
                }
                dst[x] = out;
            }
            dst[w - 1] &= self.last;
        }
        for (z, dst) in self.words.chunks_exact_mut(w).enumerate() {
            dst.fill(0);
            let rows = &tmp[z.saturating_sub(r) * w..(z + 1 + r).min(self.n) * w];
            for src in rows.chunks_exact(w) {
                for (word, other) in dst.iter_mut().zip(src) {
                    *word |= *other;
                }
            }
        }
    }

    fn erode(&mut self, r: usize, tmp: &mut [u64]) {
        self.invert();
        self.expand(r, tmp);
        self.invert();
    }

    fn open(&mut self, r: usize, tmp: &mut [u64]) {
        self.erode(r, tmp);
        self.expand(r, tmp);
    }

    fn fill(&self, levels: &mut [u8]) {
        for (z, row) in levels.chunks_exact_mut(self.n).enumerate() {
            for (x, v) in row.iter_mut().enumerate() {
                *v = self.bit(x, z);
            }
        }
    }

    fn bit(&self, x: usize, z: usize) -> u8 {
        ((self.words[z * self.stride + x / BITS] >> (x % BITS)) & 1) as u8
    }
}

fn common(sum: u16, own: u8) -> u8 {
    let count = |k: u8| (sum >> (4 * k)) & 15;
    let mut best = own;
    for k in 0..3 {
        if count(k) > count(best) {
            best = k;
        }
    }
    best
}

/// Sum one nibble per level in the clipped 3x3 neighbourhood, keeping the centre in a tie.
fn majority(n: usize, levels: &mut [u8]) {
    let bits: Vec<u16> = levels.iter().map(|v| 1 << (v * 4)).collect();
    let mut cols = vec![0; n + 2];
    for (z, row) in levels.chunks_exact_mut(n).enumerate() {
        for x in 0..n {
            let i = z * n + x;
            let above = if z == 0 { 0 } else { bits[i - n] };
            let below = if z + 1 == n { 0 } else { bits[i + n] };
            cols[x + 1] = bits[i] + above + below;
        }
        for (x, v) in row.iter_mut().enumerate() {
            *v = common(cols[x] + cols[x + 1] + cols[x + 2], *v);
        }
    }
}

fn adjacent(n: usize, c: usize, mut visit: impl FnMut(usize)) {
    if !c.is_multiple_of(n) {
        visit(c - 1);
    }
    if !(c + 1).is_multiple_of(n) {
        visit(c + 1);
    }
    if c >= n {
        visit(c - n);
    }
    if c + n < n * n {
        visit(c + n);
    }
}

/// All small 4-connected patches vote on their shared edges before any of them changes level.
fn merge(n: usize, levels: &mut [u8], min_area: usize) -> bool {
    let mut visited = vec![false; levels.len()];
    let mut next = levels.to_vec();
    let mut queue = Vec::with_capacity(n);
    let mut changed = false;
    for start in 0..levels.len() {
        if visited[start] {
            continue;
        }
        let level = levels[start];
        visited[start] = true;
        queue.clear();
        queue.push(start);
        let mut votes = [0; 3];
        let mut i = 0;
        while i < queue.len() {
            let c = queue[i];
            i += 1;
            adjacent(n, c, |j| {
                if levels[j] != level {
                    votes[levels[j] as usize] += 1;
                } else if !visited[j] {
                    visited[j] = true;
                    queue.push(j);
                }
            });
        }
        let to = (0..3).rev().max_by_key(|&j| votes[j]).unwrap();
        if queue.len() < min_area && votes[to] != 0 {
            changed = true;
            for &c in &queue {
                next[c] = to as u8;
            }
        }
    }
    if changed {
        levels.copy_from_slice(&next);
    }
    changed
}

/// Level and exclusion arrays of three-tier terrain are adjacent n²-byte blocks from mem_alloc. Radii are in cells.
#[unsafe(no_mangle)]
pub extern "C" fn terraces(
    n: usize,
    base: *mut u8,
    close: usize,
    open: usize,
    inset: usize,
    top_open: usize,
    min_area: usize,
    passes: usize,
) {
    // SAFETY: the public wrapper checks the input lengths before allocating both arrays together.
    let (levels, forbid) = unsafe { std::slice::from_raw_parts_mut(base, n * n * 2) }.split_at_mut(n * n);
    let mut hi = Mask::make(n, levels, |v| v >= 1);
    let mut top = Mask::make(n, levels, |v| v == 2);
    let allowed = Mask::make(n, forbid, |v| v == 0);
    let mut tmp = vec![0; hi.words.len()];
    if close != 0 {
        hi.expand(close, &mut tmp);
        hi.intersect(&allowed);
        hi.erode(close, &mut tmp);
    }
    hi.open(open, &mut tmp);
    hi.fill(levels);
    hi.erode(inset, &mut tmp);
    top.intersect(&hi);
    top.open(top_open, &mut tmp);
    for (z, row) in levels.chunks_exact_mut(n).enumerate() {
        for (x, v) in row.iter_mut().enumerate() {
            *v = if allowed.bit(x, z) == 0 {
                0
            } else if top.bit(x, z) != 0 {
                2
            } else {
                *v
            };
        }
    }
    majority(n, levels);
    for _ in 0..passes {
        if !merge(n, levels, min_area) {
            break;
        }
    }
    for (v, &blocked) in levels.iter_mut().zip(forbid.iter()) {
        if blocked != 0 {
            *v = 0;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn masks_cross_word_edges_without_wrapping_or_filling_the_padding() {
        for n in [1, 7, 63, 64, 65, 144] {
            let mut input = vec![0; n * n];
            let x0 = 63.min(n - 1);
            let z0 = n / 2;
            input[z0 * n + x0] = 1;
            let mut mask = Mask::make(n, &input, |v| v != 0);
            let mut tmp = vec![0; mask.words.len()];
            mask.expand(4, &mut tmp);
            for z in 0..n {
                for x in 0..n {
                    assert_eq!(mask.bit(x, z), u8::from(x.abs_diff(x0) <= 4 && z.abs_diff(z0) <= 4));
                }
            }
            mask.invert();
            mask.invert();
            assert_eq!(mask.words[mask.stride - 1] & !mask.last, 0);
        }
    }

    #[test]
    fn ties_keep_the_centre_and_small_patches_vote_simultaneously() {
        assert_eq!(common(0x333, 2), 2);
        assert_eq!(common(0x441, 0), 1);
        let mut levels = [1, 2, 2, 1];
        assert!(merge(2, &mut levels, 2));
        assert_eq!(levels, [2, 1, 1, 2]);
        assert!(!merge(2, &mut levels, 1));
    }
}
