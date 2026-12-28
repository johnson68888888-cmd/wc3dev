//! What the widow's shows are built from: bats, petals, spires and splinters of blood set hard, claw marks in the air,
//! threads, white cuts, crowns of blood and spray.
use super::super::ink::place;
use super::kit::*;
use super::night::{Crag, Stone, Wreck, jut};
use super::*;

pub const ROSE: [f32; 3] = [1., 0.06, 0.07];
/// Blood as fine as mist.
pub const HAZE: [f32; 3] = [0.3, 0.012, 0.018];
#[derive(Clone, Copy)]
pub enum Red {
    Bat,
    Petal,
    Lance,
    Spire,
    Shard,
    Thorn,
    Claw,
    Strand,
    Slit,
    Coffin,
    Lid,
    Sword,
    /// The place where time stands still.
    Hush,
}
pub const REDS: usize = 13;
const ROOM: [usize; REDS] = [300, 320, 4, 80, 900, 190, 40, 620, 440, 8, 8, 2, 1];
#[derive(Default)]
pub struct Blood {
    pub lists: [Vec<[f32; 16]>; REDS],
}
impl Blood {
    pub(super) fn rows(&mut self) -> impl Iterator<Item = (Row, &mut Vec<[f32; 16]>)> {
        let cards = [Red::Strand as usize, Red::Slit as usize, Red::Hush as usize];
        self.lists
            .iter_mut()
            .enumerate()
            .map(move |(i, l)| (if cards.contains(&i) { Row::Card } else { Row::Solid }, l))
    }
}
pub fn away(p: P3, q: P3) -> f32 {
    let d = less(p, q);
    dot(d, d).sqrt()
}
/// `n` thorns round a place, out to `r`.
#[derive(Clone, Copy)]
pub struct Bed {
    pub r: f32,
    pub n: i32,
    pub long: f32,
    pub stands: f32,
    pub lean: f32,
}
/// Petals torn off a rose `r` metres wide and `high`.
#[derive(Clone, Copy)]
pub struct Storms {
    pub n: i32,
    pub r: f32,
    pub high: f32,
    pub long: f32,
    pub speed: f32,
}
/// How a petal stands: towards which side its hollow looks, how far it leans back, its size, its light, and how far it
/// is turned about its own length and bent out of the straight.
#[derive(Clone, Copy, Default)]
pub struct Petal {
    pub yaw: f32,
    pub open: f32,
    pub long: f32,
    pub wide: f32,
    pub heat: f32,
    pub twist: f32,
    pub belly: f32,
}
impl Storm {
    pub fn red(&mut self, kind: Red, row: [f32; 16]) {
        let list = &mut self.works.blood.lists[kind as usize];
        if list.len() < ROOM[kind as usize] {
            list.push(row)
        }
    }
    /// A bat flying along `way`, `wide` metres from tip to tip. It banks into its turns.
    pub fn bat(&mut self, p: P3, way: P3, wide: f32, seed: i32) {
        if wide < 0.12 {
            return;
        }
        let way = if dot(way, way) < 1e-6 { [0., 0., 1.] } else { unit(way) };
        let (s, c) = (0.6 * (seed as f32 * 5.3 + self.time * 1.9).sin()).sin_cos();
        let mut side = cross([0., 1., 0.], way);
        if dot(side, side) < 1e-4 {
            side = [1., 0., 0.]
        }
        let side = unit(side);
        let back = unit(add(mul(cross(way, side), c), mul(side, s)));
        let side = cross(back, way);
        // As modelled its back is -x, it flies along y, and its right wing is -z.
        let own = [(seed % 97) as f32, 0., 0., 0.];
        self.red(Red::Bat, place(p, mul(back, -wide), mul(way, wide), mul(side, -wide), own))
    }
    /// A petal with its foot at `p`.
    pub fn petal(&mut self, p: P3, w: Petal) {
        if w.long < 0.05 {
            return;
        }
        let [side, up, hollow] = spun([w.wide, w.long, w.wide], w.yaw, -w.open, w.twist);
        let mid = add(p, mul(up, 0.487));
        self.red(Red::Petal, place(mid, hollow, up, mul(side, -1.), [w.heat, w.belly / w.wide.max(0.01), 0., 0.]))
    }
    /// Her lance with its middle at `p`.
    pub fn skewer(&mut self, p: P3, way: P3, long: f32, thick: f32, spin: f32, heat: f32) {
        if long > 0.05 {
            self.red(Red::Lance, aligned(p, way, spin, long, thick, [heat, 0., 0., 0.]))
        }
    }
    /// `lines` claw marks flying towards `yaw`, their foremost point at `p`; `tilt` rolls them about their way, `left`
    /// 0..1 of their life.
    #[allow(clippy::too_many_arguments)]
    pub fn claw(&mut self, p: P3, yaw: f32, tilt: f32, wide: f32, deep: f32, left: f32, seed: i32, lines: f32) {
        if left > 0. {
            let [x, y, z] = spun([wide, wide * 0.5, deep], yaw, 0., tilt);
            self.red(Red::Claw, place(p, x, y, z, [left, 1., (seed % 97) as f32, lines]))
        }
    }
    /// A thread from a to b, `wide` metres at its thickest, `lit` 0..2.
    pub fn strand(&mut self, a: P3, b: P3, wide: f32, seed: i32, lit: f32) {
        let d = less(b, a);
        let long = dot(d, d).sqrt();
        if long >= 0.05 {
            let mid = part(a, b, 0.5);
            let row = card(mid, wide, mul(d, 1. / long), long * 1.04, (seed % 997) as f32, [lit, 0., 0.], 1.);
            self.red(Red::Strand, row)
        }
    }
    pub fn gore(&mut self, p: P3, v: P3, size: f32, heat: f32) {
        self.drop(Wet::Vein, p, v, size, heat)
    }
    /// Spilt blood `r` metres wide, `u` 0..1 of its life.
    pub fn spill(&mut self, x: f32, z: f32, r: f32, seed: i32, u: f32) {
        self.patch(Patch::Spill, x, z, r * 2.3, seed % 97, u)
    }
    pub fn gloom(&mut self, x: f32, z: f32, r: f32, dark: f32) {
        self.patch(Patch::Gloom, x, z, r * 2.15, 1, dark.min(0.999))
    }
    /// `n` drops thrown from p at up to `speed`; `yaw`, if given, is where most of them go.
    #[allow(clippy::too_many_arguments)]
    pub fn spray(&mut self, p: P3, b: f32, n: i32, speed: f32, size: f32, seed: i32, yaw: Option<f32>) {
        if b <= 0. || b > 1.5 {
            return;
        }
        for i in 0..n {
            let j = seed + i * 7;
            let turn = yaw.map_or(dice(j, 1) * TAU, |y| y + (dice(j, 1) - 0.5) * 1.3);
            let (vx, vz) = turned(turn, speed * (0.2 + 0.8 * dice(j, 2)));
            let lift = speed * (0.15 + 0.85 * dice(j, 3));
            let q = [p[0] + vx * b, p[1] + lift * b - 11. * b * b, p[2] + vz * b];
            if q[1] >= self.floor(q[0], q[2]) {
                self.gore(q, [vx, lift - 22. * b, vz], size * (0.25 + 0.75 * dice(j, 4).powi(2)), 0.8)
            }
        }
    }
    /// A ring of blood torn up `r` metres round (x, z).
    #[allow(clippy::too_many_arguments)]
    pub fn crown(&mut self, x: f32, z: f32, b: f32, r: f32, high: f32, seed: i32, out: f32) {
        self.sheet_of(x, z, b, Curtain { rx: r, rz: r, high, out, fall: 0.5, hang: 0.07, ..Curtain::default() }, seed)
    }
    pub fn sheet_of(&mut self, x: f32, z: f32, age: f32, w: Curtain, seed: i32) {
        self.torn(Wet::Vein, Curtain { x, z, age, rise: 0.09, seed: seed as f32, ..w }, 0.)
    }
    /// Red crystal flying to pieces at p.
    #[allow(clippy::too_many_arguments)]
    pub fn chips(&mut self, p: P3, b: f32, n: i32, speed: f32, size: f32, seed: i32) {
        self.splinters(p, b, Wreck { n, speed, size, heat: 0.6, blood: true, ..Wreck::default() }, seed)
    }
    /// Thorns that point outwards and burst.
    pub fn thorns(&mut self, x: f32, z: f32, b: f32, w: Bed, seed: i32) {
        if b <= 0. || b > w.stands + 2.8 {
            return;
        }
        for i in 0..w.n {
            let j = seed + i * 11;
            let turn = (i as f32 + dice(j, 1)) / w.n as f32 * TAU;
            let far = w.r * dice(j, 2).sqrt();
            let long = w.long * (0.45 + 0.55 * dice(j, 3)) * (1. - 0.35 * (far / w.r));
            let (dx, dz) = turned(turn, far);
            let lean = w.lean * (0.3 + far / w.r);
            let own = Crag { kind: Stone::Thorn, turn, lean, long, slim: 0.8, stands: w.stands, pieces: 4, fling: 7. };
            self.crag(x + dx, z + dz, b - 0.1 * dice(j, 4), own, j)
        }
    }
    /// One great spire of blood.
    pub fn spire(&mut self, x: f32, z: f32, a: f32, [turn, lean, long, stands]: [f32; 4], seed: i32) {
        if a <= 0. || a > stands + 2.8 {
            return;
        }
        let long = long * 1.5;
        let (tilt, up) = lean.sin_cos();
        let (dx, dz) = turned(turn, tilt);
        let way = [dx, up, dz];
        let foot = [x, self.floor(x, z), z];
        let b = a - stands;
        if b <= 0. {
            let sunk = -long * (1.08 - jut(a));
            let heat = 0.2 + 1.4 * (-a * 5.).exp() + 1.8 * sat(1. + b / 0.2).powi(2);
            let p = add(foot, mul(way, sunk));
            return self.glass(Stone::Pike, p, way, dice(seed, 9) * TAU, long, long * 0.85, heat);
        }
        for h in [0.2, 0.5, 0.8] {
            self.chips(add(foot, mul(way, h * long)), b, 6, 9., long * 0.34, seed + (h * 90.) as i32)
        }
    }
    /// Mist rolling out from p.
    #[allow(clippy::too_many_arguments)]
    pub fn haze(&mut self, p: P3, b: f32, n: i32, far: f32, size: f32, seed: i32) {
        if b <= 0. || b > 1.4 {
            return;
        }
        for i in 0..n {
            let turn = (i as f32 + dice(seed + i, 1)) / n as f32 * TAU;
            let (dx, dz) = turned(turn, far * spent(b * 4.) * (0.5 + 0.6 * dice(seed + i, 2)));
            let q = [p[0] + dx, p[1] + b, p[2] + dz];
            self.clod(q, size * (0.6 + b), seed + i, 0.1 + b * 0.62, HAZE)
        }
    }
    /// A bat somewhere on the way `at`, looking where it goes.
    pub fn bat_along(&mut self, at: impl Fn(&Storm, f32) -> P3, u: f32, wide: f32, seed: i32) {
        let (p, q) = (at(self, u), at(self, u + 0.01));
        self.bat(p, less(q, p), wide * 1.5, seed)
    }
    /// Bat `j` of a swarm on its way from a to b, `u` 0..1, reeling `wide` metres about the way.
    #[allow(clippy::too_many_arguments)]
    pub fn flit(&mut self, a: P3, b: P3, u: f32, wide: f32, size: f32, j: i32, left: f32) {
        let at = |_: &Storm, k: f32| {
            let v = k * k * (3. - 2. * k);
            let w = wide * (TAU * 0.5 * sat(k)).sin();
            let (p, q) = (dice(j, 5) * TAU, k * (5. + 5. * dice(j, 6)));
            let off = [w * (p + q).sin(), w * 0.6 * (p * 2. + q).sin(), w * (p + q * 0.8).cos()];
            add(part(a, b, v), off)
        };
        self.bat_along(at, u, size * (0.6 + 0.7 * dice(j, 7)) * sat(left), j)
    }
    /// Petals tumbling outwards, `b` seconds after.
    pub fn petals(&mut self, p: P3, b: f32, w: Storms, seed: i32) {
        if b <= 0. || b > 1.6 {
            return;
        }
        for i in 0..w.n {
            let j = seed + i * 17;
            let turn = (i as f32 + 0.6 * dice(j, 1)) / w.n as f32 * TAU;
            let far = w.r + w.speed * (0.6 + 0.6 * dice(j, 2)) * (1. - (-2. * b).exp());
            let (dx, dz) = turned(turn, far);
            let (x, z) = (p[0] + dx, p[2] + dz);
            let y = p[1] + w.high * dice(j, 3) + w.speed * (0.25 + 0.4 * dice(j, 4)) * b - 13. * b * b;
            let long = w.long * (0.45 + 0.55 * dice(j, 5)) * sat((1.6 - b) * 2.2);
            let own = Petal {
                yaw: turn + PI,
                open: b * (3. + 6. * dice(j, 6)),
                long,
                wide: long,
                heat: 0.9 * (-b * 2.).exp(),
                twist: i as f32,
                belly: 0.,
            };
            self.petal([x, y.max(self.floor(x, z) + 0.2), z], own)
        }
    }
    /// A white line on a body at (x, z) with its feet `up` off the ground: chest, waist or shoulder, across it as it is
    /// seen.
    #[allow(clippy::too_many_arguments)]
    pub fn slit(&mut self, x: f32, z: f32, up: f32, big: bool, i: i32, drawn: f32, lit: f32) {
        let k = if big { 1.6 } else { 1. } / self.lens;
        let p = [x, self.floor(x, z) + up + (0.75 + 0.65 * dice(i, 7)) * k, z];
        let eye = unit(less(self.eye, p));
        let (s, c) = ((dice(i, 8) - 0.5) * 2.1).sin_cos();
        let flat = unit([eye[2], 0., -eye[0]]);
        let way = unit([flat[0] * c, s, flat[2] * c]);
        let row = card(add(p, mul(eye, 0.55 * k)), 0.8, way, 1.7 * k * drawn, (i % 997) as f32, [lit, 0., 0.], 1.);
        self.red(Red::Slit, row)
    }
    pub fn hush(&mut self, x: f32, z: f32, r: f32, felt: f32, lip: f32) {
        if felt > 0.001 {
            self.red(Red::Hush, card([x, 0., z], r, [0.; 3], 1., 0., [felt, lip, 0.], 1.))
        }
    }
    /// Her sword with the axes of the hand that holds it; `made` 0..1 how much of it has set.
    pub fn brand(&mut self, p: P3, x: P3, y: P3, made: f32, heat: f32) {
        if made > 0.01 {
            self.red(Red::Sword, place(p, x, y, cross(x, y), [made, heat, 0., 0.]))
        }
    }
    /// One of her coffins, `up` 0..1 out of the ground, its lid turned `open` radians about its hinge.
    pub fn casket(&mut self, x: f32, z: f32, yaw: f32, up: f32, open: f32, shiver: f32) {
        const HINGE: [f32; 2] = [1.75, 0.86];
        let p = [x, self.floor(x, z) - 0.25 - 9. * (1. - up), z];
        let [ax, ay, az] = spun([1.; 3], yaw, shiver, 0.);
        self.red(Red::Coffin, place(p, ax, ay, az, [0.; 4]));
        let [lx, _, lz] = spun([1.; 3], open, 0., 0.);
        let own = |v: P3| add(add(mul(ax, v[0]), mul(ay, v[1])), mul(az, v[2]));
        let hinge = [HINGE[0], 0., HINGE[1]];
        let at = less(hinge, add(mul(lx, hinge[0]), mul(lz, hinge[2])));
        self.red(Red::Lid, place(add(p, own(at)), own(lx), ay, own(lz), [0.; 4]))
    }
}
/// The fingers of a hand: where they end, which way they point, and which way they lie beside each other.
pub fn fingers(b: &Body, hand: &str) -> Option<(P3, P3, P3)> {
    let (root, tip) = (b.on(&format!("Hand{hand}"))?, b.on(&format!("Nail{hand}"))?);
    let way = unit(less(tip, root));
    let side = b.frame(&format!("Nail{hand}"), b.pose, b.whole())?.axes[0];
    Some((tip, way, unit(less(side, mul(way, dot(side, way))))))
}
/// Five claws of crystal on from her finger tips, out from second `from` to `to` of a move.
pub fn grown(s: &mut Storm, b: &Body, hands: &[&str], [from, to]: [f32; 2]) {
    let long = 8. * sat((b.t - from) / 0.14) * sat((to - b.t) / 0.16);
    if long <= 0.05 {
        return;
    }
    for hand in hands {
        let Some((tip, way, side)) = fingers(b, hand) else { continue };
        for (i, share) in [0.7, 0.95, 1., 0.92, 0.72].into_iter().enumerate() {
            let off = (i as f32 - 2.) * 0.42;
            let own = long * share;
            let dir = unit(add(way, mul(side, off * 0.3)));
            let p = add(add(tip, mul(side, off)), mul(dir, own * 0.38));
            s.glass(Stone::Chip, p, dir, i as f32, own, own * 0.34, 0.5)
        }
    }
}
