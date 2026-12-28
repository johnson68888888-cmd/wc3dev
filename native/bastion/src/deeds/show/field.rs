//! What the water left on the ground, remembered where it happened: a window of world cells that dries.
pub const EDGE: i32 = 128;
pub const CELL: f32 = 0.32;
/// Seconds foam, damp and running water take to fall to a third.
pub const WATER: [f32; 3] = [0.8, 6.5, 2.];
/// The same for current, soot and melt.
pub const FIRE: [f32; 3] = [0.5, 5., 0.75];
pub struct Field {
    cells: Vec<[f32; 3]>,
    pub bytes: Vec<u8>,
    at: (i32, i32),
    pub alive: bool,
    pub fade: [f32; 3],
}
impl Default for Field {
    fn default() -> Self {
        let n = (EDGE * EDGE) as usize;
        Self { cells: vec![[0.; 3]; n], bytes: vec![0; n * 4], at: (0, 0), alive: false, fade: WATER }
    }
}
fn slot(x: i32, z: i32) -> usize {
    ((z & (EDGE - 1)) * EDGE + (x & (EDGE - 1))) as usize
}
impl Field {
    pub fn fading(fade: [f32; 3]) -> Self {
        Self { fade, ..Self::default() }
    }
    /// Ground entering the window starts dry. The rest keeps its place in the world.
    pub fn centre(&mut self, x: f32, z: f32) {
        let next = ((x / CELL).floor() as i32, (z / CELL).floor() as i32);
        if next == self.at {
            return;
        }
        let half = EDGE / 2;
        for iz in 0..EDGE {
            for ix in 0..EDGE {
                let wx = next.0 - half + (ix - (next.0 - half)).rem_euclid(EDGE);
                let wz = next.1 - half + (iz - (next.1 - half)).rem_euclid(EDGE);
                if wx < self.at.0 - half || wx >= self.at.0 + half || wz < self.at.1 - half || wz >= self.at.1 + half {
                    self.cells[slot(wx, wz)] = [0.; 3]
                }
            }
        }
        self.at = next
    }
    pub fn dry(&mut self, dt: f32) {
        if !self.alive {
            return;
        }
        let k = self.fade.map(|d| (-dt / d).exp());
        let mut top = 0f32;
        for c in &mut self.cells {
            for i in 0..3 {
                c[i] *= k[i];
                top = top.max(c[i])
            }
        }
        self.alive = top > 0.004;
    }
    pub fn pack(&mut self) {
        for (c, b) in self.cells.iter().zip(self.bytes.as_chunks_mut::<4>().0) {
            *b = [(c[0] * 255.) as u8, (c[1] * 255.) as u8, (c[2] * 255.) as u8, 0]
        }
    }
    #[allow(clippy::too_many_arguments)]
    pub fn ring(&mut self, x: f32, z: f32, r0: f32, r1: f32, foam: f32, film: f32, gain: f32) {
        self.mark(x, z, [r0, r1], [foam, (foam * 1.25).min(1.), film], gain)
    }
    /// Raises the three of every cell between the two radii `gain` of the way.
    pub fn mark(&mut self, x: f32, z: f32, [r0, r1]: [f32; 2], to: [f32; 3], gain: f32) {
        self.alive = true;
        let half = EDGE / 2 - 2;
        let span = |c: f32, mid: i32| {
            let a = ((c - r1) / CELL).floor() as i32;
            let b = ((c + r1) / CELL).ceil() as i32;
            a.max(mid - half)..=b.min(mid + half)
        };
        for iz in span(z, self.at.1) {
            for ix in span(x, self.at.0) {
                let (dx, dz) = ((ix as f32 + 0.5) * CELL - x, (iz as f32 + 0.5) * CELL - z);
                let d = dx * dx + dz * dz;
                if d > r1 * r1 || d < r0 * r0 {
                    continue;
                }
                let c = &mut self.cells[slot(ix, iz)];
                for (v, to) in c.iter_mut().zip(to) {
                    if to > *v {
                        *v += (to - *v) * gain
                    }
                }
            }
        }
    }
}
