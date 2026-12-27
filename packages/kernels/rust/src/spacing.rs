//! Sequential contact resolution. A later point sees earlier slides in the same tick. Always sum
//! in slot order, even when edits changed the order of a cell's linked list.
const NIL: u32 = u32::MAX;

#[derive(Clone, Copy, Default)]
#[repr(C)]
struct Disc {
    x: f64,
    z: f64,
    radius: f64,
    class: f64,
}

pub struct Spacing {
    width: usize,
    scale: f64,
    classes: usize,
    head: Vec<u32>,
    next: Vec<u32>,
    cell: Vec<usize>,
    disc: Vec<Disc>,
    share: Vec<f64>,
    hits: Vec<usize>,
    result: [f64; 2],
    n: usize,
}

impl Spacing {
    fn axis(&self, x: f64) -> usize {
        ((x * self.scale + (self.width / 2) as f64) as usize).min(self.width - 1)
    }
    fn key(&self, d: Disc) -> usize {
        self.axis(d.x) + self.axis(d.z) * self.width
    }
    fn link(&mut self, i: usize, key: usize) {
        self.cell[i] = key;
        self.next[i] = self.head[key];
        self.head[key] = i as u32;
    }
    fn reset(&mut self, n: usize) {
        for &key in &self.cell[..self.n] {
            self.head[key] = NIL;
        }
        self.n = n;
        for i in (0..n).rev() {
            self.link(i, self.key(self.disc[i]));
        }
    }
    fn moved(&mut self, i: usize, d: Disc) {
        let key = self.key(d);
        self.disc[i] = d;
        if self.cell[i] == key {
            return;
        }
        // Only walk the old list on cell crossings.
        let head = &mut self.head[self.cell[i]];
        if *head == i as u32 {
            *head = self.next[i];
        } else {
            let mut prev = *head as usize;
            while self.next[prev] != i as u32 {
                prev = self.next[prev] as usize;
            }
            self.next[prev] = self.next[i];
        }
        self.link(i, key);
    }
    fn resolve(&mut self, i: usize, d: Disc, range: f64, min_sq: f64) {
        let (x, z) = (d.x, d.z);
        let (left, right) = (self.axis(x - range), self.axis(x + range));
        let rr = range * range;
        // Each slot is visited at most once. Overwrite misses instead of branching on every disc.
        let mut n = 0;
        for row in self.axis(z - range)..=self.axis(z + range) {
            let start = row * self.width;
            for key in start + left..=start + right {
                let mut k = self.head[key];
                while k != NIL {
                    let j = k as usize;
                    let b = self.disc[j];
                    let (dx, dz) = (x - b.x, z - b.z);
                    let dd = dx * dx + dz * dz;
                    self.hits[n] = j;
                    n += usize::from((j != i) & (b.radius >= 0.) & (dd < rr) & (dd > min_sq));
                    k = self.next[j];
                }
            }
        }
        let hits = &mut self.hits[..n];
        hits.sort_unstable();
        let start = d.class as usize * self.classes;
        let (mut px, mut pz) = (0.0, 0.0);
        for &j in hits.iter() {
            let b = self.disc[j];
            let (dx, dz) = (x - b.x, z - b.z);
            let dist = (dx * dx + dz * dz).sqrt();
            let gap = d.radius + b.radius;
            if dist >= gap {
                continue;
            }
            let p = ((gap - dist) / dist) * self.share[start + b.class as usize];
            px += dx * p;
            pz += dz * p;
        }
        self.result = [px, pz];
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn spacing_new(width: usize, cell: f64, cap: usize, classes: usize) -> *mut Spacing {
    Box::into_raw(Box::new(Spacing {
        width,
        scale: 1.0 / cell,
        classes,
        head: vec![NIL; width * width],
        next: vec![NIL; cap],
        cell: vec![0; cap],
        disc: vec![Disc::default(); cap],
        share: vec![0.0; classes * classes],
        hits: vec![0; cap],
        result: [0.0; 2],
        n: 0,
    }))
}

#[unsafe(no_mangle)]
pub extern "C" fn spacing_free(s: *mut Spacing) {
    // SAFETY: one free per pointer returned by spacing_new.
    drop(unsafe { Box::from_raw(s) });
}

#[unsafe(no_mangle)]
pub extern "C" fn spacing_buffer(s: &Spacing, which: usize) -> *const f64 {
    match which {
        0 => s.disc.as_ptr().cast(),
        1 => s.share.as_ptr(),
        _ => s.result.as_ptr(),
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn spacing_index(s: &mut Spacing, n: usize) {
    s.reset(n);
}

#[unsafe(no_mangle)]
pub extern "C" fn spacing_move(s: &mut Spacing, i: usize, x: f64, z: f64, radius: f64, class: f64) {
    if i < s.n {
        s.moved(i, Disc { x, z, radius, class });
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn spacing_push(
    s: &mut Spacing,
    i: usize,
    x: f64,
    z: f64,
    radius: f64,
    class: f64,
    range: f64,
    min_sq: f64,
) {
    s.resolve(i, Disc { x, z, radius, class }, range, min_sq);
}
