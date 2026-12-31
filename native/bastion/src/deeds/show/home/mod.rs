//! What lives about a house: smoke, fire, sparks, vapour, threads of soul and the shots of the camp's towers. The web
//! game's works-air, works-trails, works-factory, works-houses and fort files, number for number. A house is only seen,
//! never simulated: the client says where it stands and how hard it works.
mod camp;
mod forts;
mod goods;
mod halls;
mod trades;
mod wild;
mod works;
use super::{
    dice,
    ink::{Land, rod},
    storm::{Hue, P3, TAU, add, card, less, mul, unit},
};
use std::{f32::consts::PI, sync::Arc};

/// One house in view, or a part of it that gives light of its own.
#[derive(Clone, Default)]
pub struct Home {
    p: P3,
    yaw: f32,
    size: f32,
    /// Seconds it has worked, how hard it does, and the seconds of the world.
    t: f32,
    a: f32,
    now: f32,
    shot: Shot,
}
/// The last shot of a tower: seconds since it left, how long it flies, from where and to where.
#[derive(Clone, Copy, Default)]
struct Shot {
    age: f32,
    fly: f32,
    from: P3,
    hit: P3,
}
const ROW: usize = 17;
type Line = fn(&mut Spot);
/// Every house by name. The client asks once for its number.
const LINES: [&[(&str, Line)]; 7] =
    [&works::LINES, &trades::LINES, &wild::LINES, &camp::LINES, &forts::LINES, &goods::LINES, &halls::LINES];
pub fn number(name: &str) -> i32 {
    lines().position(|l| l.0 == name).map_or(-1, |i| i as i32)
}
fn lines() -> impl Iterator<Item = &'static (&'static str, Line)> {
    LINES.into_iter().flatten()
}

/// Kinds of card and piece, in the order of the client's layers.
#[derive(Clone, Copy)]
enum Of {
    Mist,
    Smoke,
    Flame,
    Hearth,
    Spark,
    Halo,
    Wisp,
    Dust,
    Drop,
    Curtain,
    Stone,
    Scar,
    Cord,
}
const LISTS: usize = 13;
const ROOM: [usize; LISTS] = [900, 160, 260, 60, 1700, 700, 420, 120, 700, 8, 160, 16, 16];
/// Farther than this nothing is drawn, and past the second half of it is spared.
const FAR: f32 = 62.;
const COARSE: f32 = 21.;
/// Light in the air about a house is a veil, never a ball stuck to it.
const VEIL: f32 = 0.8;

struct Light {
    seed: f32,
    u: f32,
    tint: Hue,
}
#[derive(Default)]
pub struct Air {
    pub homes: Vec<Home>,
    pub heights: Arc<Land>,
    lists: [Vec<[f32; 16]>; LISTS],
    /// Place, colour, power and reach.
    lamps: Vec<[f32; 8]>,
    eye: P3,
    /// The way up on the screen.
    up: P3,
}
impl Air {
    /// Rows as the client sends them: kind, place, way, size, work clock, work, world clock, shot, flight, from, to.
    pub fn draw(&mut self, rows: &[f32], eye: P3, focus: P3) {
        self.lists.iter_mut().for_each(Vec::clear);
        self.lamps.clear();
        self.eye = eye;
        let look = unit(less(focus, eye));
        self.up = unit(less([0., 1., 0.], mul(look, look[1])));
        for r in rows.as_chunks::<ROW>().0 {
            let p = [r[1], r[2], r[3]];
            let to = less(p, eye);
            let far = to.map(|v| v * v).iter().sum::<f32>().sqrt();
            let Some((_, line)) = lines().nth(r[0] as usize).filter(|_| far <= FAR) else { continue };
            let shot = Shot { age: r[9], fly: r[10], from: [r[11], r[12], r[13]], hit: [r[14], r[15], r[16]] };
            let home = Home { p, yaw: r[4], size: r[5], t: r[6], a: r[7], now: r[8], shot };
            line(&mut Spot { air: self, low: far > COARSE, h: home })
        }
        let rank = |l: &[f32; 8]| {
            let d = less([l[0], l[1], l[2]], focus);
            l[6] / (4. + d.map(|v| v * v).iter().sum::<f32>())
        };
        self.lamps.sort_by(|a, b| rank(b).total_cmp(&rank(a)))
    }
    pub fn list(&self, kind: usize) -> &[f32] {
        self.lists[kind].as_flattened()
    }
    pub fn lamps(&self) -> &[f32] {
        self.lamps.as_flattened()
    }
    fn push(&mut self, of: Of, row: [f32; 16]) {
        let list = &mut self.lists[of as usize];
        if list.len() < ROOM[of as usize] {
            list.push(row)
        }
    }
    fn floor(&self, x: f32, z: f32) -> f32 {
        self.heights.floor(x, z)
    }
    /// Upright on `p`, leaning `lean` of the way into view.
    fn stand(&mut self, of: Of, p: P3, [w, h]: [f32; 2], lean: f32, Light { seed, u, tint }: Light) {
        let way = unit(add([0., 1., 0.], mul(self.up, lean)));
        self.push(of, card(p, w, way, h, seed, tint, u))
    }
    fn face(&mut self, of: Of, p: P3, [w, h]: [f32; 2], Light { seed, u, tint }: Light) {
        self.push(of, card(p, w, [0.; 3], h, seed, tint, u))
    }
}
/// What draws one house. Its points are metres in the house's own frame, before its turn.
struct Spot<'a> {
    air: &'a mut Air,
    low: bool,
    h: Home,
}
fn wrap(v: f32) -> f32 {
    v - v.floor()
}
fn ramp(a: f32, b: f32, v: f32) -> f32 {
    super::loom::eased(v, a, b)
}
impl Spot<'_> {
    fn turned(&self, v: P3) -> P3 {
        let (s, c) = self.h.yaw.sin_cos();
        [v[0] * c + v[2] * s, v[1], v[2] * c - v[0] * s]
    }
    fn at(&self, p: P3) -> P3 {
        add(self.h.p, mul(self.turned(p), self.h.size))
    }
    fn few(&self, near: i32, far: i32) -> i32 {
        if self.low { far } else { near }
    }
    fn half(&self, n: i32) -> i32 {
        self.few(n, (n + 1) / 2)
    }
    /// A small light, `long` times as tall as it is wide.
    fn glow(&mut self, p: P3, c: Hue, size: f32, k: f32, long: f32) {
        if k >= 0.002 {
            let q = self.at(p);
            self.air.face(Of::Spark, q, [size, size * long], Light { seed: 0., u: 0., tint: mul(c, k) })
        }
    }
    fn halo(&mut self, p: P3, c: Hue, size: f32, k: f32) {
        if k >= 0.002 {
            let q = self.at(p);
            self.air.face(Of::Halo, q, [size, size], Light { seed: 0., u: 0., tint: mul(c, k * VEIL) })
        }
    }
    fn puff(&mut self, p: P3, c: Hue, size: f32, i: i32, u: f32, high: f32) {
        if size >= 0.02 && u > 0. && u < 1. {
            let q = self.at(p);
            self.air.face(Of::Mist, q, [size, size * high], Light { seed: i as f32 * 3.13, u, tint: c })
        }
    }
    fn thread(&mut self, p: P3, d: P3, w: f32, c: Hue, k: f32, i: i32) {
        if k >= 0.002 {
            let long = d.map(|v| v * v).iter().sum::<f32>().sqrt();
            let (q, way) = (self.at(p), unit(self.turned(d)));
            self.air.push(Of::Wisp, card(q, w, way, long, i as f32, c, k))
        }
    }
    fn light(&mut self, p: P3, c: Hue, power: f32, reach: f32) {
        if power >= 0.001 {
            let q = self.at(p);
            self.air.lamps.push([q[0], q[1], q[2], c[0], c[1], c[2], power, reach])
        }
    }
    fn stand(&mut self, of: Of, p: P3, [w, h]: [f32; 2], lean: f32, seed: f32, u: f32) {
        let q = self.at(p);
        self.air.stand(of, q, [w, h], lean, Light { seed, u, tint: [1.; 3] })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    /// Every house draws something through its work, stays within its lists, and leaves nothing behind.
    #[test]
    fn every_house_lives() {
        let mut air = Air::default();
        for (i, (name, _)) in lines().enumerate() {
            assert_eq!(number(name), i as i32, "{name} stands twice");
            let mut most = 0;
            for step in 0..120 {
                let t = step as f32 * 0.05;
                let row = [i as f32, 0., 0., 0., -1.5, 1.3, t, 1., t, t, 0.3, 0., 2., 0., 1., 1., 7.];
                air.draw(&row, [0., 9., 12.], [0.; 3]);
                most = most.max(air.lists.iter().map(Vec::len).sum::<usize>());
                assert!(air.lists.iter().all(|l| l.iter().flatten().all(|v| v.is_finite())), "{name}");
                assert!(air.lists.iter().zip(ROOM).all(|(l, n)| l.len() <= n));
            }
            assert!(most > 0, "{name} is dead")
        }
        air.draw(&[], [0.; 3], [1.; 3]);
        assert!(air.lists.iter().all(Vec::is_empty) && air.lamps.is_empty())
    }
}
