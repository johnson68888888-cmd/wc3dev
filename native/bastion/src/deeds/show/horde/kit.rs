//! Capped horde buffers, layer order and common colours and sampling.
mod fractures;
mod particles;
mod stones;
mod trails;
use super::super::{
    dice,
    field::Field,
    ink::Land,
    sod,
    storm::{P3, Rig, TAU, add, aligned, billboard, card, cross, dot, less, mul, spun, unit},
};
pub use super::super::{glide as ease, sat};
pub use super::ground::{Chunks, DustRing};
use super::vision::VISIONS;
pub use super::vision::{Veil, Vision};
pub use fractures::cracks;
use std::sync::Arc;
pub use stones::Toss;

pub struct Paint {
    seed: f32,
    fade: f32,
    tint: Hue,
}
pub fn paint(seed: f32, fade: f32, tint: Hue) -> Paint {
    Paint { seed, fade, tint }
}
pub const FISSURE: Hue = [1., 0.2, 0.035];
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

pub struct Scatter {
    pub seed: i32,
    pub kind: Spray,
    pub count: i32,
}
impl Spray {
    pub fn scatter(self, seed: i32, count: i32) -> Scatter {
        Scatter { seed, kind: self, count }
    }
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
    pub(super) fn remaining(&self) -> usize {
        self.room - self.rows.len()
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
    /// Commands for the client's skill bank follow the drawable layers in raid_rows.
    pub borrowed: Pool,
    pub(super) vigil: super::passing::Vigil,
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
            borrowed: Pool::new(64),
            vigil: Default::default(),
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
pub use crate::deeds::show::storm::mul as ink;
pub fn rare(i: i32, k: i32) -> f32 {
    dice(i, k).powf(2.5)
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
        self.borrowed.rows.clear();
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
        .chain([&self.borrowed])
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
}
