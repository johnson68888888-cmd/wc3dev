//! What every blow of the horde is drawn with: dust, vapour, drops, sparks, torn sheets of light, drawn stamps, thrown
//! stones and iron links. The web game's oak-fx, oak-sheet, stamps, fracture and plume, number for number.
use super::super::{
    dice,
    field::Field,
    ink::Land,
    sod,
    storm::{P3, Rig, TAU, add, aligned, card, cross, dot, less, mul, spun, unit},
};
pub use super::super::{glide as ease, sat};
use super::vision::VISIONS;
pub use super::vision::{Veil, Vision};
use std::sync::Arc;
pub type Hue = [f32; 3];
type Path<'a> = &'a dyn Fn(f32) -> P3;

#[derive(Clone, Copy)]
pub enum Sheet {
    Slash,
    Tongue,
    Wave,
    Breath,
    /// A wet thread, and one of twelve bands of the net round a victim.
    Thread,
    Net(i32),
}
impl Sheet {
    fn code(self) -> i32 {
        match self {
            Sheet::Slash => 0,
            Sheet::Tongue => 1,
            Sheet::Wave => 2,
            Sheet::Breath => 3,
            Sheet::Thread => 4,
            Sheet::Net(band) => 5 + band,
        }
    }
}
#[derive(Clone, Copy, PartialEq)]
pub enum Spray {
    Blood,
    Venom,
    Hot,
    Spark,
    Feather,
}
#[derive(Clone, Copy)]
pub enum Stone {
    Clod,
    Basalt,
    Bark,
    Gob,
    Link,
    Frost,
    Bone,
}
const STONES: [usize; 7] = [300, 190, 40, 48, 400, 62, 120];
/// Cells of the picture the stamps are cut from.
pub const SMOKE: f32 = 8.;
pub const RING: f32 = 11.;
pub const FLAME: f32 = 12.;
pub const TWIRL: f32 = 13.;
pub const SCORCH: f32 = 14.;
pub const DIRT: f32 = 15.;
pub const BILE: Hue = [0.14, 0.2, 0.016];
pub const GORE: Hue = [0.2, 0.006, 0.009];
pub const EARTH: Hue = [0.24, 0.19, 0.14];
/// Seconds force, churned soil and what lies on it take to fall to a third.
const SOIL: [f32; 3] = [1.8, 16., 7.];

/// Cards of one kind and how many of them there may be.
pub struct Pool {
    pub rows: Vec<[f32; 16]>,
    room: usize,
}
impl Pool {
    pub(super) fn new(room: usize) -> Self {
        Self { rows: vec![], room }
    }
    pub(super) fn push(&mut self, row: [f32; 16]) {
        if self.rows.len() < self.room {
            self.rows.push(row)
        }
    }
}
/// A light for one frame: place, colour, how strong and how far.
pub type Lamp = [f32; 8];
pub struct Kit {
    pub time: f32,
    pub eye: P3,
    /// How much of the screen's upright is the world's.
    pub tilt: f32,
    /// Fewer than five of them are in view: nothing is spared.
    pub solo: bool,
    pub alone: bool,
    pub dusts: Pool,
    pub vapours: Pool,
    pub leaves: Pool,
    pub drops: Pool,
    pub streaks: Pool,
    pub joints: Pool,
    pub sparks: Pool,
    pub sheets: Pool,
    pub stamps: Pool,
    pub stones: [Pool; 7],
    /// Another light than ember in the seams of the rock that is put now. Black is none.
    pub seam: Hue,
    pub visions: [Pool; VISIONS],
    /// Where the ground shakes hardest, and how hard.
    pub shake: P3,
    pub lamps: Vec<Lamp>,
    /// What stands about the lords and elites (show/dread.rs).
    pub dreads: Vec<[f32; 16]>,
    /// Pieces of the ground (show/sod.rs), and where the next lump lay.
    pub sods: Vec<[f32; 16]>,
    lay: Option<[f32; 2]>,
    pub field: Field,
    pub heights: Arc<Land>,
    /// Where light clings to each body, pose by pose, by unit kind.
    pub rigs: std::collections::BTreeMap<u16, Rig>,
}
impl Default for Kit {
    fn default() -> Self {
        Self {
            time: 0.,
            eye: [0.; 3],
            tilt: 1.,
            solo: true,
            alone: true,
            dusts: Pool::new(420),
            vapours: Pool::new(260),
            leaves: Pool::new(320),
            drops: Pool::new(640),
            streaks: Pool::new(120),
            joints: Pool::new(900),
            sparks: Pool::new(800),
            sheets: Pool::new(3600),
            stamps: Pool::new(320),
            stones: STONES.map(Pool::new),
            seam: [0.; 3],
            visions: super::vision::pools(),
            shake: [0.; 3],
            lamps: vec![],
            dreads: vec![],
            sods: vec![],
            lay: None,
            field: Field::fading(SOIL),
            heights: Arc::default(),
            rigs: Default::default(),
        }
    }
}
/// The web game's own scatter, so that every spray falls the same way.
pub fn noise(i: f32) -> f32 {
    let x = (12.762 * i as f64 + 8.91).sin() * 18771.;
    (x - x.floor()) as f32
}
pub fn ink(c: Hue, k: f32) -> Hue {
    mul(c, k)
}
/// Between two points, and past them where `t` leaves 0..1.
pub fn mix(a: P3, b: P3, t: f32) -> P3 {
    add(a, mul(less(b, a), t))
}
/// Rises between `a` and `b`, falls between `c` and `d`.
pub fn bell(t: f32, a: f32, b: f32, c: f32, d: f32) -> f32 {
    ease((t - a) / (b - a)) * ease((d - t) / (d - c))
}
pub fn far(a: P3, b: P3) -> f32 {
    dot(less(a, b), less(a, b)).sqrt()
}
/// To the side of `v`.
pub fn beside(v: P3) -> P3 {
    [-v[2], 0., v[0]]
}
fn young(u: f32) -> bool {
    u > 0. && u < 1.
}
impl Kit {
    pub fn begin(&mut self, eye: P3, x: f32, z: f32, dt: f32) {
        self.eye = eye;
        let at = [x, self.floor(x, z), z];
        let look = unit(less(at, eye));
        self.tilt = (1. - look[1] * look[1]).max(0.).sqrt();
        self.field.centre(x, z);
        self.field.dry(dt);
        for l in [
            &mut self.dusts,
            &mut self.vapours,
            &mut self.leaves,
            &mut self.drops,
            &mut self.streaks,
            &mut self.joints,
            &mut self.sparks,
            &mut self.sheets,
            &mut self.stamps,
        ] {
            l.rows.clear()
        }
        self.stones.iter_mut().chain(&mut self.visions).for_each(|l| l.rows.clear());
        self.shake = [0.; 3];
        self.lamps.clear();
        self.dreads.clear();
        self.sods.clear()
    }
    /// Every list in the order the client keeps its layers.
    pub fn lists(&self) -> impl Iterator<Item = &Vec<[f32; 16]>> {
        [
            &self.dusts,
            &self.vapours,
            &self.leaves,
            &self.drops,
            &self.streaks,
            &self.joints,
            &self.sparks,
            &self.sheets,
            &self.stamps,
        ]
        .into_iter()
        .chain(&self.stones)
        .chain(&self.visions)
        .map(|p| &p.rows)
    }
    pub fn floor(&self, x: f32, z: f32) -> f32 {
        self.heights.floor(x, z)
    }
    /// `r` metres from `p` at angle `a`, `y` above the ground there.
    pub fn around(&self, p: P3, a: f32, r: f32, y: f32) -> P3 {
        let (x, z) = (p[0] + a.sin() * r, p[2] + a.cos() * r);
        [x, self.floor(x, z) + y, z]
    }
    pub fn many(&self, solo: i32, crowd: i32) -> i32 {
        if self.solo { solo } else { crowd }
    }
    pub fn dust(&mut self, p: P3, size: f32, seed: f32, u: f32, c: Hue) {
        if !young(u) {
            return;
        }
        // Towards the eye until its card no longer cuts into the ground.
        let sunk = self.floor(p[0], p[2]) + 0.45 * size * self.tilt - p[1];
        let mut q = p;
        if sunk > 0. {
            let to = unit(less(self.eye, p));
            q = add(p, mul(to, size.min(sunk / to[1].max(0.2))))
        }
        self.dusts.push(card(q, size, [0.; 3], size, seed, c, u))
    }
    pub fn vapour(&mut self, p: P3, size: f32, seed: f32, u: f32, c: Hue) {
        if young(u) {
            self.vapours.push(card(p, size, [0.; 3], size, seed, c, u))
        }
    }
    /// Light only. `long` stretches it upright.
    pub fn spark(&mut self, p: P3, size: f32, power: f32, c: Hue, long: f32) {
        if power > 0.01 && size > 0. {
            self.sparks.push(card(p, size, [0.; 3], size * long, 0., ink(c, power), 0.))
        }
    }
    #[allow(clippy::too_many_arguments)]
    pub fn streak(&mut self, p: P3, dir: P3, long: f32, wide: f32, u: f32, c: Hue, seed: f32) {
        if (0. ..1.).contains(&u) && long >= 0.01 {
            self.streaks.push(card(p, wide, dir, long, seed, c, u))
        }
    }
    pub fn leaf(&mut self, p: P3, size: f32, seed: f32, spin: f32, gone: f32, c: Hue) {
        if gone < 1. {
            let way = unit([spin.sin(), spin.cos(), (spin * 0.7).sin() * 0.6]);
            self.leaves.push(card(p, size * 0.55, way, size, seed + 0.25, c, gone))
        }
    }
    pub fn drop(&mut self, p: P3, size: f32, gone: f32, c: Hue) {
        if gone < 1. {
            self.drops.push(card(p, size, [0.; 3], size, 0., c, gone))
        }
    }
    /// A drop in flight, drawn out `long` times its size.
    pub fn fling(&mut self, p: P3, dir: P3, size: f32, long: f32, c: Hue) {
        self.drops.push(card(p, size, dir, size * long, 0., c, 0.))
    }
    /// One joint of a trail. `k` and `l` are how much of it is gone at its two ends.
    pub fn ribbon(&mut self, a: P3, b: P3, wide: f32, c: Hue, k: f32, l: f32) {
        let long = far(a, b);
        if long >= 0.0008 && wide > 0. {
            self.joints.push(card(a, wide, unit(less(b, a)), long * 1.073, k, c, l))
        }
    }
    /// A trail through `path`, thinning towards `from`: `tail` of it is gone there and `gone` everywhere.
    #[allow(clippy::too_many_arguments)]
    pub fn curve(&mut self, path: Path, from: f32, to: f32, n: i32, wide: f32, c: Hue, gone: f32, tail: f32) {
        if to - from < 0.0001 || gone >= 1. {
            return;
        }
        let mut prev = path(from);
        for i in 1..=n {
            let f = i as f32 / n as f32;
            let p = path(from + f * (to - from));
            let u = gone + (1. - gone) * (1. - f) * tail;
            self.ribbon(prev, p, wide, c, u + (1. - gone) * tail / n as f32, u);
            prev = p
        }
    }
    /// A sheet of `n` spans between two edges, from its head to its tail.
    pub fn strip(&mut self, kind: Sheet, seed: f32, u: f32, c: Hue, n: i32, edge: &dyn Fn(f32) -> [P3; 2]) {
        if u >= 1. {
            return;
        }
        let part = |v: f32| ((v.max(0.) / 4.).min(1.).sqrt() * 255.).round();
        let tint = part(c[0]) + 256. * part(c[1]) + 65536. * part(c[2]);
        let mut a = edge(0.);
        for j in 0..n {
            let b = edge((j + 1) as f32 / n as f32);
            let own = (j + 64 * n + 8192 * kind.code()) as f32;
            let pool = if kind.code() < 4 { &mut self.sheets } else { &mut self.visions[Vision::Silk as usize] };
            pool.push([
                a[0][0], a[0][1], a[0][2], a[1][0], a[1][1], a[1][2], b[0][0], b[0][1], b[0][2], b[1][0], b[1][1],
                b[1][2], tint, u, own, seed,
            ]);
            a = b
        }
    }
    /// The same along a line, turned about it to face the eye.
    #[allow(clippy::too_many_arguments)]
    pub fn plume(&mut self, kind: Sheet, seed: f32, u: f32, c: Hue, n: i32, path: Path, wide: &dyn Fn(f32) -> f32) {
        let eye = self.eye;
        let d = 0.5 / n as f32;
        self.strip(kind, seed, u, c, n, &|f| {
            let p = path(f);
            let way = less(path((f + d).min(1.)), path((f - d).max(0.)));
            let look = mul(unit(cross(less(eye, p), way)), wide(f) * 0.5);
            [less(p, look), add(p, look)]
        })
    }
    pub fn halo(&mut self, p: P3, r: f32, c: Hue, power: f32) {
        if power > 0.001 {
            self.spark(p, 1.67 * r, 0.158 * power, c, 1.);
            self.spark(p, 0.57 * r, 0.69 * power, c, 1.);
            self.spark(p, 0.185 * r, 1.2 * power, [1., 0.83, 0.69], 1.)
        }
    }
    pub fn light(&mut self, p: P3, c: Hue, power: f32, reach: f32) {
        if self.lamps.len() < 3 && power > 0.01 {
            self.lamps.push([p[0], p[1], p[2], c[0], c[1], c[2], power, reach])
        }
    }
    #[allow(clippy::too_many_arguments)]
    pub fn put(&mut self, of: Stone, p: P3, size: P3, yaw: f32, pitch: f32, roll: f32, own: f32) {
        if size[0] > 0.01 {
            let [x, y, z] = spun(size, yaw, pitch, roll);
            if matches!(of, Stone::Clod) {
                let own = sod::Piece {
                    rest: self.lay.unwrap_or([p[0], p[2]]),
                    yaw: 0.,
                    seed: (yaw.abs() * 997.) as i32,
                    heat: 0.,
                    wet: own,
                };
                return sod::put(&mut self.sods, p, [mul(x, 0.6), mul(y, 0.8), mul(z, 0.6)], own, 1.);
            }
            let [r, g, b] = self.seam;
            self.stones[of as usize].push(super::super::ink::place(p, x, y, z, [own, r, g, b]))
        }
    }
    /// Piece `i` of the burst `k` thrown from `o`: it falls, rolls a little and sinks.
    #[allow(clippy::too_many_arguments)]
    pub fn toss(&mut self, of: Stone, o: P3, i: i32, k: i32, age: f32, reach: f32, up: f32, size: f32, wet: f32) {
        if age < 0. {
            return;
        }
        let way = dice(i, k) * TAU;
        let out = reach * (0.3 + 0.7 * dice(i, k + 1));
        let lift = up * (0.4 + 0.8 * dice(i, k + 2));
        let flight = 0.3 + lift.sqrt() * 0.28;
        let t = age.min(flight);
        let run = t / flight + if age > flight { ((age - flight) * 0.35).min(0.15) } else { 0. };
        let (x, z) = (o[0] + way.cos() * out * run, o[2] + way.sin() * out * run);
        let g = self.floor(x, z);
        let left = (1. - (age - flight - 1.4).max(0.) / 1.2).max(0.);
        let s = size * (0.25 + 0.75 * dice(i, k + 3).powf(2.5)) * left;
        let y = (g - s * 0.2).max(o[1] + lift * 4. * (t / flight) * (1. - t / flight) + (g - o[1]) * (t / flight));
        let turn = dice(i, k + 4) * 6. + t * 9.;
        let p = [x, y - (age - flight - 0.8).max(0.) * s * 0.4, z];
        self.lay = Some([o[0] + way.cos() * out * 0.12, o[2] + way.sin() * out * 0.12]);
        self.put(of, p, [s, s * 0.7, s * 0.85], turn, turn * 0.6, 0.3, wet);
        self.lay = None
    }
    pub fn debris(&mut self, p: P3, r: f32, age: f32, seed: i32, wet: f32, stones: bool) {
        if !(0. ..=1.68).contains(&age) {
            return;
        }
        if stones {
            let size = r * 0.166 * (1. - ease((age - 0.65) / 0.61));
            for i in 0..self.many(27, 9) {
                self.toss(Stone::Clod, p, i, seed, age, r * 1.26, r * 0.54, size, wet)
            }
        }
        for i in 0..self.many(22, 9) {
            let (i, k) = (i as f32, seed as f32);
            let u = age / (0.63 + 0.44 * noise(i + k));
            if u >= 1. {
                continue;
            }
            let a = i * 2.399 + k;
            let rho = r * (0.15 + noise(i + 19.) * 0.62 + 0.49 * ease(u * 2.9));
            let q = add(p, [a.sin() * rho, r * (0.058 + u * u * 0.31), a.cos() * rho]);
            let size = r * (0.195 + u * 0.79) * (0.7 + noise(k + 2. * i));
            self.dust(q, size, k + i, 0.027 + u * 0.97, [0.219, 0.159, 0.118])
        }
    }
    #[allow(clippy::too_many_arguments)]
    pub fn spray(&mut self, p: P3, u: f32, forward: P3, r: f32, hue: Hue, seed: i32, kind: Spray, count: i32) {
        if !(0. ..1.).contains(&u) {
            return;
        }
        let feather = kind == Spray::Feather;
        let k = seed as f32;
        for n in 0..self.many(count, (count as f32 * 0.51).ceil() as i32) {
            let i = n as f32;
            let a = i * 2.399 + k;
            let g = noise(i + k * 71.);
            let age = u * (0.78 + 0.64 * g);
            if age >= 1. {
                continue;
            }
            let up = 0.26 + noise(i * 7. + k) * 1.31;
            let dir = unit(add([a.sin(), up, a.cos()], mul(forward, 0.39 + 0.48 * g)));
            let mut q = add(p, mul(dir, (0.39 + 0.95 * g) * age * r));
            q[1] -= r * age * age * if feather { 0.37 } else { 0.77 };
            if q[1] < self.floor(q[0], q[2]) {
                continue;
            }
            let dir = unit([dir[0], dir[1] - age * 1.49, dir[2]]);
            match kind {
                Spray::Feather => {
                    let size = r * (0.053 + 0.069 * g);
                    self.leaf(q, size, 2. * i + 1., k + u * 6. + i * 4., age, [0.067, 0.052, 0.093])
                }
                Spray::Blood | Spray::Venom => {
                    let c = if kind == Spray::Venom { [0.315, 0.45, 0.031] } else { [0.32, 0.012, 0.015] };
                    self.fling(q, dir, r * (0.009 + 0.029 * g) * (1. - age), 1.45 + g * 2.53, c)
                }
                Spray::Hot | Spray::Spark => {
                    let b = r * (0.006 + 0.018 * g) * (1. - age);
                    self.spark(q, b * 2.69, 1.836 * (1. - age), hue, 1.);
                    if n % 3 == 0 {
                        self.streak(q, dir, b * (5.2 + 6. * g), b * 0.96, age, ink(hue, 1.61), i + k)
                    }
                }
            }
        }
    }
    fn stamp(&mut self, p: P3, size: f32, turn: f32, seed: f32, u: f32, c: Hue) {
        self.stamps.push(card(p, size, [turn, 0., 0.], size, seed, c, u))
    }
    fn splat(&mut self, p: P3, r: f32, seed: f32, open: f32, left: f32, c: Hue) {
        if open > 0. && left > 0. {
            let cell = (noise(seed * 3. + 1.) * 8.).floor();
            let u = if open >= 1. { 2. - left } else { open };
            // The height only says which of two splats lies over the other.
            let q = [p[0], noise(seed), p[2]];
            self.stamp(q, r * 2.3, 0., cell + 0.98 * noise(seed + 0.5), u, c)
        }
    }
    /// Liquid lying where it fell, `r` metres about, with smaller splats thrown out round it. `left` 1..0 as it dries.
    #[allow(clippy::too_many_arguments)]
    pub fn spill(&mut self, p: P3, r: f32, seed: f32, age: f32, left: f32, c: Hue, more: i32) {
        self.splat(p, r, seed, ease(age / 0.3), left, c);
        for i in 0..more {
            let i = i as f32;
            let a = i * 2.399 + seed;
            let out = r * (0.85 + 0.55 * noise(seed + i));
            let q = add(p, [a.sin() * out, 0., a.cos() * out]);
            let open = ease((age - 0.12 - 0.05 * i) / 0.14);
            self.splat(q, r * (0.16 + 0.24 * noise(seed + i + 9.)), seed + i + 20., open, left, c)
        }
    }
    /// Smoke with a body, facing the eye.
    pub fn puff(&mut self, p: P3, size: f32, seed: f32, u: f32, c: Hue) {
        if young(u) {
            let cell = SMOKE + (noise(seed) * 3.).floor();
            self.stamp(p, size, 0., cell + 0.98 * noise(seed + 0.5), u, c)
        }
    }
    /// A light shape or thrown soil: flat on the ground when `turn` is given, otherwise facing the eye.
    #[allow(clippy::too_many_arguments)]
    pub fn mark(&mut self, cell: f32, p: P3, size: f32, seed: f32, u: f32, c: Hue, turn: Option<f32>) {
        if (0. ..1.).contains(&u) {
            let own = cell + if turn.is_none() { 0.98 * noise(seed + 0.5) } else { 0. };
            self.stamp(p, size, turn.unwrap_or(0.), own, u, c)
        }
    }
    /// A tongue of fire standing on `p`.
    #[allow(clippy::too_many_arguments)]
    pub fn tongue(&mut self, p: P3, long: f32, wide: f32, u: f32, seed: f32, c: Hue, lean: P3) {
        let sway = (seed * 5.1 + u * 5.).sin() * 0.16;
        let side = if lean == [0.; 3] { [1., 0., 0.] } else { beside(lean) };
        let path = |f: f32| {
            let q = add(p, mul(lean, long * (0.55 * f * f + 0.16 * u)));
            let q = add(q, mul(side, long * sway * f * (f * 3. + u * 4.).sin()));
            [q[0], q[1] + long * (f + 0.18 * u), q[2]]
        };
        let n = self.many(6, 3);
        // A bundle of slim ones, each with its own height and its own foot. One broad sheet is a picture of fire.
        for i in 0..self.many(4, 2) {
            let [a, b, d] = [3., 7., 11.].map(|j| noise(seed * 1.7 + i as f32 * 5.3 + j));
            let foot = add(mul(side, wide * 0.8 * (a - 0.5)), [0.3 * wide * (d - 0.5), 0., 0.5 * wide * (d - 0.5)]);
            let tall = if i == 0 { 1. } else { 0.4 + 0.5 * b };
            let own = |f: f32| add(p, add(foot, mul(less(path(f), p), tall)));
            let slim = wide.min(long * 0.6) * (0.4 + 0.25 * d) * tall.sqrt();
            let late = (u * (1. + 0.35 * b)).min(1.);
            self.plume(Sheet::Tongue, (seed + i as f32 * 3.1) % 17., late, c, n, &own, &|f| slim * (1. - 0.3 * f * f))
        }
    }
    /// A split in the ground from `a` to `b`, bent and bent again, as thin as a finger, on whatever height lies there.
    pub fn seam(&mut self, a: P3, b: P3, wide: [f32; 2], c: Hue, seed: f32) {
        let side = beside(less(b, a));
        let long = far(a, b);
        let n = self.many(7, 3);
        let at = |i: i32| {
            let f = i as f32 / n as f32;
            // The ends stay where the next piece takes up.
            let loose = (f * (1. - f) * 4.).sqrt() * long;
            let off = 0.2 * (noise(seed + (f * 2.6).floor()) - 0.5) + 0.13 * (noise(seed * 3. + i as f32) - 0.5);
            add(mix(a, b, f), mul(side, off * loose))
        };
        for i in 0..n {
            let f = i as f32 / n as f32;
            let w = (wide[0] + (wide[1] - wide[0]) * f) * (0.55 + 0.9 * noise(seed * 5. + i as f32));
            self.ribbon(at(i), at(i + 1), w, c, 0.02, 0.02)
        }
    }
    /// Cracks run out from `p`, glow and go dark from their far ends.
    pub fn fault(&mut self, p: P3, age: f32, r: f32, c: Hue, seed: f32) {
        if !(0. ..=1.42).contains(&age) {
            return;
        }
        for j in 0..self.many(9, 5) {
            let mut prev = p;
            let k = j as f32;
            let out = 0.55 + noise(k + 18.) * 0.62;
            let go = 0.13 + 0.12 * noise(k + 6.);
            for n in 1..=5 {
                let i = n as f32;
                let u = ease((age - 0.05 * noise(k + 2.)) / go);
                let a = 2.399 * k + seed + 0.62 * (noise(k * 7. + i) - 0.5) + 0.45 * noise(k + 17.);
                let q = self.around(p, a, u * r * out * i / 5., 0.044);
                let cool = 1. - ease((age - 0.34 + 0.055 * i) / 0.66);
                let low = cool * cool;
                let hot = [c[0], c[1] * (1. - 0.13 * i) * (0.12 + 0.88 * low), c[2] * (1. - 0.18 * i) * low];
                if cool > 0.01 && (self.solo || n % 2 == 0) {
                    let wide = |i: f32| r * 0.021 * (1. - i / 5.2);
                    self.seam(prev, q, [wide(i - 1.), wide(i)], ink(hot, 2.1 * cool * (1. - 0.1 * i)), k * 5. + i)
                }
                if n > 1 && n < 5 && (n + j) % 2 == 1 {
                    let b = (age - go * (i / 5.) - 0.02) / (0.46 + 0.24 * noise(k + i * 3.));
                    let tall = r * (0.62 - 0.095 * i) * (0.55 + 0.75 * noise(k * 3. + i));
                    if young(b) && (self.solo || j % 2 == 1) {
                        let lean = [a.sin() * 0.5, 0., a.cos() * 0.5];
                        self.tongue(q, tall, tall * 0.46, b, k * 2.3 + i, ink(c, 1.15), lean)
                    }
                }
                prev = q
            }
        }
    }
    /// The ground opens along `way`: a dark jagged cut, embers in it and fire leaping out of its wider places.
    #[allow(clippy::too_many_arguments)]
    pub fn split(&mut self, from: P3, way: P3, side: P3, long: f32, age: f32, size: f32, solo: bool) {
        const FIRE: Hue = [1., 0.2, 0.035];
        if !(0. ..=1.3).contains(&age) {
            return;
        }
        let n = if solo { 15 } else { 8 };
        let step = long / n as f32;
        let cool = 1. - ease((age - 0.25) / 0.8);
        let seed = from[0] * 3. + way[0] * 7.;
        let land = self.heights.clone();
        let at = |k: i32| {
            let f = k as f32;
            let p = add(from, mul(way, (f + 0.5 * (noise(f + seed) - 0.5)) * step));
            let off = if k > 0 { 0.62 * size * (noise(f * 3. + seed) - 0.5) } else { 0. };
            let p = add(p, mul(side, off));
            [p[0], land.floor(p[0], p[2]) + 0.05, p[2]]
        };
        for k in 0..n {
            let f = k as f32;
            let since = age - 0.014 * f;
            if since < 0. {
                break;
            }
            let p = at(k);
            let g = noise(f * 5. + seed);
            let wide = 0.17 * size * (1. - 0.7 * f / n as f32) * (0.6 + 0.8 * g);
            let hot = ink([1., 0.13 * cool + 0.02, 0.012], 1.5 * cool);
            self.seam(p, at(k + 1), [wide * 0.5; 2], hot, f * 7. + seed);
            let u = since / (0.3 + 0.3 * g);
            let tall = size * (2. - 0.9 * f / n as f32);
            for j in 0..if g > 0.3 && u < 1. { 2 } else { 0 } {
                let e = j as f32;
                let lean = mul(way, 0.25 + 0.4 * g);
                let c = ink(FIRE, if j == 1 { 0.95 } else { 0.6 });
                let high = tall * (0.35 + 0.9 * g) * (1. - 0.35 * e);
                self.tongue(p, high, size * (1.05 - 0.3 * e), u, f * 2.7 + e * 5., c, lean)
            }
            if k % 2 == 0 {
                self.toss(Stone::Clod, p, k, 57, since, 1.1 * size, 0.9 * size, 0.34 * size * cool, 0.)
            } else {
                self.dust(p, size * (0.7 + 1.5 * since), f, since / 0.9, [0.17, 0.12, 0.09])
            }
        }
    }
    /// Interlocked iron loops along `path`.
    pub fn chain(&mut self, path: Path, n: i32, seed: f32, size: f32) {
        let mut prev = path(0.);
        for j in 1..=n {
            let p = path(j as f32 / n as f32);
            let d = far(p, prev);
            if d > 0.014 {
                let k = j as f32;
                let spin = (j % 2) as f32 * TAU / 4. + 0.32 * (k * 0.49 + seed).sin() + seed;
                let row = aligned(mix(p, prev, 0.5), less(p, prev), spin, d * 1.31, 0.44 * size, [0.; 4]);
                self.stones[Stone::Link as usize].push(row)
            }
            prev = p
        }
    }
    /// A blow presses a torn patch about `r` metres wide into the soil.
    pub fn strike(&mut self, x: f32, z: f32, r: f32, force: f32, gain: f32) {
        self.field.ring(x, z, 0., r * 0.7, force, 0., gain);
        let k = (x * 3.).round() as i32 * 31 + (z * 3.).round() as i32;
        for i in 0..7 {
            let a = i as f32 * 0.9 + dice(i, k) * 0.7;
            let at = r * (0.55 + 0.4 * dice(i, k + 1));
            let lobe = r * (0.18 + 0.3 * dice(i, k + 2));
            let hard = force * (0.7 + 0.3 * dice(i, k + 3));
            self.field.ring(x + a.cos() * at, z + a.sin() * at, 0., lobe, hard, 0., gain)
        }
    }
    /// Dust driven out along the ground as far as the blow reaches.
    pub fn billow(&mut self, p: P3, age: f32, reach: f32, c: Hue) {
        let u = age / 0.95;
        if !young(u) {
            return;
        }
        let r = reach * (1. - (1. - u).powi(3));
        for i in 0..7 {
            let i = i as f32;
            let q = self.around(p, i * 0.9 + p[0], r * 0.85, 0.3 + 0.5 * u);
            self.puff(q, reach * (0.38 + 0.5 * u), i + p[2], 0.05 + 0.95 * u, c)
        }
        self.mark(RING, p, r * 2.5, 1., 0.1 + 0.9 * u, c, Some(p[0]));
        for i in 0..self.many(26, 9) {
            let i = i as f32;
            let q = self.around(p, i * 2.399, r * (0.72 + 0.34 * noise(i)), 0.12 + 0.35 * u);
            self.dust(q, reach * (0.16 + 0.24 * u), i, 0.08 + 0.9 * u, c)
        }
    }
}
