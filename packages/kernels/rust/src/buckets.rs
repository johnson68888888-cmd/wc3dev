//! Monotone bucket queue (Dial's algorithm), entry for entry the one in @wc3dev/core createBucketQueue: buckets are
//! LIFO lists in a power-of-two ring, so callers that break ties by pop order get the same results as the TypeScript.

/// Bucket queue popped in order of floor(key); unordered inside a bucket.
pub struct Buckets {
    head: Vec<i32>,
    key: Vec<f32>,
    val: Vec<i32>,
    link: Vec<i32>,
    cur: i64,
    pub size: usize,
}

impl Buckets {
    pub fn new(span: usize, cap: usize) -> Self {
        Buckets {
            head: vec![-1; ring(span)],
            key: Vec::with_capacity(cap),
            val: Vec::with_capacity(cap),
            link: Vec::with_capacity(cap),
            cur: 0,
            size: 0,
        }
    }
    pub fn clear(&mut self) {
        if self.size != 0 {
            self.head.fill(-1);
        }
        self.key.clear();
        self.val.clear();
        self.link.clear();
        self.size = 0;
    }
    /// Merge a sorted list of outside seeds without growing a bucket ring to the most distant seed.
    /// Drain all earlier buckets before pushing k. The caller never offers a key below the last pop.
    pub fn has_before(&mut self, k: f32) -> bool {
        if self.size == 0 {
            return false;
        }
        let stop = k as i64;
        let mask = self.head.len() - 1;
        while self.cur < stop && self.head[(self.cur as usize) & mask] < 0 {
            self.cur += 1;
        }
        self.cur < stop
    }

    #[inline(always)]
    pub fn push(&mut self, k: f32, v: i32) {
        let b = k as i64; // k ≥ 0: truncation is floor
        if self.size == 0 {
            self.cur = b;
        }
        if b - self.cur > self.head.len() as i64 - 1 {
            self.widen((b - self.cur) as usize);
        }
        let s = (b & (self.head.len() as i64 - 1)) as usize;
        let e = self.key.len() as i32;
        if self.key.len() == self.key.capacity() {
            self.reserve();
        }
        // SAFETY: capacity checked above; s < head.len() by the mask
        unsafe {
            let h = self.head.get_unchecked_mut(s);
            let l = *h;
            *h = e;
            let n = self.key.len();
            self.key.as_mut_ptr().add(n).write(k);
            self.val.as_mut_ptr().add(n).write(v);
            self.link.as_mut_ptr().add(n).write(l);
            self.key.set_len(n + 1);
            self.val.set_len(n + 1);
            self.link.set_len(n + 1);
        }
        self.size += 1;
    }
    #[cold]
    fn reserve(&mut self) {
        let more = self.key.capacity().max(64);
        self.key.reserve(more);
        self.val.reserve(more);
        self.link.reserve(more);
    }
    #[inline(always)]
    pub fn pop(&mut self) -> (f32, i32) {
        let mask = self.head.len() as i64 - 1;
        // SAFETY: indices are masked into head; e came from push, so it is below len
        unsafe {
            while *self.head.get_unchecked((self.cur & mask) as usize) < 0 {
                self.cur += 1;
            }
            let s = (self.cur & mask) as usize;
            let e = *self.head.get_unchecked(s) as usize;
            *self.head.get_unchecked_mut(s) = *self.link.get_unchecked(e);
            self.size -= 1;
            (*self.key.get_unchecked(e), *self.val.get_unchecked(e))
        }
    }
    fn widen(&mut self, span: usize) {
        let len = ring(span * 2);
        let old = std::mem::replace(&mut self.head, vec![-1; len]);
        let mask = len as i64 - 1;
        for mut e0 in old {
            while e0 >= 0 {
                let e = e0 as usize;
                e0 = self.link[e];
                let s = ((self.key[e].floor() as i64) & mask) as usize;
                self.link[e] = self.head[s];
                self.head[s] = e as i32;
            }
        }
    }
}

/// Smallest power of two above span (at least 2): whole-number keys up to span apart never share a slot.
fn ring(span: usize) -> usize {
    (span.max(1) + 1).next_power_of_two()
}

#[cfg(test)]
mod tests {
    use super::Buckets;

    #[test]
    fn pops_in_key_order_across_a_widened_ring() {
        let mut q = Buckets::new(2, 4);
        // monotone use: the first key is the smallest
        for (k, v) in [(0.2, 1), (5.5, 2), (40.0, 3), (3.1, 4), (0.9, 5)] {
            q.push(k, v);
        }
        let mut keys = Vec::new();
        while q.size > 0 {
            keys.push(q.pop().0);
        }
        assert_eq!(keys.len(), 5);
        assert!(keys.windows(2).all(|w| w[0].floor() <= w[1].floor()));
    }
}
