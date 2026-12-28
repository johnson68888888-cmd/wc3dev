//! The strokes the forge is drawn with: shafts, jets, pressure rings, lightning, dust, soot, sparks, broken ground and
//! the solid pieces of its great moves. Every list is rows of 16 floats that the client uploads as they are.
use super::{dice, field::Field, ink::place, sat};
pub use std::f32::consts::TAU;
pub type Hue = [f32; 3];
pub type P3 = [f32; 3];
pub const BLUE: Hue = [0.18, 0.62, 2.];
pub const CINDER: Hue = [1.8, 0.6, 0.12];
pub const AMBER: Hue = [2., 1.05, 0.25];
pub const MOLTEN: Hue = [2.1, 0.62, 0.1];
pub const GOLD: Hue = [2., 1.25, 0.32];
pub const VIOLET: Hue = [1.05, 0.22, 2.];
pub const SOLAR: Hue = [2.2, 1.35, 0.55];
pub const STARLIGHT: Hue = [1.25, 1.45, 1.9];
pub const GREY: Hue = [0.26, 0.25, 0.24];
pub const DUST: Hue = [0.2, 0.17, 0.13];
pub const VOLT: Hue = [0.16, 0.55, 1.9];
pub const PALE: Hue = [0.7, 1.1, 2.];
/// Pull on everything thrown: heavier than life, so that the pieces have weight at battle zoom.
const PULL: f32 = 17.;
/// Shapes of a bolt a second.
const BEAT: f32 = 19.;

/// The solid pieces, one draw each.
#[derive(Clone, Copy)]
pub enum Relic {
    Rock,
    Crust,
    Feather,
    Crystal,
    Core,
    Fang,
    Spire,
    Blade,
    Ring,
    Sword,
    Slab,
    Block,
    Claw,
}
pub const RELICS: usize = 13;
const ROOM: [usize; RELICS] = [520, 260, 70, 200, 24, 80, 130, 18, 6, 2, 220, 110, 12];

/// Ground that is no longer ground: the night over it, a chasm, glass, a pit.
#[derive(Clone, Copy)]
pub enum Sheet {
    Night,
    Chasm,
    Glass,
    Pit,
}
/// The little sun: place, radius, heat, how much of it is gone, the way it rolls, how far it has, and its whirl.
#[derive(Clone, Copy, Default)]
pub struct Sun {
    pub p: P3,
    pub r: f32,
    pub heat: f32,
    pub gone: f32,
    pub yaw: f32,
    pub turn: f32,
    pub whirl: f32,
}
/// What molten ground is made of: a star's gold, or the blue under the crust.
#[derive(Clone, Copy)]
pub enum Melt {
    Star,
    Night,
}

#[derive(Default)]
pub struct Storm {
    pub time: f32,
    pub eye: P3,
    pub beams: Vec<[f32; 16]>,
    pub jets: Vec<[f32; 16]>,
    pub rings: Vec<[f32; 16]>,
    pub dusts: Vec<[f32; 16]>,
    pub smokes: Vec<[f32; 16]>,
    pub sparks: Vec<[f32; 16]>,
    /// Quads: two points, half their widths as vectors, colour and strength.
    pub ribbons: Vec<[f32; 16]>,
    pub relics: [Vec<[f32; 16]>; RELICS],
    /// Walls of molten ground, raw rows as the water's: gold, then blue.
    pub walls: [Vec<[f32; 16]>; 2],
    pub gobs: Vec<[f32; 16]>,
    /// x, z and two dials, then three more and whether it is there.
    pub sheets: [[f32; 8]; 4],
    pub sun: Sun,
    /// Current, soot and melt on the ground.
    pub field: Field,
    pub heights: std::sync::Arc<super::ink::Land>,
    last: Option<(P3, P3)>,
    /// Where the light clings to each body, pose by pose, by unit kind.
    pub rigs: std::collections::BTreeMap<u16, Rig>,
    pub memory: super::forge::Memory,
    pub loom: super::loom::Loom,
    pub grand: super::grand::Grand,
    pub works: super::doom::Works,
    /// Where the next piece of ground was torn from, and which break it is.
    pub(super) torn: Option<P3>,
    /// Metres of the world to one of whatever is being drawn.
    pub lens: f32,
    /// Loose rock and slabs are pieces of the ground they came out of (show/sod.rs), and where the next one lay.
    pub loam: bool,
    pub lay: Option<[f32; 2]>,
    pub court: super::arcane::Memory,
    pub yard: super::forge::Yarn,
    /// The arcane court's houses in view.
    pub houses: Vec<super::arcane::halls::House>,
    /// Seconds since the last picture, and the hardest blow since then: x, z, power.
    pub dt: f32,
    pub jolt: [f32; 3],
}
/// Named points of one body: `rows` holds all of them for the first pose, then for the second.
#[derive(Default)]
pub struct Rig {
    pub names: Vec<String>,
    pub rows: Vec<P3>,
}
/// A body at the moment that is drawn: where it stands, and between which two of its baked poses.
pub struct Figure<'a> {
    rig: Option<&'a Rig>,
    pub pose: (usize, usize, f32),
    row: &'a [f32; 16],
    pub p: P3,
}
impl<'a> Figure<'a> {
    /// The same walk between two steps as the shader of the bodies takes, `back` steps before `row` was written.
    pub fn new(row: &'a [f32; 16], rig: Option<&'a Rig>, back: f32) -> Self {
        let mut pace = (row[15] / 512.).floor() / 16.;
        if pace >= 4. {
            pace = 4. - pace
        }
        let first = (row[12] / 20.).floor() * 20.;
        let mut key = row[12] - pace * back;
        if key < first && row[12] < 80. {
            key = if first == 0. || first == 60. { key + 19. } else { first }
        }
        let low = key.max(0.).floor();
        Self {
            rig,
            pose: (low as usize, key.max(0.).ceil() as usize, key.max(0.) - low),
            row,
            p: [row[3] + back * row[13], row[7] + back * row[4], row[11] + back * row[14]],
        }
    }
    /// The row its body is drawn from.
    pub fn frame(&self) -> [f32; 16] {
        *self.row
    }
    /// The pose it is in, between two of the baked ones.
    pub fn key(&self) -> f32 {
        self.pose.0 as f32 + self.pose.2
    }
    /// Where a named point would be, stood it here in pose `key`.
    pub fn posed(&self, name: &str, key: f32) -> Option<P3> {
        let key = key.max(0.);
        Figure { pose: (key.floor() as usize, key.ceil() as usize, key.fract()), ..*self }.on(name)
    }
    pub fn has(&self, name: &str) -> bool {
        self.rig.is_some_and(|r| r.names.iter().any(|n| n == name))
    }
    fn point(&self, i: usize) -> Option<P3> {
        let r = self.rig?;
        let n = r.names.len();
        let [x, y, z] = part(*r.rows.get(self.pose.0 * n + i)?, *r.rows.get(self.pose.1 * n + i)?, self.pose.2);
        let w = self.row;
        Some([self.p[0] + w[0] * x + w[2] * z, self.p[1] + w[5] * y, self.p[2] + w[8] * x + w[10] * z])
    }
    /// Where a named point of the body is.
    pub fn on(&self, name: &str) -> Option<P3> {
        self.point(self.rig?.names.iter().position(|n| n == name)?)
    }
    /// All points of one set: `hem0`, `hem1` and so on.
    pub fn set(&self, name: &str) -> Vec<P3> {
        let Some(r) = self.rig else { return vec![] };
        let own =
            |n: &String| n.strip_prefix(name).is_some_and(|k| !k.is_empty() && k.bytes().all(|b| b.is_ascii_digit()));
        (0..r.names.len()).filter(|&i| own(&r.names[i])).filter_map(|i| self.point(i)).collect()
    }
}
/// Three axes of `size`, rolled, then pitched, then turned.
pub fn spun(size: P3, yaw: f32, pitch: f32, roll: f32) -> [P3; 3] {
    let ((sy, cy), (sx, cx), (sz, cz)) = (yaw.sin_cos(), pitch.sin_cos(), roll.sin_cos());
    let turn = |v: P3| {
        let a = [v[0] * cz - v[1] * sz, v[0] * sz + v[1] * cz, v[2]];
        let b = [a[0], a[1] * cx - a[2] * sx, a[1] * sx + a[2] * cx];
        [b[0] * cy + b[2] * sy, b[1], -b[0] * sy + b[2] * cy]
    };
    [[size[0], 0., 0.], [0., size[1], 0.], [0., 0., size[2]]].map(turn)
}
/// A piece with its middle at `p`, its length along `dir`, turned `spin` about it.
pub fn aligned(p: P3, dir: P3, spin: f32, long: f32, wide: f32, own: [f32; 4]) -> [f32; 16] {
    let y = unit(dir);
    // The shortest turn that brings up to `y`.
    let k = 1. + y[1];
    let (x, z) = if k < 1e-4 {
        ([1., 0., 0.], [0., 0., -1.])
    } else {
        ([1. - y[0] * y[0] / k, -y[0], -y[0] * y[2] / k], [-y[0] * y[2] / k, -y[2], 1. - y[2] * y[2] / k])
    };
    let (s, c) = spin.sin_cos();
    let (a, b) = (add(mul(x, c), mul(z, -s)), add(mul(x, s), mul(z, c)));
    place(p, mul(a, wide), mul(y, long), mul(b, wide), own)
}
pub fn add(a: P3, b: P3) -> P3 {
    [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}
pub fn mul(a: P3, k: f32) -> P3 {
    a.map(|v| v * k)
}
pub fn less(a: P3, b: P3) -> P3 {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}
pub fn dot(a: P3, b: P3) -> f32 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}
pub fn cross(a: P3, b: P3) -> P3 {
    [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}
pub fn unit(a: P3) -> P3 {
    mul(a, 1. / dot(a, a).sqrt().max(1e-6))
}
/// The point `u` 0..1 of the way from `a` to `b`.
pub fn part(a: P3, b: P3, u: f32) -> P3 {
    add(a, mul(less(b, a), sat(u)))
}
pub fn fade(a: f32, life: f32) -> f32 {
    (1. - a / life).max(0.)
}
pub fn out3(k: f32) -> f32 {
    1. - (-k).exp()
}
/// 0..1 while `t` goes from `a` to `b`.
pub fn way(t: f32, a: f32, b: f32) -> f32 {
    sat((t - a) / (b - a))
}
pub fn card(p: P3, wide: f32, dir: P3, long: f32, seed: f32, tint: Hue, u: f32) -> [f32; 16] {
    [p[0], p[1], p[2], wide, dir[0], dir[1], dir[2], long, seed, 0., 0., 0., tint[0], tint[1], tint[2], u]
}
impl Storm {
    pub fn begin(&mut self, eye: P3, x: f32, z: f32, dt: f32) {
        self.eye = eye;
        self.field.fade = super::field::FIRE;
        self.field.centre(x, z);
        self.field.dry(dt);
        for l in [
            &mut self.beams,
            &mut self.jets,
            &mut self.rings,
            &mut self.dusts,
            &mut self.smokes,
            &mut self.sparks,
            &mut self.ribbons,
        ] {
            l.clear()
        }
        self.relics.iter_mut().chain(&mut self.walls).for_each(Vec::clear);
        self.gobs.clear();
        self.grand.clear();
        self.loom.clear();
        self.works.clear();
        self.yard.clear();
        self.lens = 1.;
        self.loam = false;
        self.lay = None;
        self.dt = dt;
        self.jolt = [0.; 3];
        self.sheets = Default::default();
        self.sun = Sun::default();
        self.last = None
    }
    pub fn lay(&mut self, kind: Sheet, x: f32, z: f32, a: f32, b: f32, [c, d, e]: P3) {
        self.sheets[kind as usize] = [x, z, a, b, c, d, e, 1.]
    }
    /// A torn wall of melt. `run` delays its far end.
    pub fn wall(&mut self, of: Melt, c: super::Curtain, run: f32) {
        let list = &mut self.walls[of as usize];
        if c.age > 0. && c.age < c.rise + c.hang + c.fall + run && list.len() < 24 {
            list.push([
                c.x, c.z, c.yaw, c.rx, c.rz, c.high, c.out, c.age, c.rise, c.hang, c.fall, c.seed, run, 0., 0., 0.,
            ])
        }
    }
    /// Gobs of melt off a jet: they rise with it, hang, and rain back.
    #[allow(clippy::too_many_arguments)]
    pub fn gobs(&mut self, x: f32, z: f32, a: f32, n: i32, high: f32, k: i32) {
        if a <= 0. {
            return;
        }
        // Up fast, a breath at the top, and down.
        let up = a.min(0.36);
        let hold = (a - up).min(0.2);
        let t = up * 1.25 + hold * 0.12 + (a - up - hold) * 1.2;
        for i in 0..n {
            let j = i + k * 23;
            let (d, c) = (i as f32 * 2.4 + k as f32).sin_cos();
            let lift = (2. * PULL * high).sqrt() * (0.5 + 0.55 * dice(j, 121));
            if t > 2. * lift / PULL || self.gobs.len() >= 160 {
                continue;
            }
            let out = (0.6 + 2.6 * dice(j, 122)) * (0.5 + high * 0.1);
            let (wx, wz) = (x + c * out * t, z + d * out * t);
            let y = self.floor(wx, wz) + lift * t - 0.5 * PULL * t * t;
            let v = [c * out, lift - PULL * t, d * out];
            let speed = dot(v, v).sqrt();
            let size = (0.13 + 0.42 * dice(j, 123).powi(3)) * (1. - 0.3 * t);
            if size < 0.02 {
                continue;
            }
            let long = 1. + (speed * 0.11).min(1.6);
            let heat = [1. - t * 0.8, 0., 0., 0.];
            self.gobs.push(super::ink::rod([wx, y, wz], unit(v), size / long.sqrt(), size * long, heat))
        }
    }
    /// A plate of the world's crust at (x, z), its broad side towards `turn`: it stands, topples outwards, goes under.
    #[allow(clippy::too_many_arguments)]
    pub fn crust(&mut self, x: f32, z: f32, turn: f32, a: f32, size: f32, seed: i32, stands: f32) {
        self.shard(x, z, turn, [a, size, stands, 0.35], seed)
    }
    /// The same with no fire under it.
    #[allow(clippy::too_many_arguments)]
    pub fn crust_cold(&mut self, x: f32, z: f32, turn: f32, a: f32, size: f32, seed: i32, stands: f32) {
        self.shard(x, z, turn, [a, size, stands, 0.], seed)
    }
    pub fn shard(&mut self, x: f32, z: f32, turn: f32, [a, size, stands, hot]: [f32; 4], seed: i32) {
        if a <= 0. || a > stands + 1.9 {
            return;
        }
        let up = out3(a * 15.);
        let hop = 0.35 * size * (std::f32::consts::PI * way(a, 0., 0.32)).sin();
        let fall = way(a, stands, stands + 0.34).powi(2);
        let tip = 0.12 + 0.3 * dice(seed, 1) + (1.25 - 0.2 * dice(seed, 2)) * fall;
        let ((d, c), (sn, cs)) = (turn.sin_cos(), tip.sin_cos());
        let top = [c * sn, cs, d * sn];
        let under = size * (0.55 * (1. - up) + 0.6 * way(a, stands + 0.7, stands + 1.9).powi(2));
        let p = [x, self.floor(x, z) + hop * (1. - fall) - under, z];
        let heat = hot * (-a * 1.2).exp();
        self.from(x, z, seed);
        self.pose(Relic::Slab, add(p, mul(top, size * 0.17)), [c * cs, -sn, d * cs], top, size, heat);
        self.shed(x, z, a, size, seed)
    }
    /// What runs off a slab as it stands up: crumbs of the same ground and the dry dust of it.
    fn shed(&mut self, x: f32, z: f32, a: f32, size: f32, seed: i32) {
        if a > 1. || size < 1.2 {
            return;
        }
        for i in 0..3 {
            let j = seed + i * 53;
            let (d, c) = (dice(j, 61) * TAU).sin_cos();
            let far = size * 0.3 * dice(j, 62) + (0.8 + 1.8 * dice(j, 63)) * a;
            let (px, pz) = (x + c * far, z + d * far);
            let up = size * (0.45 + 0.4 * dice(j, 64)) + (3. + 3. * dice(j, 65)) * a - 0.5 * PULL * a * a;
            let big = size * (0.07 + 0.11 * dice(j, 66).powi(2)) * (1. - way(a, 0.8, 1.));
            let p = [px, self.floor(px, pz) + up.max(big * 0.2), pz];
            let turn = a.min(0.7) * (4. + 6. * dice(j, 67));
            self.from(x + c, z + d, j);
            self.rubble(Relic::Rock, p, [big; 3], turn + d, turn, c, 0.)
        }
        if a < 0.8 && seed % 2 == 0 {
            let p = [x, self.floor(x, z) + size * (0.55 - 0.5 * a), z];
            self.puff(p, size * (0.5 + 0.7 * a), seed, 0.2 + a, DUST)
        }
    }
    pub fn floor(&self, x: f32, z: f32) -> f32 {
        self.heights.floor(x * self.lens, z * self.lens) / self.lens
    }
    /// A shaft `w` metres across with its glow, `u` 0..1 its age.
    pub fn beam(&mut self, a: P3, b: P3, w: f32, tint: Hue, seed: f32, u: f32) {
        let d = less(b, a);
        let long = dot(d, d).sqrt();
        if (0. ..1.).contains(&u) && long >= 0.05 && self.beams.len() < 64 {
            self.beams.push(card(a, w, mul(d, 1. / long), long, seed, tint, u))
        }
    }
    /// Fire streaming from `p` along `d`, `long` metres and `w` wide.
    #[allow(clippy::too_many_arguments)]
    pub fn jet(&mut self, p: P3, d: P3, long: f32, w: f32, tint: Hue, seed: i32, u: f32) {
        if (0. ..1.).contains(&u) && long >= 0.05 && self.jets.len() < 220 {
            // The web keeps the length of `d` in the card.
            let k = dot(d, d).sqrt();
            self.jets.push(card(p, w, unit(d), long * k, seed as f32, tint, u))
        }
    }
    /// A pressure front `r` metres out on the ground.
    pub fn ring(&mut self, p: P3, r: f32, tint: Hue, seed: i32, u: f32) {
        if (0. ..1.).contains(&u) && self.rings.len() < 40 {
            self.rings.push(card([p[0], p[1] + 0.07, p[2]], r * 2.3, [0.; 3], r * 2.3, seed as f32, tint, u))
        }
    }
    pub fn glow(&mut self, p: P3, size: f32, tint: Hue, power: f32) {
        if power <= 0.01 {
            return;
        }
        // Towards the eye and smaller by as much, so that the ground does not cut a line through a great one.
        let to = less(self.eye, p);
        let off = size * (0.42 + 0.9 * sat((size - 3.) / 4.));
        let u = (off / dot(to, to).sqrt()).min(0.62);
        self.light(add(p, mul(to, u)), size * (1. - u), size * (1. - u), mul(tint, power))
    }
    fn light(&mut self, p: P3, w: f32, h: f32, tint: Hue) {
        if self.sparks.len() < 420 {
            self.sparks.push(card(p, w, [0.; 3], h, 0., tint, 1.))
        }
    }
    /// A spark: `hot` 0..1 runs from deep red to gold, `long` stretches it upright.
    pub fn spark(&mut self, p: P3, size: f32, power: f32, hot: f32, long: f32) {
        if power > 0.01 {
            let ink = [power * 1.5, power * (0.16 + 0.62 * hot), power * (0.012 + 0.2 * hot * hot)];
            self.light(p, size, size * long, ink)
        }
    }
    pub fn dust(&mut self, p: P3, size: f32, seed: i32, u: f32) {
        self.puff(p, size, seed, u, DUST)
    }
    pub fn puff(&mut self, p: P3, size: f32, seed: i32, u: f32, tint: Hue) {
        if u > 0. && u < 1. && self.dusts.len() < 480 {
            self.dusts.push(card(p, size, [0.; 3], size, seed as f32, tint, u))
        }
    }
    pub fn smoke(&mut self, p: P3, size: f32, seed: i32, u: f32) {
        if u > 0. && u < 1. && self.smokes.len() < 120 {
            self.smokes.push(card(p, size, [0.; 3], size, seed as f32, [1.; 3], u))
        }
    }
    /// Smoke with no fire under it.
    pub fn fumes(&mut self, p: P3, size: f32, seed: i32, u: f32) {
        if u > 0. && u < 1. && self.smokes.len() < 120 {
            self.smokes.push(card(p, size, [0.; 3], size, seed as f32, [0.; 3], u))
        }
    }
    /// One point of a ribbon and half its width as a vector. The first begins a new one.
    pub fn point(&mut self, first: bool, p: P3, d: P3, ink: Hue, alpha: f32) {
        if !first
            && let Some((a, w)) = self.last
            && self.ribbons.len() < 4800
        {
            self.ribbons.push([
                a[0], a[1], a[2], p[0], p[1], p[2], w[0], w[1], w[2], d[0], d[1], d[2], ink[0], ink[1], ink[2], alpha,
            ])
        }
        self.last = Some((p, d))
    }
    #[allow(clippy::too_many_arguments)]
    fn stroke(&mut self, a: P3, b: P3, k: i32, wide: f32, rough: f32, alpha: f32, ink: Hue, reach: f32) {
        let d = less(b, a);
        let far = dot(d, d).sqrt();
        if far < 0.05 || alpha < 0.02 {
            return;
        }
        let n = ((far / (0.1 + 0.035 * far)).ceil() as i32).clamp(6, 34);
        // A thread, however strong: near the eye it would be a bar.
        let to = less(self.eye, a);
        let wide = wide.min(0.0045 * dot(to, to).sqrt());
        let s = unit(cross(d, to));
        let up = unit(cross(s, d));
        // Kinks within kinks: each finer run of them half as wide.
        let bend = |u: f32, c: i32| {
            let (mut sum, mut many, mut high) = (0., 2.6, 1.);
            for o in 0..4 {
                let x = u * many + 0.37 * o as f32;
                let i = x as i32;
                let at = |i: i32| dice(k.wrapping_mul(57) + i * 7 + o, c) - 0.5;
                sum += (at(i) + (at(i + 1) - at(i)) * x.fract()) * high;
                (many, high) = (many * 2.3, high * 0.52)
            }
            sum
        };
        let at = |i: i32| {
            let u = reach.min(i as f32 / n as f32);
            let slack = (6. * u * (1. - u)).min(1.) * rough * 1.7;
            add(add(a, mul(d, u)), add(mul(s, bend(u, 201) * slack), mul(up, bend(u, 202) * slack * 0.7)))
        };
        let end = ((reach * n as f32).ceil() as i32).min(n);
        let (mut old, mut q) = (at(0), at(0));
        for i in 0..=end {
            let next = at((i + 1).min(end));
            let v = i as f32 / end.max(1) as f32;
            let w = wide * (0.55 + 0.45 * dice(i + k, 203)) * (1.15 - 0.9 * v * v) * (v * 9. + 0.35).min(1.);
            // Square to its own way here, so that a kink does not pinch it. Above 4 the ribbon knows it for a bolt.
            let across = unit(cross(less(next, old), less(self.eye, q)));
            self.point(i == 0, q, mul(across, w * 2.6), ink, 4. + alpha);
            (old, q) = (q, next)
        }
    }
    /// A bolt of `power` (1: a tower's) that jumps to a new shape many times a second. Limbs fork off a strong one.
    #[allow(clippy::too_many_arguments)]
    pub fn arc(&mut self, a: P3, b: P3, seed: i32, power: f32, alpha: f32, ink: Hue, reach: f32) {
        if alpha <= 0.02 {
            return;
        }
        let k = (self.time * BEAT) as i32 * 31 + seed;
        let d = less(b, a);
        let far = dot(d, d).sqrt();
        let rough = (far * 0.09).min(1.5) * (0.7 + 0.3 * power);
        self.stroke(a, b, k, 0.17 * power, rough, alpha, ink, reach);
        self.stroke(a, b, k + 5, 0.06 * power, rough * 1.5, alpha * 0.75, ink, reach);
        if power < 0.7 {
            return;
        }
        for i in 0..(3. + power * 2.).ceil() as i32 {
            let u = 0.15 + 0.75 * dice(k + i, 211);
            if u > reach {
                continue;
            }
            let from = add(a, mul(d, u));
            let long = far * (0.12 + 0.2 * dice(k + i, 212));
            let (z, x) = (dice(k + i, 213) * TAU).sin_cos();
            let to = add(from, [x * long, -long * dice(k + i, 214), z * long]);
            self.stroke(from, to, k + 9 + i, 0.05 * power, rough * 0.6, alpha * 0.6, ink, 1.)
        }
    }
    /// Short arcs crawling over a body `r` metres round `p`.
    pub fn crawl(&mut self, p: P3, r: f32, seed: i32, n: i32, alpha: f32, ink: Hue) {
        let k = (self.time * 13.) as i32 * 17 + seed;
        for i in 0..n {
            if dice(k + i, 221) > 0.62 {
                continue;
            }
            let (a, b) = (dice(k + i, 222) * TAU, dice(k + i, 223) * 3. - 1.5);
            let c = a + 0.5 + dice(k + i, 224) * 1.1;
            let e = b + (dice(k + i, 225) - 0.5) * 1.6;
            let on = |u: f32, v: f32| add(p, mul([u.cos() * v.cos(), v.sin(), u.sin() * v.cos()], r));
            self.stroke(on(a, b), on(c, e), k + i * 3, 0.045 + r * 0.012, r * 0.28, alpha, ink, 1.)
        }
    }
    /// What it leaves on the ground between two radii: current, melt, and soot.
    #[allow(clippy::too_many_arguments)]
    pub fn scorch(&mut self, x: f32, z: f32, r: f32, volt: f32, melt: f32, gain: f32, soot: f32) {
        self.field.mark(x, z, [0., r], [volt, soot, melt], gain)
    }
    /// The next solid piece came out of the ground at (x, z). It keeps that paint and its own shape wherever it flies.
    pub fn from(&mut self, x: f32, z: f32, seed: i32) {
        self.torn = Some([x * self.lens, z * self.lens, seed.rem_euclid(997) as f32])
    }
    fn piece(&mut self, kind: Relic, mut row: [f32; 16]) {
        if self.loam && matches!(kind, Relic::Rock | Relic::Crust | Relic::Slab | Relic::Block) {
            self.torn = None;
            return super::doom::torn_ground(self, kind, &row);
        }
        if !matches!(kind, Relic::Feather | Relic::Blade | Relic::Ring | Relic::Sword | Relic::Claw) {
            let [x, z, seed] = self.torn.take().unwrap_or([row[3] * self.lens, row[11] * self.lens, 0.]);
            row[13..].copy_from_slice(&[x, z, seed])
        }
        let list = &mut self.relics[kind as usize];
        if list.len() < ROOM[kind as usize] {
            list.push(row)
        }
    }
    /// A loose rock or a slab of the floor: size along its own axes, turned, pitched and rolled.
    #[allow(clippy::too_many_arguments)]
    pub fn rubble(&mut self, kind: Relic, p: P3, size: P3, yaw: f32, pitch: f32, roll: f32, heat: f32) {
        if size[0] <= 0.01 {
            return self.torn = None;
        }
        let [x, y, z] = spun(size, yaw, pitch, roll);
        self.piece(kind, place(p, x, y, z, [heat, 0., 0., 0.]))
    }
    /// A solid piece with its middle at `p`, its length along `dir`, turned `spin` about it.
    #[allow(clippy::too_many_arguments)]
    pub fn put(&mut self, kind: Relic, p: P3, dir: P3, spin: f32, long: f32, wide: f32, heat: f32) {
        if long < 0.02 || wide < 0.02 {
            return self.torn = None;
        }
        self.piece(kind, aligned(p, dir, spin, long, wide, [heat, 0., 0., 0.]))
    }
    /// A solid piece looking along `fwd` with its top towards `up`.
    pub fn pose(&mut self, kind: Relic, p: P3, fwd: P3, up: P3, size: f32, heat: f32) {
        self.mirror(kind, p, fwd, up, size, heat, 1.)
    }
    /// The same for the left hand when `hand` is -1.
    #[allow(clippy::too_many_arguments)]
    pub fn mirror(&mut self, kind: Relic, p: P3, fwd: P3, up: P3, size: f32, heat: f32, hand: f32) {
        if size < 0.02 {
            self.torn = None
        } else {
            let x = mul(cross(up, fwd), hand);
            self.piece(kind, place(p, mul(x, size), mul(up, size), mul(fwd, size), [heat, 0., 0., 0.]))
        }
    }
    /// Loose rock thrown from (x, z), up to `out` m/s. It lands, rolls out and sinks.
    #[allow(clippy::too_many_arguments)]
    pub fn throw_rock(&mut self, x: f32, z: f32, a: f32, n: i32, size: f32, out: f32, k: i32, heat: f32) {
        if a <= 0. || a > 1.7 {
            return;
        }
        for i in 0..n {
            let j = i + k * 31;
            let turn = i as f32 * 2.4 + k as f32;
            let speed = out * (0.35 + 0.65 * dice(j, 11));
            let lift = 4.6 + 5.4 * dice(j, 12);
            let air = 2. * lift / PULL;
            let t = a.min(air);
            let far = speed * (t + (a - air).clamp(0., 0.3) * 0.5);
            let (c, d) = (turn.cos(), turn.sin());
            let (wx, wz) = (x + c * far, z + d * far);
            let gone = super::glide((a - 1.15) / 0.5);
            let s = size * (0.3 + 0.7 * dice(j, 13).powi(2)) * (1. - gone);
            let spin = t * (5. + 6. * dice(i, 14));
            let y = self.floor(wx, wz) + lift * t - 0.5 * PULL * t * t;
            self.from(x + c * 0.5, z + d * 0.5, j);
            self.rubble(Relic::Rock, [wx, y, wz], [s; 3], turn, spin, spin * 0.7, heat * (1. - a * 0.8))
        }
    }
    /// Sparks from the same place, faster and lighter than the rock.
    pub fn throw_sparks(&mut self, x: f32, z: f32, a: f32, n: i32, out: f32, k: i32) {
        if a <= 0. || a > 1.1 {
            return;
        }
        for i in 0..n {
            let j = i + k * 17;
            let turn = i as f32 * 2.4 + k as f32;
            let life = 0.45 + 0.6 * dice(j, 21);
            if a > life {
                continue;
            }
            let r = out * (0.3 + 0.7 * dice(j, 22)) * a * (1. - 0.35 * a);
            let h = (5. + 8. * dice(j, 23)) * a - 0.5 * PULL * a * a;
            let (wx, wz) = (x + turn.cos() * r, z + turn.sin() * r);
            self.spark([wx, self.floor(wx, wz) + h.max(0.05), wz], 0.1, 4. * (1. - a / life), 0.75 - a * 0.5, 1.6)
        }
    }
    /// A plate of ground heaved up on edge at (x, z), leaning away along `turn`. It drops back and sinks.
    #[allow(clippy::too_many_arguments)]
    pub fn plate(&mut self, x: f32, z: f32, turn: f32, a: f32, big: f32, seed: i32, heat: f32) {
        if a <= 0. || a > 2.2 {
            return;
        }
        let up = (a / 0.07).min(1.);
        let sink = (a - 1.2).max(0.) * 1.4;
        let tip = 0.25 + 0.95 * (-a * 2.1).exp() + 0.25 * dice(seed, 9);
        let hop = (0.16 * ((a / 0.34).min(1.) * std::f32::consts::PI).sin()).max(0.) * big;
        let y = self.floor(x, z) + 0.02 * up + hop - sink;
        let size = [big * up, 1.1, big * 1.25];
        self.from(x, z, seed);
        self.rubble(Relic::Crust, [x, y, z], size, -turn, 0., tip, heat * (-a * 1.6).exp())
    }
}
