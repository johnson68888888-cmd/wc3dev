//! The great things the court's master calls up: cards and their chains, edges that fly, seals and hoops in the air,
//! pages as wide as the field, the carved star, the castle and the lion. Rows of 16 floats or dials for one piece.
use super::storm::*;

/// Every kind there may be many of, in the order of the client's layers. Four numbers of its own come with each.
#[derive(Clone, Copy)]
pub enum Piece {
    /// The picture, its light, how much of it is gone, seed.
    Deck,
    /// Heat.
    Chain,
    /// Ink or silver, how much is there, seed, seconds.
    Cut,
    /// How far it has opened, light, seed, seconds.
    Slit,
    /// How much is drawn, light, seconds, seed.
    Sigil,
    /// Light, how much of it is closed, seed, 1 for a ripple of air.
    Hoop,
    /// A page as wide as the field: raw rows of `Folio`.
    Leaf,
    /// Walls of eclipse fire and of frost, rows as the walls of melt have them, and drops of that fire.
    Fire,
    Frost,
    Drop,
}
pub const PIECES: usize = 10;
const ROOM: [usize; PIECES] = [64, 460, 24, 20, 3, 12, 24, 14, 6, 260];
pub mod art {
    pub const LOCK: f32 = 3.;
    pub const BEAST: f32 = 4.;
}
pub const INK_EDGE: f32 = 0.;
pub const SILVER: f32 = 1.;
/// Under this number the lion's named points are kept among the rigs of the units.
pub const LION: u16 = 60000;
const LION_FRAMES: [f32; 2] = [53., 49.];

/// A page `wide` from its hinge at (x, z) outwards and `long` along `yaw`. `side`: 1 to her right, -1 to her left.
#[derive(Clone, Copy)]
pub struct Folio {
    pub x: f32,
    pub z: f32,
    pub yaw: f32,
    pub side: f32,
    /// 0 flat on its ground, PI flat on the other side of the hinge; how far the outer edge lags behind.
    pub turn: f32,
    pub bend: f32,
    pub wide: f32,
    pub long: f32,
    /// Winter, thunder, a spread of the open book, its binding.
    pub sheet: f32,
    pub heat: f32,
    pub gone: f32,
    /// Metres off its own plane.
    pub lift: f32,
}
#[derive(Clone, Copy)]
pub enum Roars {
    Pounce,
    Reign,
}
#[derive(Default)]
pub struct Grand {
    pub lists: [Vec<[f32; 16]>; PIECES],
    /// x, z, radius, yaw; how much is cut, light, radius of the hole in it, how much is left.
    pub carving: [f32; 8],
    /// The called one and the great one: place, yaw, pose, size, how much is starlight, the plane it steps out of.
    pub lions: [[f32; 12]; 2],
    /// The castle: place, yaw, size, how much of it has folded up, how far the pages have shut on it, light.
    pub keep: [f32; 8],
    /// The black sun: place, radius, seconds, heat, how much of its corona is gone, how far it is drawn out.
    pub sun: [f32; 8],
    /// Its shadow: middle, radius, darkness; the way she looks, how bright the lanes are, how tense, seconds.
    pub shade: [f32; 8],
    pub bodies: [super::arcane::bodies::Body; super::arcane::bodies::SLOTS],
}
impl Grand {
    pub fn clear(&mut self) {
        self.lists.iter_mut().for_each(Vec::clear);
        self.carving = [0.; 8];
        self.lions = [[0.; 12]; 2];
        (self.keep, self.sun, self.shade) = ([0.; 8], [0.; 8], [0.; 8]);
        self.bodies = [[0.; 20]; super::arcane::bodies::SLOTS]
    }
    /// All its dials in one row, as the client reads them.
    pub fn dials(&self) -> Vec<f32> {
        let one = self.carving.iter().chain(self.lions.as_flattened()).chain(&self.keep).chain(&self.sun);
        one.chain(&self.shade).chain(self.bodies.as_flattened()).copied().collect()
    }
}
impl Storm {
    #[allow(clippy::too_many_arguments)]
    pub fn piece_of(&mut self, kind: Piece, p: P3, [yaw, pitch, roll]: P3, size: P3, own: [f32; 4]) {
        if size[0].abs().min(size[1].abs()) >= 0.01 {
            let [x, y, z] = spun(size, yaw, pitch, roll);
            self.great(kind, super::ink::place(p, x, y, z, own))
        }
    }
    fn great(&mut self, kind: Piece, row: [f32; 16]) {
        let list = &mut self.grand.lists[kind as usize];
        if list.len() < ROOM[kind as usize] {
            list.push(row)
        }
    }
    /// A card `tall` metres high with its picture turned to `yaw`: which, its light, how much of it is gone, seed.
    pub fn deal(&mut self, p: P3, turned: P3, tall: f32, own: [f32; 4]) {
        self.piece_of(Piece::Deck, p, turned, [tall; 3], own)
    }
    /// One link of a chain, its length along `way`.
    pub fn link(&mut self, p: P3, way: P3, spin: f32, size: f32, heat: f32) {
        if size >= 0.01 {
            self.great(Piece::Chain, aligned(p, way, spin, size, size, [heat, 0., 0., 0.]))
        }
    }
    pub fn folio(&mut self, l: Folio) {
        if l.gone < 1. {
            let bend = if l.bend.abs() < 0.02 { 0.02 } else { l.bend };
            let row = [l.x, l.z, l.yaw, l.side, l.turn, bend, l.wide, l.long, l.sheet, l.heat, l.gone, l.lift];
            let mut out = [0.; 16];
            out[..12].copy_from_slice(&row);
            self.great(Piece::Leaf, out)
        }
    }
    /// A wall of heavy fire or frost that rolls over. `run`: seconds its far end lags behind.
    pub fn breaker(&mut self, kind: Piece, c: super::Curtain, run: f32) {
        if c.age > 0. && c.age < c.rise + c.hang + c.fall + run {
            self.great(
                kind,
                [c.x, c.z, c.yaw, c.rx, c.rz, c.high, c.out, c.age, c.rise, c.hang, c.fall, c.seed, run, 0., 0., 0.],
            )
        }
    }
    /// Gobs of that fire thrown up at (x, z).
    pub fn drops(&mut self, x: f32, z: f32, a: f32, n: i32, high: f32, k: i32) {
        let melt = std::mem::take(&mut self.gobs);
        self.gobs(x, z, a, n, high, k);
        for row in std::mem::replace(&mut self.gobs, melt) {
            self.great(Piece::Drop, row)
        }
    }
    pub fn keep(&mut self, p: P3, yaw: f32, size: f32, [up, fold, light]: P3) {
        if up > 0. {
            self.grand.keep = [p[0], self.floor(p[0], p[2]) + 0.12, p[2], yaw, size, up, fold, light]
        }
    }
    pub fn black_sun(&mut self, p: P3, r: f32, t: f32, heat: f32, gone: f32, tall: f32) {
        if r >= 0.03 {
            self.grand.sun = [p[0], p[1], p[2], r, t, heat, gone, tall]
        }
    }
    pub fn shade(&mut self, p: P3, r: f32, dark: f32, [yaw, lane, tense, t]: [f32; 4]) {
        if dark > 0.01 {
            self.grand.shade = [p[0], p[2], r, dark, yaw, lane, tense, t]
        }
    }
    pub fn carve(&mut self, p: P3, yaw: f32, r: f32, [cut, light, open, left]: [f32; 4]) {
        if left > 0. {
            self.grand.carving = [p[0], p[2], r, yaw, cut, light, open / r * left.min(1.), left]
        }
    }
    /// The lion at `p` looking along `yaw`, `t` 0..1 of its move; `gone` of it is starlight. What lies behind the
    /// plane `face` has not come out of its card yet.
    #[allow(clippy::too_many_arguments)]
    pub fn lion(&mut self, act: Roars, t: f32, p: P3, yaw: f32, tall: f32, gone: f32, face: [f32; 4]) {
        let [a, b] = LION_FRAMES;
        let u = t.clamp(0., 1.);
        let pose = if let Roars::Pounce = act { u * (a - 1.) } else { a + u * (b - 1.) };
        let [nx, ny, nz, d] = face;
        self.grand.lions[act as usize] = [p[0], p[1], p[2], yaw, pose, tall, gone, 1., nx, ny, nz, d]
    }
    /// Where a named point of that lion is.
    pub fn lion_at(&self, act: Roars, name: &str) -> P3 {
        let [x, y, z, yaw, pose, tall, ..] = self.grand.lions[act as usize];
        let Some(rig) = self.rigs.get(&LION) else { return [x, y + tall * 0.6, z] };
        let i = rig.names.iter().position(|n| n == name).unwrap();
        let n = rig.names.len();
        let on = |k: f32| rig.rows.get(k as usize * n + i).copied().unwrap_or_default();
        let q = mul(part(on(pose.floor()), on(pose.ceil()), pose.fract()), tall / 2.);
        let (s, c) = (yaw - TAU / 4.).sin_cos();
        [x + c * q[0] + s * q[2], y + q[1], z - s * q[0] + c * q[2]]
    }
}
/// How a crescent at `p` flying along `yaw` lies: its upper side to whoever looks at it.
pub fn leaning(s: &Storm, yaw: f32, p: P3, tilt: f32) -> f32 {
    if yaw.cos() * (s.eye[0] - p[0]) - yaw.sin() * (s.eye[2] - p[2]) > 0. { -tilt } else { tilt }
}
/// Yaw of a flat thing at (x, z): along `yaw` or against it, and well over towards whoever looks at it.
pub fn facing(s: &Storm, yaw: f32, x: f32, z: f32) -> f32 {
    let eye = (s.eye[0] - x).atan2(s.eye[2] - z);
    let wrap = |a: f32| a.sin().atan2(a.cos());
    let base = if wrap(eye - yaw).abs() > TAU / 4. { yaw + TAU / 2. } else { yaw };
    base + wrap(eye - base) * 0.62
}
