//! Broad phase for a volley into a dense crowd. Visit entries in spatial-hash order. The range is measured
//! to the indexed positions, but an occluder must stop the ray to the current position. Uncertain points
//! continue through the caller's exact targeting rules. All distances are in units of the mask's cell width.
use super::Overlap;
#[path = "sight_cover.rs"]
mod cover;
#[path = "sight_nearest.rs"]
mod nearest;
#[path = "sight_scan.rs"]
mod scan;
// One cache per shooter slot avoids evicting the previous soldier's proof each turn in a full army.
const SLOTS: usize = 16_384;

const PAD: f64 = 1.0e-7;
const DIAGONAL: f64 = std::f64::consts::SQRT_2 + PAD;

pub struct Sight {
    n: usize,
    mask: Vec<u8>,
    previous: Vec<u8>,
    land: Vec<u8>,
    gates: Vec<u8>,
    data: Target,
}
struct Target {
    cover: Vec<cover::Cover>,
    tiles: cover::Tiles,
    x: Vec<f32>,
    z: Vec<f32>,
    hits: Vec<u32>,
    radius: Vec<f64>,
}

struct Shot<'a> {
    n: usize,
    mask: &'a [u8],
    opaque: [u8; 2],
    x: f64,
    z: f64,
    shift: f64,
    step: f64,
    near: f64,
    range2: f64,
    surface: f64,
    shadow: [f64; 5],
}

impl Shot<'_> {
    // The closest point of a row bounds its horizontal arc. The two border rows can
    // contain positions clamped from outside the grid, so keep their full span.
    #[inline(always)]
    fn chord(&self, grid: &Overlap, row: usize, radius: f64) -> (usize, usize) {
        let z = (grid.min[1] + (row as f64 + 0.5) * grid.cell - self.z).abs();
        let d = (z - grid.cell * 0.5 - PAD).max(0.);
        let half = if d > 0. && row > 0 && row + 1 < grid.rows {
            ((radius * radius - d * d).max(0.).sqrt() + PAD).min(radius)
        } else {
            radius
        };
        grid.span(self.x, half, grid.min[0], grid.cols)
    }

    #[inline(always)]
    fn blocked(&self, c: usize) -> bool {
        let id = self.mask[c];
        id == self.opaque[0] || id == self.opaque[1]
    }

    // A single sample shared by every possible ray is enough. Require the entire footprint to be opaque.
    fn covered(&self, x: f64, z: f64, px: f64, pz: f64) -> bool {
        // Most footprints are clear. Test the centre before computing the entire rectangle.
        if !(x >= 0.
            && z >= 0.
            && x < self.n as f64
            && z < self.n as f64
            && self.blocked(z as usize * self.n + x as usize))
        {
            return false;
        }
        let left = x - px;
        let top = z - pz;
        let right = (x + px) as usize;
        let bottom = (z + pz) as usize;
        if left < 0.0 || top < 0.0 || right >= self.n || bottom >= self.n {
            return false;
        }
        // Opaque opposite corners reject partial cover early. For a 2×2 footprint the
        // other diagonal completes the rectangle, including single rows or columns.
        let a = top as usize * self.n;
        let b = bottom * self.n;
        if !self.blocked(a + left as usize) || !self.blocked(b + right) {
            return false;
        }
        if right - (left as usize) <= 1 && bottom - (top as usize) <= 1 {
            return self.blocked(b + left as usize) && self.blocked(a + right);
        }
        for row in top as usize..=bottom {
            for c in row * self.n + left as usize..=row * self.n + right {
                if !self.blocked(c) {
                    return false;
                }
            }
        }
        true
    }

    // A following ray sampling the same cell at the same distance cannot pass it, unless it is the goal.
    #[inline(always)]
    fn visible(&mut self, x: f64, z: f64) -> bool {
        let dx = x - self.x;
        let dz = z - self.z;
        let d = (dx * dx + dz * dz).sqrt();
        let [at, x0, x1, z0, z1] = self.shadow;
        if d > at && dx > x0 * d && dx < x1 * d && dz > z0 * d && dz < z1 * d {
            return false;
        }
        let half = self.n as f64 * 0.5;
        let edge = half - PAD;
        // A segment between two interior points remains within the mask, including rounding
        // at sample boundaries. Leave points on its outer seam to the caller's precise ray.
        if !(self.x.abs().max(self.z.abs()) < edge && x.abs().max(z.abs()) < edge) {
            return true;
        }
        let goal = (self.z + dz + half) as usize * self.n + (self.x + dx + half) as usize;
        let mut t = self.near;
        while t < d {
            let ix = (self.x + dx * (t / d) + half) as usize;
            let iz = (self.z + dz * (t / d) + half) as usize;
            let cell = iz * self.n + ix;
            if cell != goal && self.blocked(cell) {
                let left = ix as f64 - half - self.x;
                let top = iz as f64 - half - self.z;
                self.shadow = [
                    t + DIAGONAL,
                    (left + PAD) / t,
                    (left + 1.0 - PAD) / t,
                    (top + PAD) / t,
                    (top + 1.0 - PAD) / t,
                ];
                return false;
            }
            t += self.step;
        }
        true
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn sight_new(n: usize, cap: usize, grid: &Overlap) -> *mut Sight {
    Box::into_raw(Box::new(Sight {
        n,
        mask: vec![0; n * n],
        previous: vec![0; n * n],
        land: vec![0; n * n],
        gates: vec![0; n * n],
        data: Target {
            cover: vec![cover::Cover::default(); SLOTS],
            tiles: cover::Tiles::new(grid),
            x: vec![0.0; cap],
            z: vec![0.0; cap],
            hits: vec![0; cap],
            radius: vec![0.; cap],
        },
    }))
}

#[unsafe(no_mangle)]
pub extern "C" fn sight_free(s: *mut Sight) {
    // SAFETY: the owner frees a sight field once, from sight_new.
    drop(unsafe { Box::from_raw(s) });
}

#[unsafe(no_mangle)]
pub extern "C" fn sight_buffer(s: &Sight, k: usize) -> *const u8 {
    match k {
        0 => s.mask.as_ptr(),
        1 => s.data.x.as_ptr().cast(),
        2 => s.data.z.as_ptr().cast(),
        4 => s.data.radius.as_ptr().cast(),
        5 => s.land.as_ptr(),
        6 => s.gates.as_ptr(),
        _ => s.data.hits.as_ptr().cast(),
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn sight_commit(s: &mut Sight) {
    if s.previous != s.mask {
        cover::invalidate(s);
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn sight_scan(
    s: &mut Sight,
    grid: &Overlap,
    x: f64,
    z: f64,
    r: f64,
    shift: f64,
    near: f64,
    step: f64,
    a: u8,
    b: u8,
    limit: usize,
    slot: i32,
    tracked: u8,
    surface: f64,
) -> i32 {
    if !(step > 0.0 && near >= step && r >= 0.0 && shift >= 0.0)
        || s.n == 0
        || !x.is_finite()
        || !z.is_finite()
        || !near.is_finite()
        || (r + shift) / step > 1.0e6
    {
        return -1;
    }
    let mut shot = Shot {
        n: s.n,
        mask: &s.mask,
        opaque: [a, b],
        x,
        z,
        shift,
        near,
        step,
        range2: r * r,
        surface: surface + PAD,
        shadow: [f64::INFINITY; 5],
    };
    let cur = &mut s.data;
    let end = limit.min(cur.hits.len());
    if tracked != 0 {
        shot.scan::<true>(grid, cur, slot, r, end)
    } else {
        shot.scan::<false>(grid, cur, slot, r, end)
    }
}
