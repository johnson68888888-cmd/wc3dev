//! The painted deployment chart: paper ground with lit terraces, then rocks and pines stamped over it, as on the web's
//! launcher (front-art.ts). Works on any battlefield, authored or new.
use super::*;
use crate::math::double;
type Ink = [f64; 3];
struct Sheet {
    n: usize,
    ink: Vec<Ink>,
}
fn hash(x: i32, y: i32) -> f64 {
    let a = x.wrapping_mul(374761393).wrapping_add(y.wrapping_mul(668265263)) as u32;
    let b = (a ^ (a >> 13)).wrapping_mul(1274126177);
    f64::from(b ^ (b >> 16)) / 4294967296.
}
fn grain(x: f64, y: f64) -> f64 {
    let (u, v) = (double::floor(x), double::floor(y));
    let (i, j) = (u as i32, v as i32);
    let mix = |a: f64, b: f64, t: f64| a + (b - a) * t;
    let top = mix(hash(i, j), hash(i + 1, j), x - u);
    mix(top, mix(hash(i, j + 1), hash(i + 1, j + 1), x - u), y - v) - 0.5
}
impl Sheet {
    fn blend(&mut self, x: i32, y: i32, ink: Ink, cover: f64) {
        let n = self.n as i32;
        if cover > 0. && x >= 0 && y >= 0 && x < n && y < n {
            let to = &mut self.ink[(y * n + x) as usize];
            for (to, v) in to.iter_mut().zip(ink) {
                *to += (v - *to) * cover.min(1.)
            }
        }
    }
    fn dot(&mut self, x: f64, y: f64, r: f64, ink: Ink, alpha: f64) {
        for j in (y - r - 1.) as i32..=(y + r + 1.) as i32 {
            for i in (x - r - 1.) as i32..=(x + r + 1.) as i32 {
                let d = double::sqrt(double::square(f64::from(i) + 0.5 - x) + double::square(f64::from(j) + 0.5 - y));
                self.blend(i, j, ink, (r + 0.5 - d).clamp(0., 1.) * alpha)
            }
        }
    }
    /// An upright triangle: base from `x - w` to `x + w` at `y`, its tip at `tip`, `h` higher.
    fn spire(&mut self, x: f64, y: f64, w: f64, tip: f64, h: f64, ink: Ink) {
        for j in (y - h) as i32..=y as i32 {
            let up = ((y - f64::from(j) - 0.5) / h).clamp(0., 1.);
            let (l, r) = (x - w + (tip - x + w) * up, x + w + (tip - x - w) * up);
            let row = (y - f64::from(j)).clamp(0., 1.) * (f64::from(j) + 1. - y + h).clamp(0., 1.);
            for i in l as i32..=r as i32 {
                let part = (r.min(f64::from(i) + 1.) - l.max(f64::from(i))).clamp(0., 1.);
                self.blend(i, j, ink, part * row)
            }
        }
    }
}
fn code(hex: u32) -> Ink {
    [16, 8, 0].map(|k| f64::from(hex >> k & 255))
}
impl Land {
    pub fn cold(&self) -> bool {
        self.spec.biome == Biome::Snow
    }
    pub fn picture(&self, size: usize) -> Vec<u8> {
        let home = |i: usize| self.row["home"][i].as_f64().unwrap_or_default();
        let camp = (self.spec.spawn != Spawn::Pick).then(|| (home(0), home(1)));
        self.board.chart(size, self.spec.seed, self.cold(), camp)
    }
}
impl Board {
    /// The chart of a battlefield in the tables.
    pub fn painted(&self, r: &crate::rules::Rules, size: usize) -> Vec<u8> {
        let d = &r.maps[self.key];
        let camp = (d.map.spawn != "pick").then(|| (d.home.0.into(), d.home.1.into()));
        self.chart(size, d.map.seed, d.map.biome == "snow", camp)
    }
    /// `size` texels a side. The roads are drawn when the camp is known beforehand.
    fn chart_grass(seed: u32, cold: bool) -> Ink {
        if cold {
            [163., 187., 196.]
        } else {
            match seed {
                4219 => [131., 99., 69.],
                5502 => [86., 115., 85.],
                11808 => [138., 125., 72.],
                _ => [99., 117., 70.],
            }
        }
    }
    fn shade_edges(sheet: &Sheet, size: usize, share: f64) -> Vec<u8> {
        let mut out = Vec::with_capacity(size * size * 4);
        for (i, ink) in sheet.ink.iter().enumerate() {
            let (x, y) = ((i % size) as f64 / share - 50., (i / size) as f64 / share - 50.);
            let dim = 0.03 + (0.59 - 0.03) * ((double::sqrt(x * x + y * y) - 24.) / 44.).clamp(0., 1.);
            out.extend(ink.map(|v| (v * (1. - dim) + 5. * dim) as u8));
            out.push(255)
        }
        out
    }
    pub fn chart(&self, size: usize, seed: u32, cold: bool, camp: Option<(f64, f64)>) -> Vec<u8> {
        let cells = self.n;
        let share = size as f64 / 100.;
        let grass = Self::chart_grass(seed, cold);
        let rock = if cold { [176., 196., 202.] } else { [112., 96., 83.] };
        let roads = camp.map(|p| soil::roads(cells, seed, p));
        let mut r = Draw::new(seed);
        let mut sheet = Sheet { n: size, ink: Vec::with_capacity(size * size) };
        let height = |x: usize, y: usize| {
            let t = self.tiles[y * cells / size * cells + x * cells / size];
            if t[0] == WATER { -1 } else { i32::from(t[1]) }
        };
        for y in 0..size {
            for x in 0..size {
                let i = y * cells / size * cells + x * cells / size;
                let (u, v) = (x as f64 / share, y as f64 / share);
                let kind = self.tiles[i][0];
                let h = height(x, y);
                let fine = grain(u * 1.8, v * 1.8);
                let mut light = 0.94
                    + grain(u * 0.1 + f64::from(seed), v * 0.1) * 0.52
                    + grain(u * 0.32, v * 0.32) * 0.36
                    + fine * 0.29
                    + r.roll() * 0.11
                    - 0.3 * (double::square(u - 50.) + double::square(v - 50.)) / 5000.;
                if h > 0 {
                    light += 0.08 * f64::from(h) + fine * 0.32
                }
                for (dx, dy, dark, bright) in [(3, 6, 0.47, 1.2), (1, 1, 0.7, 1.4)] {
                    if x >= dx && y >= dy {
                        light *= match h.cmp(&height(x - dx, y - dy)) {
                            std::cmp::Ordering::Less => dark,
                            std::cmp::Ordering::Equal => 1.,
                            std::cmp::Ordering::Greater => bright,
                        }
                    }
                }
                let ink = match kind {
                    WATER => [32., 85., 101.],
                    CLIFF => rock,
                    FREE if roads.as_ref().is_some_and(|m| m[i]) => [214., 175., 112.],
                    _ => grass,
                };
                let light = if kind == TREE { light * 0.66 } else { light };
                sheet.ink.push(ink.map(|v| (v * light).clamp(0., 255.)))
            }
        }
        self.stamp(&mut sheet, seed, cold);
        Self::shade_edges(&sheet, size, share)
    }
    fn stamp(&self, sheet: &mut Sheet, seed: u32, cold: bool) {
        let n = self.n as f64;
        let share = sheet.n as f64 / 100.;
        let crowns = if cold {
            [0x253741, 0x4c646b, 0xc9d8db]
        } else {
            [0x11231d, 0x1d3928, if seed == 4219 { 0x646137 } else { 0x44623e }]
        }
        .map(code);
        let mut r = Draw::new(seed);
        let zoom = double::pow(n / 256., 0.56).clamp(0.74, 2.2);
        let stride = ((n / (126. * zoom)) as usize).max(1);
        for z in (0..self.n).step_by(stride) {
            for x in (0..self.n).step_by(stride) {
                let x = x as f64 + r.roll() * stride as f64;
                let y = z as f64 + r.roll() * stride as f64;
                if x >= n || y >= n {
                    continue;
                }
                let kind = self.tiles[y as usize * self.n + x as usize][0];
                let (u, v) = (x / n * 100., y / n * 100.);
                let a = (0.35 + r.roll() * 0.74) / zoom;
                let mut dot = |dx: f64, dy: f64, size: f64, ink: u32, alpha: f64| {
                    sheet.dot((u + dx) * share, (v + dy) * share, size * share, code(ink), alpha)
                };
                if kind == CLIFF {
                    dot(0., 0., a, 0x0b0b0b, 0.7);
                    dot(-0.14, -0.35 / zoom, a * 0.93, if cold { 0xbacdd1 } else { 0xa08a74 }, 1.);
                    dot(0.2, -0.1, a * 0.68, if cold { 0x788995 } else { 0x69584a }, 1.)
                } else if kind == TREE {
                    dot(a * 0.55, 0.35 / zoom, a, 0x080d10, 0.44);
                    for (j, ink) in crowns.iter().enumerate() {
                        let j = j as f64;
                        sheet.spire(
                            u * share,
                            (v - j * a * 0.63) * share,
                            a * (1. - 0.2 * j) * share,
                            (u - 0.13) * share,
                            a * 1.6 * share,
                            *ink,
                        )
                    }
                }
            }
        }
    }
}
