//! Draw buffers, transforms and coloured strokes shared by the forge, court and calamities.
use super::{dice, field::Field, ink::place, sat};
#[path = "horde/shared/debris.rs"]
mod debris;
#[path = "horde/shared/figure.rs"]
mod figure;
#[path = "horde/shared/lightning.rs"]
mod lightning;
#[path = "horde/shared/melt.rs"]
mod melt;
pub use figure::{Figure, Rig};
pub(super) use melt::Jet;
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
pub(super) fn spun_row(p: P3, size: P3, yaw: f32, pitch: f32, roll: f32, own: [f32; 4]) -> [f32; 16] {
    let [x, y, z] = spun(size, yaw, pitch, roll);
    place(p, x, y, z, own)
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

pub(super) fn billboard(p: P3, size: f32, seed: f32, tint: Hue, u: f32) -> [f32; 16] {
    card(p, size, [0.; 3], size, seed, tint, u)
}
pub(super) fn cloud<const CAP: usize>(rows: &mut Vec<[f32; 16]>, p: P3, size: f32, seed: f32, u: f32, tint: Hue) {
    if u > 0. && u < 1. && rows.len() < CAP {
        rows.push(billboard(p, size, seed, tint, u))
    }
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
        cloud::<480>(&mut self.dusts, p, size, seed as f32, u, tint)
    }
    pub fn smoke(&mut self, p: P3, size: f32, seed: i32, u: f32) {
        cloud::<120>(&mut self.smokes, p, size, seed as f32, u, [1.; 3])
    }
    /// Smoke with no fire under it.
    pub fn fumes(&mut self, p: P3, size: f32, seed: i32, u: f32) {
        cloud::<120>(&mut self.smokes, p, size, seed as f32, u, [0.; 3])
    }
}
