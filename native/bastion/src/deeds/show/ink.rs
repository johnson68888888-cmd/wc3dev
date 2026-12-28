//! The strokes every show is made of: torn curtains, gobs, drops, mist, light, threads, stones and the wet ground.
use super::{dice, field::Field};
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
/// Rows of 16 floats: a 3x4 matrix as the engine stores it and four values for the shader. Only gobs and stones use it as
/// a transform. The others are read raw by their vertex shaders.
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
            self.curtains.push([
                c.x, c.z, c.yaw, c.rx, c.rz, c.high, c.out, c.age, c.rise, c.hang, c.fall, c.seed, 0., 0., 0., 0.,
            ])
        }
    }
    fn card(p: [f32; 3], size: f32, seed: f32, way: [f32; 3], long: f32, tint: Hue, u: f32) -> [f32; 16] {
        [p[0], p[1], p[2], size, way[0], way[1], way[2], long, seed, 0., 0., 0., tint[0], tint[1], tint[2], u]
    }
    pub fn mist(&mut self, x: f32, y: f32, z: f32, size: f32, seed: f32, u: f32) {
        self.fume(x, y, z, size, seed, u, SPUME)
    }
    #[allow(clippy::too_many_arguments)]
    pub fn fume(&mut self, x: f32, y: f32, z: f32, size: f32, seed: f32, u: f32, tint: Hue) {
        if u > 0. && u < 1. && self.mists.len() < 420 {
            self.mists.push(Self::card([x, y, z], size, seed, [0.; 3], size, tint, u))
        }
    }
    pub fn halo(&mut self, x: f32, y: f32, z: f32, size: f32, power: f32, tint: Hue) {
        if power > 0.01 && self.halos.len() < 200 {
            self.halos.push(Self::card([x, y, z], size, 0., [0.; 3], size, tint.map(|c| c * power), 1.))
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
        self.drops.push(Self::card(p, size * 0.32, seed, v.map(|c| c / speed), long, tint, k))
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
    /// Spray thrown up off a spot, `w` wide and `h` high at its best; `u` is its age 0..1.
    #[allow(clippy::too_many_arguments)]
    pub fn gout(&mut self, x: f32, y: f32, z: f32, w: f32, h: f32, seed: i32, u: f32) {
        if u <= 0. || u >= 1. {
            return;
        }
        let up = 1. - (1. - u) * (1. - u);
        self.mist(x, y + h * 0.32 * (1. + up), z, w.max(h * 0.7) * (0.7 + 0.5 * u), seed as f32, u);
        for i in 0..3 {
            let k = seed + i * 13;
            let (a, b) = (dice(k, 51) - 0.5, dice(k, 52) - 0.5);
            let t = u * 0.8;
            let rise = h * (1.6 + 2. * dice(k, 53));
            self.drop(
                [x + a * w * (1. + u), y + rise * t - 8. * t * t + h * 0.2, z + b * w * (1. + u)],
                [a * 4., rise - 16. * t, b * 4.],
                0.13,
                1. - u,
            )
        }
    }
    /// Gobs and drops thrown from a point, `up` and `out` m/s at most.
    #[allow(clippy::too_many_arguments)]
    pub fn scatter(&mut self, x: f32, y: f32, z: f32, a: f32, n: i32, up: f32, out: f32, size: f32, k: i32) {
        if a <= 0. || a > 1.9 {
            return;
        }
        let floor = self.floor(x, z) - 0.1;
        for i in 0..n {
            let s = i + k * 37;
            let turn = i as f32 * 2.4 + k as f32;
            let vy = up * (0.35 + 0.65 * dice(s, 41));
            let h = vy * a - 0.5 * PULL * a * a;
            if y + h < floor {
                continue;
            }
            let v = out * (0.25 + 0.75 * dice(s, 42));
            let (cz, cx) = turn.sin_cos();
            let (cx, cz) = (cx * v, cz * v);
            let big = size * (0.3 + 0.9 * dice(s, 43).powi(2));
            let (p, way) = ([x + cx * a, y + h, z + cz * a], [cx, vy - PULL * a, cz]);
            if i % 3 != 0 {
                self.gob(p, way, big * (1. - a * 0.35), 0.75 - a * 0.4)
            } else {
                self.drop(p, way, big.min(0.3), 0.9 - a * 0.5)
            }
        }
    }
    /// Water struck up from one spot: a torn crown, its gobs, spray and a wet patch. `size` is about its height.
    #[allow(clippy::too_many_arguments)]
    pub fn burst(&mut self, x: f32, y: f32, z: f32, a: f32, size: f32, k: i32, ground: bool) {
        if a <= 0. || a > 2. {
            return;
        }
        if !ground {
            return self.pop(x, y, z, a, size, k);
        }
        let seed = k as f32;
        if size > 1.3 {
            let crown = Curtain { x, z, yaw: seed, age: a, seed, ..Curtain::default() };
            self.curtain(Curtain {
                rx: size * 0.28,
                rz: size * 0.28,
                high: size,
                out: size * 0.55,
                rise: 0.13,
                hang: 0.09,
                fall: 0.34,
                ..crown
            });
            self.curtain(Curtain {
                seed: seed + 5.,
                rx: size * 0.1,
                rz: size * 0.1,
                high: size * 1.7,
                out: size * 0.15,
                rise: 0.17,
                hang: 0.1,
                fall: 0.36,
                ..crown
            })
        }
        if a < 0.3 {
            self.wet(x, z, 0., size * (0.5 + a * 2.2), 0.95, 0.9)
        }
        let n = (8. + size * 7.).round() as i32;
        self.scatter(x, y, z, a, n, 4.5 + size * 2.4, 1.6 + size * 1.5, 0.1 + size * 0.11, k);
        for i in 0..3 {
            let (s, c) = (seed + i as f32 * 2.1).sin_cos();
            let r = size * 0.22;
            let u = (a - i as f32 * 0.03) / (0.5 + size * 0.07);
            self.gout(x + c * r, y - 0.2, z + s * r, size * 1.2, size * 1.5, k + i * 7, u)
        }
        self.mist(x, y + size * 0.4 + a * 0.6, z, size * (1.3 + a * 1.6), seed, a / 1.3);
        self.halo(x, y + size * 0.3, z, size * 3.2, (0.55 * (1. - a / 0.22).max(0.)).powf(1.4), LUME)
    }
    /// Water that goes off in the air on what it struck: threads flung every way, a puff and a patch below.
    fn pop(&mut self, x: f32, y: f32, z: f32, a: f32, size: f32, k: i32) {
        if a > 0.7 {
            return;
        }
        for i in 0..26 {
            let (st, ct) = (i as f32 * 2.4 + k as f32).sin_cos();
            let (sl, cl) = (dice(i + k, 45) * 1.9 - 0.45).sin_cos();
            let v = (3. + 6. * dice(i + k, 46)) * (0.6 + size * 0.5);
            let way = [ct * cl * v, sl * v, st * cl * v];
            let b = a * (1. - a * 0.5);
            let p = [x + way[0] * b, y + way[1] * b - 7. * a * a, z + way[2] * b];
            let wide = (0.11 + 0.17 * dice(i + k, 47)) * (1. - a * 1.2);
            self.gob(p, [way[0] * 1.6, way[1] - 14. * a, way[2] * 1.6], wide, 0.5)
        }
        self.mist(x, y, z, size * (1.1 + a * 1.5), k as f32, 0.25 + a);
        if a < 0.25 {
            self.wet(x, z, 0., size * 1.3, 0.6, 0.6)
        }
    }
    /// A ring of water running out from `r0` to `r1` over `time` seconds.
    #[allow(clippy::too_many_arguments)]
    pub fn ring(&mut self, x: f32, z: f32, a: f32, r0: f32, r1: f32, high: f32, time: f32, k: f32) {
        if a <= 0. || a > time + 0.6 {
            return;
        }
        for i in 0..3 {
            let u = i as f32 / 2.;
            let r = r0 + (r1 - r0) * u;
            self.curtain(Curtain {
                x,
                z,
                yaw: k,
                rx: r,
                rz: r,
                high: high * (1. - u * 0.45),
                out: high * 0.7,
                age: a - time * u * 0.85,
                rise: 0.12,
                hang: 0.05,
                fall: 0.3,
                seed: k + i as f32 * 3.,
            })
        }
        let front = r0 + (r1 - r0) * (a / time).min(1.);
        if a < time {
            self.wet(x, z, (front - 1.1).max(0.), front, 0.9, 0.7)
        }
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
