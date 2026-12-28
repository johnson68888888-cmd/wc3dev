//! The web game's random numbers and simplex noise, digit for digit.
use crate::math::double;
pub struct Draw(u32);
impl Draw {
    pub fn new(seed: u32) -> Self {
        Self(seed)
    }
    /// From 0 up to 1.
    pub fn roll(&mut self) -> f64 {
        self.0 = self.0.wrapping_add(0x6d2b_79f5);
        let s = self.0;
        let mut t = (s ^ (s >> 15)).wrapping_mul(1 | s);
        t ^= t.wrapping_add((t ^ (t >> 7)).wrapping_mul(61 | t));
        f64::from(t ^ (t >> 14)) / 4294967296.
    }
    pub fn pick(&mut self, n: usize) -> usize {
        (self.roll() * n as f64) as usize
    }
}
const EDGES: [(f64, f64, f64); 12] = [
    (1., 1., 0.),
    (-1., 1., 0.),
    (1., -1., 0.),
    (-1., -1., 0.),
    (1., 0., 1.),
    (-1., 0., 1.),
    (1., 0., -1.),
    (-1., 0., -1.),
    (0., 1., 1.),
    (0., -1., 1.),
    (0., 1., -1.),
    (0., -1., -1.),
];
pub struct Noise([u8; 256]);
impl Noise {
    pub fn new() -> Self {
        let mut r = Draw::new(1337);
        let mut p: [u8; 256] = std::array::from_fn(|i| i as u8);
        for i in (1..256).rev() {
            p.swap(i, r.pick(i + 1))
        }
        Self(p)
    }
    fn simplex(&self, x: f64, y: f64, z: f64) -> f64 {
        const G: f64 = 1. / 6.;
        let s = (x + y + z) * (1. / 3.);
        let (i, j, k) = (double::floor(x + s), double::floor(y + s), double::floor(z + s));
        let t = (i + j + k) * G;
        let (x0, y0, z0) = (x - (i - t), y - (j - t), z - (k - t));
        let (a, b) = match (x0 >= y0, y0 >= z0, x0 >= z0) {
            (true, true, _) => ((1, 0, 0), (1, 1, 0)),
            (true, false, true) => ((1, 0, 0), (1, 0, 1)),
            (true, false, false) => ((0, 0, 1), (1, 0, 1)),
            (false, false, _) => ((0, 0, 1), (0, 1, 1)),
            (false, true, false) => ((0, 1, 0), (0, 1, 1)),
            (false, true, true) => ((0, 1, 0), (1, 1, 0)),
        };
        let (ii, jj, kk) = (i as i64 as u8, j as i64 as u8, k as i64 as u8);
        let p = |v: u8| self.0[v as usize];
        let mut sum = 0.;
        for (m, (di, dj, dk)) in [(0, 0, 0), a, b, (1, 1, 1)].into_iter().enumerate() {
            let shift = m as f64 * G;
            let (u, v, w) = (x0 - f64::from(di) + shift, y0 - f64::from(dj) + shift, z0 - f64::from(dk) + shift);
            let t = 0.6 - u * u - v * v - w * w;
            if t < 0. {
                continue;
            }
            let lift = |a: u8, d: u8, q: u8| p(a.wrapping_add(d).wrapping_add(q));
            let (ex, ey, ez) = EDGES[(lift(ii, di, lift(jj, dj, p(kk.wrapping_add(dk)))) % 12) as usize];
            let t = t * t;
            sum += t * t * (ex * u + ey * v + ez * w)
        }
        32. * sum
    }
    pub fn layers(&self, x: f64, y: f64, z: f64, octaves: u32) -> f64 {
        let (mut a, mut f, mut s) = (0.5, 1., 0.);
        for _ in 0..octaves {
            s += a * self.simplex(x * f, y * f, z * f);
            f *= 2.03;
            a *= 0.5
        }
        s
    }
    /// The layers over every cell centre of an n by n map, moved by (ox, oz). The rows are shared out among threads.
    pub fn sheet(&self, n: usize, (ox, oz): (f64, f64), y: f64, freq: f64, octaves: u32) -> Vec<f64> {
        let mut out = vec![0.; n * n];
        let half = n as f64 * 0.5;
        across(&mut out, n, |c| {
            let (x, z) = ((c % n) as f64 - half + 0.5, (c / n) as f64 - half + 0.5);
            self.layers((x + ox) * freq, y, (z + oz) * freq, octaves)
        });
        out
    }
}
/// Fills `out` cell by cell on every core. A cell depends on its index only, so the split never shows.
pub fn across<T: Send>(out: &mut [T], n: usize, f: impl Fn(usize) -> T + Sync) {
    let cores = std::thread::available_parallelism().map_or(4, usize::from).min(12);
    let share = n.div_ceil(cores) * n;
    std::thread::scope(|s| {
        for (k, part) in out.chunks_mut(share).enumerate() {
            let f = &f;
            s.spawn(move || {
                for (i, v) in part.iter_mut().enumerate() {
                    *v = f(k * share + i)
                }
            });
        }
    })
}
pub fn smooth(a: f64, b: f64, x: f64) -> f64 {
    let t = ((x - a) / (b - a)).clamp(0., 1.);
    t * t * (3. - 2. * t)
}
