//! What the shows are built from: thrown drops, walls of dust, rings of broken crust, lumps of the ground.
use super::*;

type Hue = super::super::storm::Hue;

pub const CLOD: Hue = [0.25, 0.19, 0.13];
pub const OFFAL: Hue = [0.2, 0.022, 0.018];
pub const BONE: Hue = [0.46, 0.4, 0.31];
pub const FUME: Hue = [0.17, 0.17, 0.05];
pub fn spent(k: f32) -> f32 {
    1. - (-k).exp()
}
pub fn turned(yaw: f32, r: f32) -> (f32, f32) {
    (yaw.sin() * r, yaw.cos() * r)
}
impl Storm {
    pub fn iron(&mut self, kind: Iron, row: [f32; 16]) {
        let list = &mut self.works.irons[kind as usize];
        if list.len() < IRON[kind as usize] {
            list.push(row)
        }
    }
    /// Light drawn out from a to its head at b, `wide` metres there.
    pub fn streak(&mut self, a: P3, b: P3, wide: f32, tint: Hue) {
        let d = less(b, a);
        if wide < 0.01 || dot(d, d) < 0.0004 {
            return;
        }
        // Mostly light, hardly any cover.
        const COVER: f32 = 0.35;
        let across = mul(unit(cross(d, less(self.eye, b))), wide * 0.5);
        let ink = mul(tint, 2.4 / COVER);
        self.point(true, a, mul(across, 0.05), ink, COVER);
        self.point(false, b, across, ink, COVER)
    }
    /// One gob of melt.
    pub fn gob(&mut self, p: P3, v: P3, size: f32, heat: f32) {
        if size >= 0.02 && self.gobs.len() < 420 {
            let speed = dot(v, v).sqrt();
            let long = 1. + (speed * 0.11).min(1.6);
            let y = if speed > 0.01 { mul(v, 1. / speed) } else { [0., 1., 0.] };
            self.gobs.push(rod(p, y, size / long.sqrt(), size * long, [heat, 0., 0., 0.]))
        }
    }
    /// Fire torn up from the ring `w`, `b` seconds after.
    pub fn blaze(&mut self, w: super::super::Curtain, b: f32, seed: i32) {
        if b <= 0. || b > 1.1 {
            return;
        }
        let (x, z, r, high) = (w.x, w.z, w.rx, w.high);
        let own = super::super::Curtain { age: b, rise: 0.12, hang: 0.1, fall: 0.62, seed: seed as f32, ..w };
        self.wall(super::super::storm::Melt::Star, own, 0.);
        for i in 0..16 {
            let j = seed + i * 5;
            let v = 3. + 9. * dice(j, 2);
            let turn = (i as f32 + dice(j, 1)) / 16. * TAU;
            let ((dx, dz), (vx, vz)) = (turned(turn, r + v * b), turned(turn, v));
            let lift = high * (1.2 + 1.6 * dice(j, 3));
            let up = lift * b - 11. * b * b;
            if up >= 0. {
                let size = 0.6 * (0.3 + 0.7 * dice(j, 4).powi(2)) * sat((1.1 - b) * 2.4);
                let p = [x + dx, self.floor(x + dx, z + dz) + up, z + dz];
                self.gob(p, [vx, lift - 22. * b, vz], size, 0.75 - 0.2 * b)
            }
        }
    }
    /// Soot and melt left on the ground out to `r`.
    pub fn sear(&mut self, x: f32, z: f32, r: f32, soot: f32, melt: f32, gain: f32) {
        let k = self.lens;
        self.scorch(x * k, z * k, r * k, 0., melt, gain, soot)
    }
    /// A plate of the crust with fire under it.
    #[allow(clippy::too_many_arguments)]
    pub fn crust_lit(&mut self, x: f32, z: f32, turn: f32, a: f32, size: f32, seed: i32, stands: f32, hot: f32) {
        self.shard(x, z, turn, [a, size, stands, hot], seed)
    }
    /// Dust on the scale of a body fifteen metres long.
    pub fn clod(&mut self, p: P3, size: f32, seed: i32, u: f32, tint: Hue) {
        self.puff(p, size * 1.75, seed, u, tint)
    }
    pub fn torn(&mut self, of: Wet, c: super::super::Curtain, run: f32) {
        self.torn_above(of, c, run, 0.)
    }
    /// The same with its foot `up` metres off the ground.
    pub fn torn_above(&mut self, of: Wet, c: super::super::Curtain, run: f32, up: f32) {
        let list = &mut self.works.walls[of as usize];
        if c.age > 0. && c.age < c.rise + c.hang + c.fall + run && list.len() < WALLS[of as usize] {
            list.push([
                c.x, c.z, c.yaw, c.rx, c.rz, c.high, c.out, c.age, c.rise, c.hang, c.fall, c.seed, run, 0., 0., up,
            ])
        }
    }
    /// A gob `size` metres wide, drawn out along its velocity.
    pub fn drop(&mut self, of: Wet, p: P3, v: P3, size: f32, heat: f32) {
        let list = &mut self.works.drops[of as usize];
        if size >= 0.02 && list.len() < DROPS[of as usize] {
            let speed = dot(v, v).sqrt();
            let long = 1. + (speed * 0.11).min(1.6);
            let y = if speed > 0.01 { mul(v, 1. / speed) } else { [0., 1., 0.] };
            list.push(rod(p, y, size / long.sqrt(), size * long, [heat, 0., 0., 0.]))
        }
    }
    /// Heavy drops thrown from the mark, most of them along its yaw.
    #[allow(clippy::too_many_arguments)]
    pub fn gush(&mut self, of: Wet, o: &Mark, a: f32, n: i32, speed: f32, wide: f32, size: f32) {
        if a <= 0. || a > 1.3 {
            return;
        }
        for i in 0..n {
            let j = o.seed + i * 3;
            let turn = o.yaw + (dice(j, 1) - 0.5) * 2. * wide;
            let v = speed * (0.25 + 0.75 * dice(j, 2));
            let lift = 1.5 + speed * 0.75 * dice(j, 3);
            let (dx, dz) = turned(turn, v);
            let p = [o.p[0] + dx * a, o.p[1] + lift * a - 8.5 * a * a, o.p[2] + dz * a];
            if p[1] >= self.floor(p[0], p[2]) {
                let wide = size * (0.3 + 0.7 * dice(j, 4).powi(2));
                self.drop(of, p, [dx, lift - 17. * a, dz], wide, 1. - a * 0.7)
            }
        }
    }
    /// A low wall of dust running out from a circle.
    #[allow(clippy::too_many_arguments)]
    pub fn dust_wall(&mut self, x: f32, z: f32, from: f32, far: f32, b: f32, n: i32, size: f32, seed: i32) {
        if b <= 0. || b > 1.7 {
            return;
        }
        for i in 0..n {
            let j = seed + i * 5;
            let turn = (i as f32 + dice(j, 1)) / n as f32 * TAU;
            let (dx, dz) = turned(turn, from + far * spent(b * 5.) * (0.7 + 0.5 * dice(j, 2)));
            let (px, pz) = (x + dx, z + dz);
            let p = [px, self.floor(px, pz) + 0.4 + b, pz];
            self.clod(p, size * (0.7 + 0.5 * dice(j, 3)) + b * 2.2, j, 0.06 + b * 0.55, CLOD)
        }
    }
    /// A ring of plates of the crust that stand up and topple outwards.
    #[allow(clippy::too_many_arguments)]
    pub fn plates(&mut self, x: f32, z: f32, r: f32, b: f32, n: i32, size: f32, seed: i32) {
        for i in 0..n {
            let j = seed + i * 7;
            let turn = (i as f32 + 0.7 * dice(j, 1)) / n as f32 * TAU;
            let (dx, dz) = turned(turn, r * (0.9 + 0.35 * dice(j, 2)));
            let size = size * (0.55 + 0.7 * dice(j, 3));
            self.crust_cold(x + dx, z + dz, TAU * 0.25 - turn, b, size, j, 0.9 + dice(j, 4))
        }
    }
    /// Lumps of the crust thrown from round (x, z), turning over as they fly, `b` seconds after.
    #[allow(clippy::too_many_arguments)]
    pub fn hurl(&mut self, x: f32, z: f32, r: f32, b: f32, n: i32, speed: f32, size: f32, seed: i32) {
        if b <= 0. || b > 2.4 {
            return;
        }
        for i in 0..n {
            let j = seed + i * 13;
            let turn = (i as f32 + dice(j, 1)) / n as f32 * TAU;
            let lift = speed * (0.55 + 0.6 * dice(j, 2));
            let (dx, dz) = turned(turn, r + speed * (0.12 + 0.34 * dice(j, 3)) * b);
            let floor = self.floor(x + dx, z + dz);
            let y = floor + lift * b - 10. * b * b;
            if y < floor - 0.6 {
                continue;
            }
            let (s, c) = (b * (2. + 5. * dice(j, 4)) + i as f32).sin_cos();
            let long = size * (0.4 + 0.8 * dice(j, 5).powi(2));
            let way = [s * turn.cos(), c, s * turn.sin()];
            self.from(x, z, j);
            self.put(Relic::Block, [x + dx, y, z + dz], way, i as f32, long, long * 0.8, 0.)
        }
    }
    /// A patch lying at (x, z), `wide` metres across.
    pub fn patch(&mut self, kind: Patch, x: f32, z: f32, wide: f32, seed: i32, u: f32) {
        let list = &mut self.works.patches[kind as usize];
        if u > 0. && u < 1. && list.len() < if matches!(kind, Patch::Spill) { 48 } else { 12 } {
            list.push(card([x, 0., z], wide, [0.; 3], wide, seed as f32, [0.; 3], u))
        }
    }
    /// Five grooves scraped by claws, `turn` from their far end to the near one.
    pub fn scar(&mut self, x: f32, z: f32, wide: f32, turn: f32, seed: i32, u: f32) {
        self.patch(Patch::Groove, x, z, wide, seed, u);
        if u > 0.
            && let Some(row) = self.works.patches[Patch::Groove as usize].last_mut()
        {
            row[4] = turn
        }
    }
    pub fn hole(&mut self, o: &Mark, r: f32, u: f32) {
        self.patch(Patch::Hole, o.p[0], o.p[2], r * 4., o.seed, u)
    }
}
