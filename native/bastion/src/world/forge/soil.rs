//! What the picture of a new land needs beside its cells: shore and wood edges, paths and paving, and the meadow.
//! Authored battlefields read the same three layers from disk.
use super::{
    noise::{Noise, across, smooth},
    *,
};
use crate::math::double;
use std::collections::BTreeMap;
/// Texels along one side of the paths.
const TEXELS: usize = 1024;
/// Floats of one tuft: its transform and colour.
const TUFT: usize = 16;
pub struct Soil {
    pub edges: Vec<u8>,
    pub paths: Vec<u8>,
    /// Metres the paths cover, and where the square lies on them.
    pub width: f32,
    pub square: [f32; 2],
    pub meadow: Vec<f32>,
    /// Block of 32 m, and how many tufts it holds.
    pub blocks: Vec<[i32; 3]>,
}
/// Water, rock, wood and broad ground as soft masks. A tent over five cells rounds the coarse grid.
fn edges(b: &Board) -> Vec<u8> {
    let n = b.n;
    let on = |v: bool| if v { 255u8 } else { 0 };
    let mut a: Vec<[u8; 4]> = b
        .tiles
        .iter()
        .map(|t| [on(t[0] == WATER), on(t[0] == CLIFF), on(t[0] == TREE), on(t[2] & BROAD != 0)])
        .collect();
    for stride in [1, n] {
        a = (0..n * n)
            .map(|c| {
                let q = if stride == 1 { c % n } else { c / n };
                let at = |j: isize| {
                    let to = q.saturating_add_signed(j).min(n - 1);
                    a[c + to * stride - q * stride]
                };
                let (l2, l1, r1, r2) = (at(-2), at(-1), at(1), at(2));
                std::array::from_fn(|i| {
                    let sum = u32::from(l2[i])
                        + 4 * u32::from(l1[i])
                        + 6 * u32::from(a[c][i])
                        + 4 * u32::from(r1[i])
                        + u32::from(r2[i]);
                    ((sum + 8) >> 4) as u8
                })
            })
            .collect()
    }
    a.into_flattened()
}
/// Quarter turn of the four roads out of the camp.
fn turn(seed: u32) -> f64 {
    Draw::new(seed).roll() * TAU / 4. + 1.385
}
struct Paint {
    noise: Noise,
    shift: (f64, f64),
    turn: f64,
    camp: (f64, f64),
    half: f64,
}
impl Paint {
    fn grain(&self, (x, z): (f64, f64), scale: f64, y: f64) -> f64 {
        self.noise.layers((x + self.shift.0) * scale, (z + self.shift.1) * scale, y, 4)
    }
    fn road(&self, p: (f64, f64), q: (f64, f64)) -> f64 {
        let edge = p.0.abs().max(p.1.abs());
        let fade = 1. - smooth(self.half - 16., self.half + 2., edge);
        let mut road = 0.;
        for k in 0..4 {
            let a = self.turn + f64::from(k) * TAU / 4.;
            let (dx, dz) = (double::cos(a), double::sin(a));
            let along = q.0 * dx + q.1 * dz;
            let off = q.1 * dx - q.0 * dz + double::sin(along * 0.055 + f64::from(k) * 2.) * 3.;
            if along < 0. || off.abs() > 4. {
                continue;
            }
            let w = 1. + 0.4 * self.grain(p, 0.1, k.into());
            road = f64::max(road, (1. - smooth(w, w + 1.4, off.abs())) * smooth(0., 4., along) * fade)
        }
        road
    }
    /// Grass, mud, cobble and a slow tint.
    fn at(&self, p: (f64, f64)) -> [f64; 4] {
        let q = (p.0 - self.camp.0, p.1 - self.camp.1);
        let grass = smooth(-0.12, 0.28, self.grain(p, 0.03, 1.) + self.grain(p, 0.11, 4.) * 0.25);
        let mud = smooth(0.28, 0.5, self.grain((p.0 + 275., p.1 + 275.), 0.04, 2.) + self.grain(p, 0.2, 6.) * 0.15);
        let d = double::sqrt(q.0 * q.0 + q.1 * q.1);
        let road = self.road(p, q);
        let (outside, dirt) = if d < 30. {
            (smooth(5., 7., d + self.grain(p, 0.25, 7.) * 1.5), smooth(9., 20., d + self.grain(p, 0.2, 3.) * 4.))
        } else {
            (1., 1.)
        };
        let cobble = (1. - outside).max(road * (1. - dirt));
        [
            grass * (1. - 0.95 * road) * outside,
            mud * (1. - cobble) * (1. - 0.4 * road),
            cobble,
            self.grain(p, 0.015, 9.) * 0.5 + 0.5,
        ]
    }
}
impl Land {
    pub fn soil(&self) -> Soil {
        let (b, seed) = (&self.board, self.spec.seed);
        let width = (b.n.max(384) + 288) as f64;
        let home = |i: usize| self.row["home"][i].as_f64().unwrap_or_default();
        let camp = (home(0), home(1));
        let mut r = Draw::new(seed);
        r.roll();
        let shift = ((r.roll() - 0.5) * 2000., (r.roll() - 0.5) * 2000.);
        let paint = Paint { noise: Noise::new(), shift, turn: turn(seed), camp, half: b.n as f64 * 0.5 };
        let mut paths = vec![[0u8; 4]; TEXELS * TEXELS];
        let spot = |i: usize| (i as f64 + 0.5) / TEXELS as f64 * width - width * 0.5;
        across(&mut paths, TEXELS, |c| {
            paint.at((spot(c % TEXELS), spot(c / TEXELS))).map(|v| (v.clamp(0., 1.) * 255. + 0.5) as u8)
        });
        let (meadow, blocks) = self.meadow(&paths, width);
        Soil {
            edges: edges(b),
            paths: paths.into_flattened(),
            width: width as f32,
            square: [camp.0 as f32, camp.1 as f32],
            meadow,
            blocks,
        }
    }
    fn meadow(&self, paths: &[[u8; 4]], width: f64) -> (Vec<f32>, Vec<[i32; 3]>) {
        let b = &self.board;
        let half = b.n as f64 * 0.5;
        let span = 2. * (half - 1.);
        let mut r = Draw::new(self.spec.seed.wrapping_add(5));
        let mut out: BTreeMap<(i32, i32), Vec<f32>> = BTreeMap::new();
        let mut left = 60_000;
        for _ in 0..(4.43 * span * span) as usize {
            if left == 0 {
                break;
            }
            let (x, z) = ((r.roll() - 0.5) * span, (r.roll() - 0.5) * span);
            let c = (x + half) as usize + b.n * (z + half) as usize;
            if b.tiles[c][0] != FREE {
                continue;
            }
            let least = 0.3 + r.roll() * 0.5;
            let texel = |v: f64| ((v / width + 0.5) * TEXELS as f64) as usize;
            let [grass, _, cobble, _] = paths[texel(z) * TEXELS + texel(x)].map(|v| f64::from(v) / 255.);
            if grass < least || cobble > 0.2 {
                continue;
            }
            let wave = x * 0.64 + z * 0.25 + 1.5 * double::sin(z * 0.43);
            let cover = 0.5 + 0.31 * double::sin(wave) + 0.19 * double::cos(z * 1.24 - x * 0.52);
            let s = 0.86 + r.roll() * 0.4 * grass;
            let a = r.roll() * TAU;
            let part = |k: f64| (a * k) % 1.;
            let v = 0.75 + 0.22 * cover + 0.26 * part(3.1);
            let edge = b.tiles[c + 1][0] == TREE || b.tiles[c - 1][0] == TREE;
            let tall = if edge { 1.05 } else { 0.31 + 0.75 * cover * grass } * (0.84 + 0.36 * part(5.3));
            let kind = if edge {
                if a > TAU / 2. { 3. } else { 2. }
            } else if part(4.3) < 0.042 * cover {
                f64::from(a > TAU / 2.)
            } else {
                f64::from(part(2.8) < 0.13)
            };
            let y = f64::from(b.sample(P(x as f32, z as f32)));
            let (cos, sin) = (double::cos(a) * s, double::sin(a) * s);
            let tint = [v * (1.19 - 0.38 * cover), v, v * (0.85 + 0.24 * cover), kind];
            let row = [cos, 0., sin, x, 0., s * tall, 0., y, -sin, 0., cos, z];
            let block = (double::floor(x / 32.) as i32, double::floor(z / 32.) as i32);
            out.entry(block).or_default().extend(row.into_iter().chain(tint).map(|v| v as f32));
            left -= 1
        }
        let blocks = out.iter().map(|(&(x, z), v)| [x, z, (v.len() / TUFT) as i32]).collect();
        (out.into_values().flatten().collect(), blocks)
    }
}
/// The centre lines of the same roads, for the deployment chart.
pub fn roads(n: usize, seed: u32, camp: (f64, f64)) -> Vec<bool> {
    let mut out = vec![false; n * n];
    let half = n as f64 * 0.5;
    for k in 0..4 {
        let a = turn(seed) + f64::from(k) * TAU / 4.;
        let (dx, dz) = (double::cos(a), double::sin(a));
        for step in 8..(n as f64 * 2.83) as usize {
            let along = step as f64 * 0.5;
            let bend = double::sin(along * 0.055 + f64::from(k) * 2.) * 3.;
            for side in -2..=2 {
                let off = bend + f64::from(side) * 0.5;
                let x = double::floor(half + camp.0 + dx * along + dz * off);
                let z = double::floor(half + camp.1 + dz * along - dx * off);
                if x >= 0. && z >= 0. && x < n as f64 && z < n as f64 {
                    out[z as usize * n + x as usize] = true
                }
            }
        }
    }
    out
}
