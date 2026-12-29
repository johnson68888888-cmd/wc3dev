//! Crags, splinters and shafts of black glass.
use super::*;
use crate::deeds::show::forms::Axis;

#[derive(Clone, Copy)]
pub enum Stone {
    Shard,
    Spire,
    Crag,
    /// Of blood set hard: a splinter, a thorn and a tall spire.
    Chip,
    Thorn,
    Pike,
}
/// One crag: `long` metres high, leaning `lean` towards `turn`, whole for `stands` seconds; `slim`: its width to its
/// height.
#[derive(Clone, Copy)]
pub struct Crag {
    pub kind: Stone,
    pub turn: f32,
    pub lean: f32,
    pub long: f32,
    pub slim: f32,
    pub stands: f32,
    pub pieces: i32,
    pub fling: f32,
}
impl Default for Crag {
    fn default() -> Self {
        Self { kind: Stone::Spire, turn: 0., lean: 0., long: 1., slim: 1., stands: 1., pieces: 7, fling: 7. }
    }
}
/// `n` splinters up to `size` metres thrown from a point at up to `speed`; `up`: how steeply. With a `yaw` most of them
/// go that way.
#[derive(Clone, Copy)]
pub struct Wreck {
    pub n: i32,
    pub speed: f32,
    pub size: f32,
    pub up: f32,
    pub yaw: Option<f32>,
    pub heat: f32,
    /// Of blood set hard, not of glass.
    pub blood: bool,
}
impl Default for Wreck {
    fn default() -> Self {
        Self { n: 1, speed: 1., size: 1., up: 0.7, yaw: None, heat: 1., blood: false }
    }
}
/// Out of the ground with a jerk, a little past its height and back.
pub fn jut(t: f32) -> f32 {
    if t <= 0. { 0. } else { 1. - (-t * 22.).exp() * (t * 26.).cos() }
}
impl Storm {
    /// A piece of black glass along `way`. A shard has its middle at `p`, the others their foot.
    pub fn glass(&mut self, kind: Stone, p: P3, Axis(way, spin, long, wide): Axis, heat: f32) {
        if long < 0.04 || wide < 0.02 {
            return;
        }
        let foot = if matches!(kind, Stone::Shard | Stone::Chip) { 0. } else { long * 0.5 };
        let mid = add(p, mul(storm::unit(way), foot));
        let row = aligned(mid, way, spin, long, wide, [heat, 0., 0., 0.]);
        match kind {
            Stone::Shard => self.works.night.add(Thing::Shard, row),
            Stone::Spire => self.works.night.add(Thing::Spire, row),
            Stone::Crag => self.works.night.add(Thing::Crag, row),
            Stone::Chip => self.red(Red::Shard, row),
            Stone::Thorn => self.red(Red::Thorn, row),
            Stone::Pike => self.red(Red::Spire, row),
        }
    }
    /// Splinters `b` seconds after they were thrown from `p`: they turn over until they lie, and then they lie flat.
    pub fn splinters(&mut self, p: P3, b: f32, w: Wreck, seed: i32) {
        const LIFE: f32 = 2.8;
        if b <= 0. || b > LIFE {
            return;
        }
        let run = (1. - (-1.5 * b).exp()) / 1.5;
        for i in 0..w.n {
            let j = seed + i * 7;
            let turn = w.yaw.map_or(dice(j, 1) * TAU, |y| y + (dice(j, 1) - 0.5) * 1.5);
            let (dx, dz) = turned(turn, w.speed * (0.25 + 0.75 * dice(j, 2)) * run);
            let (x, z) = (p[0] + dx, p[2] + dz);
            let lift = w.speed * w.up * (0.1 + 0.9 * dice(j, 3));
            let left = sat((LIFE - b - 0.5 * dice(j, 5)) * 2.4);
            let long = w.size * (0.22 + 0.78 * dice(j, 4).powi(2)) * left;
            let floor = self.floor(x, z) + long * 0.13;
            let y = p[1] + lift * b - 10. * b * b;
            let lies = sat((floor + 0.5 - y) * 1.6);
            let fell = (lift + (lift * lift + 40. * (p[1] - floor).max(0.)).sqrt()) / 20.;
            let (q, c) = (b.min(fell) * (3. + 8. * dice(j, 6)) + i as f32).sin_cos();
            let (ws, wc) = (turn + i as f32).sin_cos();
            let way = [q * ws, c * (1. - 0.88 * lies) + 0.08, q * wc];
            let kind = if w.blood { Stone::Chip } else { Stone::Shard };
            self.glass(kind, [x, y.max(floor), z], Axis(way, j as f32, long, long * 1.15), w.heat * (-b * 1.6).exp())
        }
    }
    /// One crag at (x, z), `a` seconds after it broke out of the ground.
    pub fn crag(&mut self, x: f32, z: f32, a: f32, c: Crag, seed: i32) {
        if a <= 0. {
            return;
        }
        let (tilt, up) = c.lean.sin_cos();
        let (dx, dz) = turned(c.turn, tilt);
        let way = [dx, up, dz];
        let foot = [x, self.floor(x, z), z];
        let b = a - c.stands;
        if b <= 0. {
            let sunk = -c.long * (1. - jut(a)) - c.long * 0.07;
            let heat = 0.25 + 2.2 * (-a * 5.).exp() + 2.4 * sat(1. + b / 0.22).powi(2);
            self.glass(
                c.kind,
                add(foot, mul(way, sunk)),
                Axis(way, dice(seed, 9) * TAU, c.long, c.long * c.slim),
                heat,
            );
            return;
        }
        let blood = matches!(c.kind, Stone::Thorn);
        for k in 0..2 {
            let p = add(foot, mul(way, c.long * (0.22 + 0.4 * k as f32)));
            let n = (c.pieces + 1) / 2;
            let w = Wreck {
                n,
                speed: c.fling,
                size: c.long * 0.42,
                up: 0.55,
                yaw: Some(c.turn),
                heat: if blood { 0.6 } else { 2. },
                blood,
            };
            self.splinters(p, b, w, seed + k * 91)
        }
    }
}
