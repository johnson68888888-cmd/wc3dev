//! What the arcane court is woven of besides the storm's strokes: glints, rifts, frost and cracks on the ground, tongues
//! of fire, ice, leaves of the codex and the court's floating gear. Rows of 16 floats, uploaded as they are.
use super::{dice, glide, ink::place, storm::*};

#[derive(Clone, Copy)]
pub enum Ice {
    Shard,
    Spire,
    Crag,
}
#[derive(Clone, Copy, PartialEq)]
pub enum Ware {
    Codex,
    Slab,
    Scroll,
    Disc,
}
pub const ICES: usize = 3;
pub const WARES: usize = 4;
const ICE_ROOM: [usize; ICES] = [900, 420, 190];

/// Every kind of card, in the order of the client's layers.
#[derive(Clone, Copy)]
enum Card {
    Glint,
    Gate,
    Rime,
    Crack,
    Flame,
    Hearth,
    Plume,
}
pub const CARDS: usize = 7;
const CARD_ROOM: [usize; CARDS] = [900, 26, 70, 320, 300, 360, 72];
#[derive(Default)]
pub struct Loom {
    pub cards: [Vec<[f32; 16]>; CARDS],
    pub ices: [Vec<[f32; 16]>; ICES],
    pub pages: Vec<[f32; 16]>,
    pub wares: [Vec<[f32; 16]>; WARES],
}
impl Loom {
    pub fn clear(&mut self) {
        self.cards.iter_mut().chain(&mut self.ices).chain(&mut self.wares).for_each(Vec::clear);
        self.pages.clear()
    }
    pub fn lists(&self) -> impl Iterator<Item = &Vec<[f32; 16]>> {
        self.cards.iter().chain(&self.ices).chain([&self.pages]).chain(&self.wares)
    }
    #[allow(clippy::too_many_arguments)]
    fn card(&mut self, kind: Card, p: P3, wide: f32, way: P3, tall: f32, seed: f32, tint: Hue, u: f32) {
        let list = &mut self.cards[kind as usize];
        if list.len() < CARD_ROOM[kind as usize] {
            list.push(card(p, wide, way, tall, seed, tint, u))
        }
    }
}
impl Storm {
    /// A star as the eye draws it: a point with four fine rays and a breath of light.
    pub fn glint(&mut self, p: P3, size: f32, tint: Hue, power: f32) {
        if power > 0.02 {
            self.loom.card(Card::Glint, p, size, [0.; 3], size, 0., tint, power)
        }
    }
    /// A rift standing at `p`, `open` 0..1. `white`: the bright one.
    pub fn gate(&mut self, p: P3, w: f32, h: f32, open: f32, white: bool, seed: i32) {
        if open > 0.01 {
            let tint = [if white { 1. } else { 0. }, 0., 0.];
            self.loom.card(Card::Gate, p, w, [0.; 3], h, seed as f32, tint, open.min(1.))
        }
    }
    /// Frost `r` metres round, `grown` 0..1 and `thawed` 0..1.
    pub fn rime(&mut self, x: f32, z: f32, r: f32, grown: f32, thawed: f32, seed: i32) {
        if grown > 0.02 && thawed < 1. {
            let p = [x, self.floor(x, z) + 0.05, z];
            self.loom.card(Card::Rime, p, r * 2.4, [0.; 3], r * 2.4, seed as f32, [grown, 0., 0.], thawed)
        }
    }
    /// A crack from `a` to `b` on the ground, `w` metres across with its light.
    pub fn crack(&mut self, a: [f32; 2], b: [f32; 2], w: f32, tint: Hue, heat: f32, seed: i32) {
        if heat < 0.02 {
            return;
        }
        let on = |g: &Self, p: [f32; 2]| [p[0], g.floor(p[0], p[1]) + 0.06, p[1]];
        let (from, to) = (on(self, a), on(self, b));
        let d = less(to, from);
        let long = dot(d, d).sqrt();
        if long > 0.05 {
            self.loom.card(Card::Crack, from, w, mul(d, 1. / long), long, seed as f32, tint, heat)
        }
    }
    /// A tongue from `p`, `h` tall and `w` wide. It leans into view a little, or streams along `way`.
    #[allow(clippy::too_many_arguments)]
    pub fn flame(&mut self, p: P3, h: f32, w: f32, seed: f32, heat: f32, way: Option<P3>) {
        if h >= 0.06 {
            self.loom.card(Card::Flame, p, w, way.unwrap_or_default(), h, seed, [0.; 3], heat)
        }
    }
    /// A low bed of flame with many tongues.
    pub fn hearth(&mut self, p: P3, h: f32, w: f32, seed: f32, heat: f32) {
        if h >= 0.08 {
            self.loom.card(Card::Hearth, p, w, [0.; 3], h, seed, [0.; 3], heat)
        }
    }
    pub fn plume(&mut self, p: P3, h: f32, w: f32, seed: f32, u: f32) {
        if u > 0. && u < 1. {
            self.loom.card(Card::Plume, p, w, [0.; 3], h, seed, [0.; 3], u)
        }
    }
    /// Ice `long` metres along `way`, turned `spin` about it. A shard has its middle at `p`, the others their foot.
    #[allow(clippy::too_many_arguments)]
    pub fn ice(&mut self, kind: Ice, p: P3, way: P3, spin: f32, long: f32, wide: f32, heat: f32, gem: f32) {
        // One that spins has been told its shape by `from`; all others have it from the way they are turned.
        let seed = self.torn.take().map_or((spin * 71.3).abs() % 97., |t| t[2]);
        let list = &mut self.loom.ices[kind as usize];
        if long < 0.04 || wide < 0.02 || list.len() >= ICE_ROOM[kind as usize] {
            return;
        }
        let foot = if matches!(kind, Ice::Shard) { 0. } else { long * 0.5 };
        let mid = add(p, mul(unit(way), foot));
        list.push(aligned(mid, way, spin, long, wide, [heat, gem, 0., seed]));
        // A crag is a family: young ones lean out from its foot.
        if matches!(kind, Ice::Crag) {
            for k in 0..3 {
                let own = seed + 17. * (k + 1) as f32;
                let (z, x) = (spin + k as f32 * 2.1 + dice(own as i32, 1) * 0.8).sin_cos();
                let size = long * (0.34 + 0.26 * dice(own as i32, 2));
                let lean = add(unit(way), mul([x, 0., z], 0.45 + 0.3 * dice(own as i32, 3)));
                let at = add(add(p, mul([x, 0., z], wide * 0.13)), mul(unit(lean), size * 0.42));
                list.push(aligned(at, lean, own, size, wide * 0.55, [heat, gem, 0., own]))
            }
        }
    }
    pub fn page(&mut self, p: P3, [yaw, pitch, roll]: P3, size: P3, heat: f32) {
        if size[1] >= 0.01 && self.loom.pages.len() < 520 {
            self.loom.pages.push(turned(p, size, yaw, pitch, roll, [heat, 0., 0., 0.]))
        }
    }
    /// `ghost`: only half there.
    pub fn ware(&mut self, kind: Ware, p: P3, [yaw, pitch, roll]: P3, size: f32, heat: f32, ghost: bool) {
        let list = &mut self.loom.wares[kind as usize];
        if size >= 0.01 && list.len() < 14 {
            let ghost = if ghost { 1. } else { 0. };
            list.push(turned(p, [size; 3], yaw, pitch, roll, [heat, ghost, 0., 0.]))
        }
    }
}
fn turned(p: P3, size: P3, yaw: f32, pitch: f32, roll: f32, own: [f32; 4]) -> [f32; 16] {
    let [x, y, z] = spun(size, yaw, pitch, roll);
    place(p, x, y, z, own)
}
/// 0..1 between two seconds with a soft start and end.
pub fn eased(t: f32, a: f32, b: f32) -> f32 {
    glide((t - a) / (b - a))
}
/// Up at once and gone within `d` seconds.
pub fn flash(a: f32, d: f32) -> f32 {
    if a < 0. || a > d { 0. } else { (1. - a / d).powi(2) }
}
