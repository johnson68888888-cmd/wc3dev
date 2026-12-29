//! The strokes every show is made of: torn curtains, gobs, drops, mist, light, threads, stones and the wet ground.
use super::storm::{billboard, card, cloud};
use super::{dice, field::Field};
#[path = "horde/shared/spray.rs"]
mod spray;
pub type Hue = [f32; 3];
pub const SPUME: Hue = [0.42, 0.49, 0.5];
pub const LUME: Hue = [0.022, 0.12, 0.135];
pub const RED: Hue = [0.42, 0.045, 0.075];
pub const ARC: Hue = [0.9, 0.12, 0.2];
pub const BALM: Hue = [0.07, 0.4, 0.24];
const PULL: f32 = 17.;
/// A strip `reach` to both sides and `half` along, a disc, or a sector of half angle `half`.
#[derive(Clone, Copy)]
pub enum Shape {
    Disc,
    Strip,
    Fan,
}
/// Radii, height, how far the lip is thrown out (m), age, and the seconds it rises, hangs and falls.
#[derive(Clone, Copy, Default)]
pub struct Curtain {
    pub x: f32,
    pub z: f32,
    pub yaw: f32,
    pub rx: f32,
    pub rz: f32,
    pub high: f32,
    pub out: f32,
    pub age: f32,
    pub rise: f32,
    pub hang: f32,
    pub fall: f32,
    pub seed: f32,
}
impl Curtain {
    pub(super) fn row(self, run: f32) -> [f32; 16] {
        let c = self;
        [c.x, c.z, c.yaw, c.rx, c.rz, c.high, c.out, c.age, c.rise, c.hang, c.fall, c.seed, run, 0., 0., 0.]
    }
    pub(super) fn rolling(self, run: f32) -> bool {
        self.age > 0. && self.age < self.rise + self.hang + self.fall + run
    }
}
/// Only gobs and stones use the 16 floats as a transform. Other shaders read them directly.
#[derive(Default)]
pub struct Ink {
    pub time: f32,
    pub dt: f32,
    pub gobs: Vec<[f32; 16]>,
    pub curtains: Vec<[f32; 16]>,
    pub mists: Vec<[f32; 16]>,
    pub drops: Vec<[f32; 16]>,
    pub halos: Vec<[f32; 16]>,
    pub threads: Vec<[f32; 16]>,
    pub stones: Vec<[f32; 16]>,
    pub spears: Vec<[f32; 16]>,
    pub streams: Vec<[f32; 16]>,
    /// x, z, sin, cos, reach, half, shape, sucks, ready, shown
    pub zones: Vec<[f32; 10]>,
    pub domes: Vec<[f32; 8]>,
    pub dents: Vec<[f32; 2]>,
    /// x, z, sin, cos, size, open; then the shadow under it: x, z, size, dark
    pub rift: [f32; 10],
    /// x, y, z, yaw, pitch, second of its clip; the second is below 0 while there is no leviathan.
    pub whale: [f32; 6],
    /// The hardest blow that landed since the last picture: x, z, power.
    pub jolt: [f32; 3],
    pub seen: u32,
    pub field: Field,
    pub land: std::sync::Arc<Land>,
}
/// The corners of a square map of `side` cells round the origin.
#[derive(Default)]
pub struct Land {
    pub heights: Vec<f32>,
    pub side: usize,
}
impl Land {
    pub fn floor(&self, x: f32, z: f32) -> f32 {
        if self.side == 0 {
            return 0.;
        }
        let half = self.side as f32 * 0.5;
        let top = self.side as f32 - 0.001;
        let (u, v) = ((x + half).clamp(0., top), (z + half).clamp(0., top));
        let (i, j) = (u as usize, v as usize);
        let (a, b) = (u.fract(), v.fract());
        let at = |i: usize, j: usize| self.heights[j * (self.side + 1) + i];
        let near = at(i, j) * (1. - a) + at(i + 1, j) * a;
        let far = at(i, j + 1) * (1. - a) + at(i + 1, j + 1) * a;
        near * (1. - b) + far * b
    }
}
impl Ink {
    pub fn begin(&mut self, x: f32, z: f32, dt: f32) {
        self.dt = dt;
        self.field.centre(x, z);
        self.field.dry(dt);
        for l in [
            &mut self.gobs,
            &mut self.curtains,
            &mut self.mists,
            &mut self.drops,
            &mut self.halos,
            &mut self.threads,
            &mut self.stones,
            &mut self.spears,
            &mut self.streams,
        ] {
            l.clear()
        }
        self.zones.clear();
        self.domes.clear();
        self.dents.clear();
        self.rift = [0.; 10];
        self.jolt = [0.; 3];
        self.whale = [0., 0., 0., 0., 0., -1.];
    }
    pub fn floor(&self, x: f32, z: f32) -> f32 {
        self.land.floor(x, z)
    }
    pub fn wet(&mut self, x: f32, z: f32, r0: f32, r1: f32, foam: f32, film: f32) {
        self.soak(x, z, [r0, r1], foam, film, 0.08)
    }
    /// As `wet`, reached in about `ease` seconds.
    pub fn soak(&mut self, x: f32, z: f32, [r0, r1]: [f32; 2], foam: f32, film: f32, ease: f32) {
        let gain = (self.dt / ease).min(1.);
        self.field.ring(x, z, r0, r1, foam, film, gain)
    }
    #[allow(clippy::too_many_arguments)]
    pub fn zone(
        &mut self,
        s: Shape,
        x: f32,
        z: f32,
        yaw: f32,
        reach: f32,
        half: f32,
        ready: f32,
        show: f32,
        suck: f32,
    ) {
        if show > 0.01 && self.zones.len() < 10 {
            let (a, b) = yaw.sin_cos();
            self.zones.push([x, z, a, b, reach, half, s as u8 as f32, suck, ready.clamp(0., 1.), show.min(1.)])
        }
    }
    /// A gob `size` metres wide, drawn out along its velocity.
    pub fn gob(&mut self, p: [f32; 3], v: [f32; 3], size: f32, heat: f32) {
        if size < 0.02 || self.gobs.len() >= 2400 {
            return;
        }
        let speed = (v[0] * v[0] + v[1] * v[1] + v[2] * v[2]).sqrt();
        let y = if speed > 0.01 { v.map(|c| c / speed) } else { [0., 1., 0.] };
        let long = 1. + (speed * 0.11).min(1.6);
        self.gobs.push(rod(p, y, size / long.sqrt(), size * long, [heat, 0., 0., 0.]))
    }
    /// As `gob`, with blood in it.
    pub fn clot(&mut self, p: [f32; 3], v: [f32; 3], size: f32, heat: f32) {
        let n = self.gobs.len();
        self.gob(p, v, size, heat);
        if let Some(row) = self.gobs.get_mut(n) {
            row[13] = 1.
        }
    }
    pub fn curtain(&mut self, c: Curtain) {
        if c.age > 0. && c.age < c.rise + c.hang + c.fall && self.curtains.len() < 96 {
            self.curtains.push(c.row(0.))
        }
    }
    pub fn mist(&mut self, x: f32, y: f32, z: f32, size: f32, seed: f32, u: f32) {
        self.fume(x, y, z, size, seed, u, SPUME)
    }
    #[allow(clippy::too_many_arguments)]
    pub fn fume(&mut self, x: f32, y: f32, z: f32, size: f32, seed: f32, u: f32, tint: Hue) {
        cloud::<420>(&mut self.mists, [x, y, z], size, seed, u, tint)
    }
    pub fn halo(&mut self, x: f32, y: f32, z: f32, size: f32, power: f32, tint: Hue) {
        if power > 0.01 && self.halos.len() < 200 {
            self.halos.push(billboard([x, y, z], size, 0., tint.map(|c| c * power), 1.))
        }
    }
    pub fn drop(&mut self, p: [f32; 3], v: [f32; 3], size: f32, k: f32) {
        self.bead(p, v, size, k, SPUME)
    }
    pub fn bead(&mut self, p: [f32; 3], v: [f32; 3], size: f32, k: f32, tint: Hue) {
        let speed = (v[0] * v[0] + v[1] * v[1] + v[2] * v[2]).sqrt();
        if speed < 0.01 || k <= 0.01 || self.drops.len() >= 520 {
            return;
        }
        let seed = dice((size * 1000.) as i32, 3) * 9.;
        let long = size * (0.9 + speed * 0.1);
        self.drops.push(card(p, size * 0.32, v.map(|c| c / speed), long, seed, tint, k))
    }
    /// An unbroken thread of light through `path`, tapering to `tail` of its width.
    pub fn thread(&mut self, path: &[[f32; 3]], w: f32, ink: Hue, alpha: f32, tail: f32) {
        if alpha < 0.02 || path.len() < 2 {
            return;
        }
        let n = (path.len() - 1) as f32;
        let wide = |i: usize| w * (1. - (1. - tail) * i as f32 / n);
        for (i, q) in path.windows(2).enumerate() {
            if self.threads.len() >= 1600 {
                return;
            }
            let [a, b] = [q[0], q[1]];
            self.threads.push([
                a[0],
                a[1],
                a[2],
                wide(i),
                b[0],
                b[1],
                b[2],
                wide(i + 1),
                0.,
                0.,
                0.,
                0.,
                ink[0],
                ink[1],
                ink[2],
                alpha.min(1.),
            ])
        }
    }
    /// Running water along `path`: `wide` gives its half width at 0..1 of the way, `run` is what flowed by already (m),
    /// `foam` is how white it is and `full` how much of it there is, both 0..1.
    pub fn stream(&mut self, path: &[[f32; 3]], wide: impl Fn(f32) -> f32, run: f32, seed: f32, foam: f32, full: f32) {
        if path.len() < 3 || full < 0.02 {
            return;
        }
        let n = path.len() - 2;
        let mid = |i: usize| -> [f32; 3] {
            // Its first and last points are its ends, the others only bend it.
            if i == 0 {
                path[0]
            } else if i == n {
                path[n + 1]
            } else {
                std::array::from_fn(|k| (path[i][k] + path[i + 1][k]) * 0.5)
            }
        };
        let mut run = run;
        for i in 0..n {
            if self.streams.len() >= 900 {
                return;
            }
            let (a, c, b) = (mid(i), path[i + 1], mid(i + 1));
            let long = (0..3).map(|k| (b[k] - a[k]).powi(2)).sum::<f32>().sqrt();
            let w = |i: usize| wide(i as f32 / n as f32);
            let ends = [a[0], a[1], a[2], w(i), c[0], c[1], c[2], w(i + 1), b[0], b[1], b[2], run];
            let mut row = [0.; 16];
            row[..12].copy_from_slice(&ends);
            row[12..].copy_from_slice(&[long, seed % 61., foam, full.min(1.)]);
            self.streams.push(row);
            run += long
        }
    }
    pub fn stone(&mut self, p: [f32; 3], size: f32, turn: [f32; 3]) {
        self.slab(p, [size; 3], turn)
    }
    pub fn slab(&mut self, p: [f32; 3], size: [f32; 3], turn: [f32; 3]) {
        if self.stones.len() >= 90 {
            return;
        }
        let (sx, cx) = turn[1].sin_cos();
        let (sy, cy) = turn[0].sin_cos();
        let (x, y, z) = ([cy, 0., -sy], [sy * sx, cx, cy * sx], [sy * cx, -sx, cy * cx]);
        self.stones.push(place(p, x.map(|v| v * size[0]), y.map(|v| v * size[1]), z.map(|v| v * size[2]), [0.; 4]))
    }
}
/// Columns x, y, z and the place, stored row by row, then the shader's four.
pub fn place(p: [f32; 3], x: [f32; 3], y: [f32; 3], z: [f32; 3], fx: [f32; 4]) -> [f32; 16] {
    [x[0], y[0], z[0], p[0], x[1], y[1], z[1], p[1], x[2], y[2], z[2], p[2], fx[0], fx[1], fx[2], fx[3]]
}
/// Something round about its own axis `y`, `wide` across and `long` along.
pub fn rod(p: [f32; 3], y: [f32; 3], wide: f32, long: f32, fx: [f32; 4]) -> [f32; 16] {
    let side = if y[1].abs() < 0.9 { [0., 1., 0.] } else { [1., 0., 0.] };
    let cross =
        |a: [f32; 3], b: [f32; 3]| [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    let x = cross(y, side);
    let n = (x[0] * x[0] + x[1] * x[1] + x[2] * x[2]).sqrt().max(1e-6);
    let x = x.map(|v| v / n);
    let z = cross(x, y);
    place(p, x.map(|v| v * wide), y.map(|v| v * long), z.map(|v| v * wide), fx)
}
