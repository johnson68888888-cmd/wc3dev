//! Each bit hides one cell for a family of shots. Store proofs for a bounded set of recent
//! origins. A reusable slot is only a hint: a different shooter may occupy it on the next tick.
use super::{DIAGONAL, Overlap, PAD, Shot};

// Accommodate a moving shooter over the next tick without hiding a ray outside the proof.
const MARGIN: f64 = 0.18;
pub(super) const DRIFT: f64 = 0.09;
const SIZE: usize = u32::BITS as usize;

#[derive(Default, Clone)]
pub(super) struct Cover {
    x: f64,
    z: f64,
    origin: [usize; 2],
    opaque: [u8; 2],
    step: f64,
    near: f64,
    tested: [u32; SIZE],
    hidden: [u32; SIZE],
    radius: f64,
}

// Packed occupancy for the current snapshot. One body displaced by an explosion must only
// reopen its own tile. Keep the static proof around for the next tick.
pub(super) struct Tiles {
    live: Vec<u32>,
    drift: Vec<u32>,
}

impl Tiles {
    pub(super) fn new(grid: &Overlap) -> Self {
        let n = (grid.cols * grid.rows).div_ceil(SIZE) + 1;
        Self {
            live: vec![0; n],
            drift: vec![0; n],
        }
    }

    #[inline]
    pub(super) fn window(&self, key: usize, width: usize) -> (u32, u32) {
        let bits = |v: &[u32]| {
            let i = key / SIZE;
            let word = v[i] as u64 | ((v[i + 1] as u64) << SIZE);
            (word >> (key % SIZE)) as u32
        };
        (bits(&self.live) & (u32::MAX >> (SIZE - width)), bits(&self.drift))
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn sight_track(s: &mut super::Sight, grid: &Overlap) {
    s.data.tiles.live.fill(0);
    s.data.tiles.drift.fill(0);
    for q in 0..grid.start[grid.cols * grid.rows] as usize {
        let i = grid.list[q] as usize;
        if s.data.radius[i] >= 0. {
            let key = grid.keys[i];
            let bit = 1 << (key % SIZE);
            s.data.tiles.live[key / SIZE] |= bit;
            // qx/qz may already hold overlap queries. sx/sz remain indexed positions.
            let dx = s.data.x[i] as f64 - grid.sx[q];
            let dz = s.data.z[i] as f64 - grid.sz[q];
            if dx * dx + dz * dz > DRIFT * DRIFT {
                s.data.tiles.drift[key / SIZE] |= bit;
            }
        }
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn sight_moved(s: &mut super::Sight, grid: &Overlap, i: usize) {
    // Repeated knockback is common. The cached shadow proves every ray inside a disc about the
    // original cell centre. Only reopen the cell once a target actually leaves that disc.
    let key = grid.keys[i];
    let bit = 1 << (key % SIZE);
    s.data.tiles.live[key / SIZE] |= bit;
    let x = grid.min[0] + ((key % grid.cols) as f64 + 0.5) * grid.cell;
    let z = grid.min[1] + ((key / grid.cols) as f64 + 0.5) * grid.cell;
    let dx = s.data.x[i] as f64 - x;
    let dz = s.data.z[i] as f64 - z;
    let r = grid.cell * std::f64::consts::FRAC_1_SQRT_2 + DRIFT - PAD;
    if dx * dx + dz * dz > r * r {
        s.data.tiles.drift[key / SIZE] |= bit;
    }
}

// A wall or tree changing on one flank must not flush every volley on the map.
// A failed proof is always safe to keep: the individual rays still read the current mask.
pub(super) fn invalidate(s: &mut super::Sight) {
    let (mut x0, mut x1, mut z0, mut z1) = (s.n, 0, s.n, 0);
    for (i, (before, now)) in s
        .previous
        .chunks_exact_mut(s.n)
        .zip(s.mask.chunks_exact(s.n))
        .enumerate()
    {
        if before == now {
            continue;
        }
        z0 = z0.min(i);
        z1 = i;
        for j in 0..s.n {
            if before[j] != now[j] {
                x0 = x0.min(j);
                x1 = x1.max(j);
            }
        }
        before.copy_from_slice(now);
    }
    let half = s.n as f64 * 0.5;
    for c in &mut s.data.cover {
        let (x, z, r) = (c.x + half, c.z + half, c.radius);
        if r > 0. && x + r >= x0 as f64 && x - r <= (x1 + 1) as f64 && z + r >= z0 as f64 && z - r <= (z1 + 1) as f64 {
            c.clear();
        }
    }
}

impl Cover {
    fn clear(&mut self) {
        self.radius = 0.;
        self.tested.fill(0);
        self.hidden.fill(0);
    }
    #[inline]
    pub(super) fn shadows(&self, row: usize, col: usize) -> u32 {
        self.hidden[row - self.origin[1]] >> (col - self.origin[0])
    }

    pub(super) fn prepare(&mut self, shot: &Shot, x: (usize, usize), z: (usize, usize)) -> bool {
        if x.1 - x.0 >= SIZE || z.1 - z.0 >= SIZE {
            return false;
        }
        let origin = [
            x.0.saturating_sub((SIZE - 1 - (x.1 - x.0)) / 2),
            z.0.saturating_sub((SIZE - 1 - (z.1 - z.0)) / 2),
        ];
        let delta = (self.x - shot.x).powi(2) + (self.z - shot.z).powi(2);
        if delta > MARGIN * MARGIN
            || x.0 < self.origin[0]
            || x.1 >= self.origin[0] + SIZE
            || z.0 < self.origin[1]
            || z.1 >= self.origin[1] + SIZE
            || self.opaque != shot.opaque
            || self.step != shot.step
            || self.near != shot.near
        {
            self.x = shot.x;
            self.z = shot.z;
            self.origin = origin;
            self.opaque = shot.opaque;
            self.step = shot.step;
            self.near = shot.near;
            self.clear();
        }
        true
    }

    /// Count consecutive proven shadows, starting at a nonempty cell. Never cache a range cutoff.
    #[inline]
    pub(super) fn skip(&mut self, shot: &Shot, grid: &Overlap, row: usize, col: usize) -> usize {
        let z = row - self.origin[1];
        let x = col - self.origin[0];
        let bit = 1 << x;
        if self.tested[z] & bit == 0 {
            self.tested[z] |= bit;
            if shot.hidden(grid, row, col..=col, Some(self)) {
                self.hidden[z] |= bit;
            }
        }
        (self.hidden[z] >> x).trailing_ones() as usize
    }
}

impl Shot<'_> {
    // A disc bounds the displaced targets relative to a moving shooter. At fixed distance t, the
    // sample can move sideways by t*sin(angle) and inward by t*(1-cos(angle)). Leave one full cell
    // diagonal to the goal, which the exact ray intentionally ignores.
    pub(super) fn hidden(
        &self,
        grid: &Overlap,
        row: usize,
        span: std::ops::RangeInclusive<usize>,
        cover: Option<&mut Cover>,
    ) -> bool {
        let (l, r) = span.into_inner();
        if l == 0 || row == 0 || r + 1 == grid.cols || row + 1 == grid.rows {
            return false; // off-grid points also live in the outer cells
        }
        let (x, z, margin, shift) = match cover.as_deref() {
            Some(c) => (c.x, c.z, MARGIN, DRIFT),
            None => (self.x, self.z, 0., self.shift),
        };
        let hw = (r + 1 - l) as f64 * grid.cell * 0.5;
        let dx = grid.min[0] + l as f64 * grid.cell + hw - x;
        let dz = grid.min[1] + (row as f64 + 0.5) * grid.cell - z;
        let radius = (hw * hw + grid.cell * grid.cell * 0.25).sqrt();
        let d = (dx * dx + dz * dz).sqrt();
        if cover.is_none() && (d - radius - PAD).max(0.0).powi(2) > self.range2 {
            return true;
        }
        let extent = radius + shift + margin;
        let end = d - extent - DIAGONAL;
        if end <= self.near {
            return false;
        }
        let sine = extent / d;
        let inward = sine * sine / (1.0 + (1.0 - sine * sine).sqrt());
        let px = (sine * dz.abs() + inward * dx.abs()) / d;
        let pz = (sine * dx.abs() + inward * dz.abs()) / d;
        let end = end.min(1.8 / sine); // wider footprints rarely fit behind one obstacle
        let half = self.n as f64 * 0.5;
        let mut t = self.near;
        let origin_x = x + half;
        let origin_z = z + half;
        let u = dx / d;
        let v = dz / d;
        while t < end {
            if self.covered(
                origin_x + t * u,
                origin_z + t * v,
                t * px + PAD + margin,
                t * pz + PAD + margin,
            ) {
                if let Some(c) = cover {
                    // Bound the sample rectangle about the cached origin, including shooter motion.
                    let span = (u.abs() + px).max(v.abs() + pz);
                    c.radius = c.radius.max(t * span + margin + 2. * PAD);
                }
                return true;
            }
            t += self.step;
        }
        false
    }
}
