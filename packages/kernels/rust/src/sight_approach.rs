//! Surface range and a square foot probe for a melee charge. Probe samples depend on the full target distance.
use super::{Best, Overlap, PAD, Shot, Sight};

struct Footing<'a> {
    gates: &'a [u8],
    pass: u8,
    width: f64,
}

impl Footing<'_> {
    #[inline(always)]
    fn blocked(&self, s: &Shot, i: usize) -> bool {
        s.mask[i] != 0 && (self.pass == 0 || self.gates[i] != self.pass)
    }

    // The envelope of blocked samples for a square mover is wider than the obstacle itself.
    // For r < half a cell every centre in it places at least one of its four corners in this cell.
    #[inline(always)]
    fn tile(&self, s: &mut Shot, x: f64, z: f64, k: f64) -> bool {
        let h = s.n as f64 * 0.5;
        let r = self.width;
        let left = x - r + h;
        let top = z - r + h;
        let right = x + r + h;
        let bottom = z + r + h;
        if left < 0. || top < 0. || right >= s.n as f64 || bottom >= s.n as f64 {
            return false;
        }
        let (a, b) = (left as usize, right as usize);
        let (c, d) = (top as usize * s.n, bottom as usize * s.n);
        let (col, row) = if self.blocked(s, d + b) {
            (right, bottom)
        } else if self.blocked(s, d + a) {
            (left, bottom)
        } else if self.blocked(s, c + b) {
            (right, top)
        } else if self.blocked(s, c + a) {
            (left, top)
        } else {
            return true;
        };
        if r < 0.5 - PAD {
            let x0 = col.floor() - h - s.x;
            let z0 = row.floor() - h - s.z;
            s.shadow = [
                k,
                (x0 - r + PAD) / k,
                (x0 + 1. + r - PAD) / k,
                (z0 - r + PAD) / k,
                (z0 + 1. + r - PAD) / k,
            ];
        }
        false
    }

    // Subdivide evenly to match the movement probe. Endpoints on grid lines must round the same way.
    fn clear(&self, s: &mut Shot, x: f64, z: f64, radius: f64) -> bool {
        let dx = x - s.x;
        let dz = z - s.z;
        let d = (dx * dx + dz * dz).sqrt();
        if d <= s.near + radius + PAD {
            return true;
        }
        let count = (d / s.step).ceil();
        if count > 1.0e6 {
            return true;
        }
        // A different ray may only reuse sample k when it has that many steps and both
        // displacements per step put the square inside the proven interval at exactly k.
        let [at, x0, x1, z0, z1] = s.shadow;
        if count >= at && dx > x0 * count && dx < x1 * count && dz > z0 * count && dz < z1 * count {
            return false;
        }
        for k in 1..=count as usize {
            let t = k as f64 / count;
            let x = s.x + dx * t;
            let z = s.z + dz * t;
            if !self.tile(s, x, z, k as f64) {
                return false;
            }
        }
        true
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn sight_approach(
    s: &mut Sight,
    grid: &Overlap,
    x: f64,
    z: f64,
    range: f64,
    wide: f64,
    reach: f64,
    probe: f64,
    width: f64,
    pass: u8,
    tracked: u8,
) -> i32 {
    let bound = range + wide + PAD;
    if !(range >= 0. && wide >= 0. && reach >= 0. && probe > 0. && width >= 0.)
        || s.n == 0
        || !x.is_finite()
        || !z.is_finite()
        || !bound.is_finite()
    {
        return -2;
    }
    let mut path = Shot {
        n: s.n,
        mask: &s.land,
        opaque: [0; 2],
        x,
        z,
        shift: 0.,
        near: reach,
        step: probe,
        range2: bound * bound,
        surface: f64::INFINITY,
        shadow: [f64::INFINITY; 5],
    };
    let best = Best {
        distance: range,
        far: f64::INFINITY,
        bound,
        wide,
        position: usize::MAX,
    };
    let foot = Footing {
        gates: &s.gates,
        pass,
        width,
    };
    path.nearest(grid, &mut s.data, -1, tracked != 0, best, |s, x, z, r| {
        foot.clear(s, x, z, r)
    })
}
