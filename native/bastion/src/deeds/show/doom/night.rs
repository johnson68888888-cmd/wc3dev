//! The night layers, corona, swords and cuts in the air.
mod blade;
mod glass;
use super::super::super::doom::Stunt;
use super::blood::Red;
use super::*;
pub use blade::{armed, breathe};
pub use glass::{Crag, Stone, Wreck, jut};

/// The lists in the order of the client's layers.
#[derive(Clone, Copy)]
enum Thing {
    Fire,
    Gob,
    Shard,
    Spire,
    Crag,
    Crescent,
    Arc,
    Sword,
    Sheath,
    Cut,
    Shade,
    Lens,
    Maw,
    Heart,
    Eye,
}
const THINGS: usize = 15;
const ROOM: [usize; THINGS] = [34, 420, 900, 190, 64, 24, 16, 12, 14, 160, 6, 1, 1, 2, 4];
#[derive(Default)]
pub struct Night {
    pub lists: [Vec<[f32; 16]>; THINGS],
}
impl Night {
    pub(super) fn rows(&mut self) -> impl Iterator<Item = (Row, &mut Vec<[f32; 16]>)> {
        self.lists.iter_mut().enumerate().map(|(i, l)| (if i == 0 { Row::Wall } else { Row::Solid }, l))
    }
    fn add(&mut self, of: Thing, row: [f32; 16]) {
        let list = &mut self.lists[of as usize];
        if list.len() < ROOM[of as usize] {
            list.push(row)
        }
    }
}
pub const COLD: Hue = [0.62, 0.6, 1.];
pub const DARK: Hue = [0.34, 0.1, 0.85];
pub const CORONA: Hue = [1., 0.46, 0.1];
type Hue = super::super::storm::Hue;

/// The sword's own measures along its blade: where the edge begins, its point, and how far its fire reaches.
const ROOT: f32 = 2.9;
const TIP: f32 = 10.5;
const FIRE: f32 = 13.5;
/// Awake he is as many times his size, and his sword as many times as thick and as long.
const GROWN: f32 = 1.32;
const BRANDED: [f32; 2] = [1.18, 1.32];
const SHADE: f32 = 1.15;

/// A ring of fire torn up `r` metres round, `high`, stretched to `long` along `yaw`, its lip thrown `out`.
#[derive(Clone, Copy)]
pub struct Ring {
    pub r: f32,
    pub high: f32,
    pub long: f32,
    pub yaw: f32,
    pub out: f32,
}
pub fn round(r: f32, high: f32, out: f32) -> Ring {
    Ring { r, high, long: r, yaw: 0., out }
}
/// How the cut in the air is: how much of its length is drawn, metres its halves have slipped and it draws the picture
/// in, half its height, heat of the hair and of the lips.
#[derive(Clone, Copy, Default)]
pub struct Rift {
    pub drawn: f32,
    pub slip: f32,
    pub sucks: f32,
    pub gape: f32,
    pub line: f32,
    pub heat: f32,
}
impl Mark {
    /// Place `ahead` and `right` of where the sign was made, `turn` off its yaw.
    pub fn from(&self, ahead: f32, right: f32, turn: f32) -> (f32, f32) {
        let (s, c) = (self.yaw + turn).sin_cos();
        (self.p[0] + s * ahead - c * right, self.p[2] + c * ahead + s * right)
    }
    /// Seconds since its maker was broken off, at the age `a`.
    pub fn broke(&self, a: f32) -> Option<f32> {
        self.cut.map(|c| a - c)
    }
}
/// Place and axes of something that is held.
#[derive(Clone, Copy)]
pub struct Frame {
    pub p: P3,
    pub axes: [P3; 3],
}
impl Frame {
    fn row(&self, size: P3, own: [f32; 4]) -> [f32; 16] {
        let [x, y, z] = self.axes;
        ink::place(self.p, mul(x, size[0]), mul(y, size[1]), mul(z, size[2]), own)
    }
    /// The same thing `u` 0..1 of the way to where `to` is.
    fn towards(&self, to: &Self, u: f32) -> Self {
        let y = super::super::storm::unit(part(self.axes[1], to.axes[1], u));
        let x = part(self.axes[0], to.axes[0], u);
        let x = super::super::storm::unit(less(x, mul(y, dot(x, y))));
        Self { p: part(self.p, to.p, u), axes: [x, y, cross(x, y)] }
    }
}
impl Storm {
    /// One jolt of the ground `at` seconds after a sign that is `a` old.
    pub fn thud(&mut self, x: f32, z: f32, a: f32, at: f32, power: f32) {
        if a >= at && a <= at + self.dt && power > self.jolt[2] {
            self.jolt = [x * self.lens, z * self.lens, power]
        }
    }
    /// A drop of the corona's fire, drawn out along its velocity.
    pub fn ember(&mut self, p: P3, v: P3, size: f32, heat: f32) {
        if size < 0.02 {
            return;
        }
        self.works.night.add(Thing::Gob, droplet(p, v, size, heat))
    }
    /// Fire of the corona torn up from a ring, `b` seconds after.
    pub fn corona(&mut self, x: f32, z: f32, b: f32, w: Ring, seed: i32) {
        if b <= 0. || b > 1.1 {
            return;
        }
        let (rise, hang, fall) = (0.12, 0.1, 0.62);
        if b < rise + hang + fall {
            let own = [0., self.lens, 0., 0.];
            let row = [x, z, w.yaw, w.r, w.long, w.high, w.out, b, rise, hang, fall, seed as f32];
            let mut all = [0.; 16];
            all[..12].copy_from_slice(&row);
            all[12..].copy_from_slice(&own);
            self.works.night.add(Thing::Fire, all)
        }
        for (_, j, turn) in sectors(16, seed, 5) {
            let v = 3. + 9. * dice(j, 2);
            let lift = w.high * (1.2 + 1.6 * dice(j, 3));
            let (dx, dz) = turned(turn, 1.);
            let (px, pz) = (x + dx * (w.r + v * b), z + dz * (w.r + v * b));
            let floor = self.floor(px, pz);
            let y = floor + lift * b - 11. * b * b;
            if y >= floor {
                let size = 0.75 * (0.3 + 0.7 * dice(j, 4).powi(2)) * sat((1.1 - b) * 2.4);
                self.ember([px, y, pz], [dx * v, lift - 22. * b, dz * v], size * 0.8, 0.75 - 0.2 * b)
            }
        }
    }
    /// Earth and dust thrown up at (x, z).
    pub fn stirred(&mut self, x: f32, z: f32, b: f32, size: f32, n: i32, seed: i32) {
        if b <= 0. {
            return;
        }
        self.hurl([x, z], size * 0.4, b, Fragments { n, speed: 5. + size * 2., size: size * 0.45 }, seed);
        if b >= 1.1 {
            return;
        }
        for i in 0..3 {
            let (dx, dz) = turned(i as f32 / 3. * TAU + seed as f32, size * (0.4 + 1.1 * spent(b * 5.)));
            let (px, pz) = (x + dx, z + dz);
            let p = [px, self.floor(px, pz) + 0.4 + b, pz];
            self.clod(p, size * (0.55 + b * 0.7), seed + i, 0.08 + b * 0.8, CLOD)
        }
    }
    /// A crescent of fire flying towards `yaw`, its foremost point at `p`, `wide` metres to each side and `deep` from
    /// front to back; `tilt` rolls it about its way. `left` 0..1 of its life.
    #[allow(clippy::too_many_arguments)]
    pub fn slash(&mut self, p: P3, yaw: f32, tilt: f32, wide: f32, deep: f32, left: f32, heat: f32, seed: i32) {
        let [x, y, z] = spun([wide, wide * 0.5, deep], yaw, 0., tilt);
        self.works.night.add(Thing::Crescent, ink::place(p, x, y, z, [left, heat, seed as f32, 0.]))
    }
    /// An arc of fire from `p` along `yaw`, `span` metres long and `high`; it is there from `tail` to `head`, 0..1.
    #[allow(clippy::too_many_arguments)]
    pub fn vault(&mut self, p: P3, yaw: f32, span: f32, high: f32, head: f32, tail: f32, heat: f32, seed: i32) {
        if head <= tail {
            return;
        }
        let (dx, dz) = turned(yaw, span * 0.5);
        // The half ring runs from its +x end to its -x end.
        let [x, y, z] = spun([span * 0.5, high, span * 0.5], yaw + TAU * 0.25, 0., 0.);
        let mid = [p[0] + dx, p[1], p[2] + dz];
        self.works.night.add(Thing::Arc, ink::place(mid, x, y, z, [head, tail, heat, seed as f32]))
    }
    /// A burning sword whose point is at `tip`, lying along `way` from hilt to point, `scale` times his first one.
    pub fn sword(&mut self, tip: P3, way: P3, spin: f32, scale: f32) {
        let y = super::super::storm::unit(way);
        let p = add(tip, mul(y, -TIP * scale));
        self.works.night.add(Thing::Sword, aligned(p, y, spin, scale, scale, [1., 0., 0., 0.]));
        self.works.night.add(Thing::Sheath, aligned(p, y, spin, scale, scale, [0.8, 0., 0., 0.]))
    }
    /// The cut tilts up at its far end.
    pub fn rift(&mut self, p: P3, yaw: f32, half: f32, l: Rift) -> f32 {
        let tilt = lean(self, p, yaw);
        let (st, ct) = tilt.sin_cos();
        let (s, c) = yaw.sin_cos();
        let along = [-c * ct, st, s * ct];
        let out = less(self.eye, p);
        let mut up = super::super::storm::unit(cross(out, along));
        if up[1] < 0. {
            up = mul(up, -1.)
        }
        let out = cross(along, up);
        let lay =
            |wide: f32, high: f32, own: [f32; 4]| ink::place(p, mul(along, wide), mul(up, high), mul(out, 1.), own);
        if l.drawn > 0. {
            self.works.night.add(Thing::Maw, lay(half, 11., [l.drawn, l.gape, l.heat, l.line]))
        }
        if l.slip > 0.01 || l.sucks > 0.01 {
            self.works.night.add(Thing::Lens, lay(half * 1.35, 17., [l.slip * self.lens, l.sucks * self.lens, 0., 0.]))
        }
        tilt
    }
    /// One of the six shadows in pose `pose` of theirs, flying towards `yaw`.
    pub fn shadow(&mut self, p: P3, yaw: f32, pose: f32, [gone, smear, hot]: P3) {
        let [x, y, z] = spun([SHADE; 3], yaw - TAU * 0.25, 0., 0.);
        self.works.night.add(Thing::Shade, ink::place(p, x, y, z, [pose, gone, smear * self.lens, hot]))
    }
    /// What burns in a hand: the sword and its fire.
    fn held(&mut self, f: &Frame, grown: f32) {
        let size = [grown * BRANDED[0], grown * BRANDED[1], grown * BRANDED[0]];
        self.works.night.add(Thing::Sword, f.row(size, [1., 0., 0., 0.]));
        self.works.night.add(Thing::Sheath, f.row(size, [0.8, 0., 0., 0.]))
    }
}
/// How far the cut leans, by where it is seen from: its far end is the higher one.
pub fn lean(s: &Storm, p: P3, yaw: f32) -> f32 {
    let out = less(s.eye, p);
    let far = (yaw.cos() * out[0] - yaw.sin() * out[2]) / out[0].hypot(out[2]).max(0.01);
    0.06 + 0.24 * far
}
