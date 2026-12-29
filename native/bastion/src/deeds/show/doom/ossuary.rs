//! The bone emperor: chiselled holes and the lances that run on from them, grooves raked home, a fist out of the
//! ground, the clap and its tolls, the claws that stand round whoever he has struck, and the green fire of his bones.
use crate::deeds::show::forms::{Axis, Life, Spray, Stamp};
mod fingers;
pub(super) use fingers::breathe;
mod fist;
use super::super::super::doom::{Stunt, cage, clap, decree, knell, rake, toll};
use super::*;
pub(super) use fist::{caged, knelled};

pub const SOUL: [f32; 3] = [0.1, 0.62, 0.3];
/// Metres from joint to joint of his middle finger, the claw last.
const JOINTS: [f32; 4] = [1.5254, 1.4541, 0.8967, 1.047];
const FINGER: f32 = 4.9232;
/// Radians each joint is bent. Joint 0 stands on its base.
type Curl = [f32; 4];
const OPEN: Curl = [-0.5, 0.15, 0.3, 0.3];
const SHUT: Curl = [0.42, 0.62, 0.62, 0.45];
const LANCE: Curl = [-0.12, 0.1, 0.14, 0.12];
/// The gap he leaves for whoever is quick lies on the far side, between the thumb and the little finger.
const ROOTS: [f32; 5] = [-2.35, -1.2, 0., 1.2, 2.35];

impl Storm {
    fn joint(&mut self, k: usize, at: P3, way: P3, back: P3, long: f32) {
        let list = &mut self.works.bones[k];
        if long >= 0.01 && list.len() < 96 {
            let side = unit(cross(way, back));
            let back = cross(side, way);
            list.push(super::super::ink::place(at, mul(side, long), mul(way, long), mul(back, long), [0.; 4]))
        }
    }
    /// A finger standing at `root`, out of the ground along `up`, bending towards `inward`, `size` times his own.
    /// `loose` seconds after it broke, its joints fall one after the other, the claw first.
    pub fn finger(&mut self, root: P3, up: P3, inward: P3, size: f32, curl: Curl, loose: f32) {
        let mut at = root;
        let mut a = 0.;
        for k in 0..4 {
            a += curl[k];
            let (s, c) = f32::sin_cos(a);
            let mut way = unit(add(mul(up, c), mul(inward, s)));
            let back = unit(less(mul(up, s), mul(inward, c)));
            let long = size * JOINTS[k];
            let next = add(at, mul(way, long));
            let b = loose - (3 - k) as f32 * 0.13;
            if b > 0. {
                // Down, over, and under the ground.
                let y = at[1] - 8.5 * b * b;
                let rest = root[1] + 0.25;
                at[1] = if y < rest { rest - (b - 0.9).max(0.) * 1.6 } else { y };
                way[1] *= (1. - b * 2.2).max(0.);
                way[0] += 0.25 * (b * 2.).min(1.) * (k as f32 - 1.5);
                way = unit(way)
            }
            self.joint(k, at, way, back, long);
            at = next
        }
    }
    /// One loose joint `long` metres, its root at `p`, pointing along `to`.
    pub fn shard_of(&mut self, p: P3, to: P3, long: f32, k: usize) {
        let way = unit(to);
        self.joint(k, p, way, unit([way[1], -way[0], 0.3]), long)
    }
    fn joints(&mut self, o: &Mark, up: f32, a: f32, n: i32, speed: f32, long: f32) {
        if a <= 0. || a > 1.5 {
            return;
        }
        for (i, j, turn) in sectors(n, o.seed, 7) {
            let (dx, dz) = turned(turn, 1.);
            let v = speed * (0.4 + 0.6 * dice(j, 2)) * a;
            let y = o.p[1] + up + (3. + speed * 0.8 * dice(j, 3)) * a - 9. * a * a;
            let (x, z) = (o.p[0] + dx * v, o.p[2] + dz * v);
            if y >= self.floor(x, z) - 0.2 {
                let (s, c) = (a * (6. + 9. * dice(j, 4)) + i as f32).sin_cos();
                self.shard_of([x, y, z], [dx * c, s, dz * c], long * (0.5 + 0.6 * dice(j, 5)), (i % 4) as usize)
            }
        }
    }
    /// Gobs of fire thrown up and out from (x, z).
    fn cinders(&mut self, [x, z]: [f32; 2], b: f32, n: i32, speed: f32, size: f32, seed: i32) {
        if b <= 0. || b > 1.5 {
            return;
        }
        for (_, j, turn) in sectors(n, seed, 5) {
            let (dx, dz) = turned(turn, speed * (0.2 + 0.5 * dice(j, 2)));
            let lift = speed * (0.6 + 0.7 * dice(j, 3));
            let (px, pz) = (x + dx * b, z + dz * b);
            let high = 0.5 + lift * b - 10. * b * b;
            if high >= 0. {
                let wide = size * (0.35 + 0.65 * dice(j, 4).powi(2)) * (1. - 0.45 * b);
                let p = [px, self.floor(px, pz) + high, pz];
                self.drop(Wet::Pyre, p, [dx, lift - 20. * b, dz], wide, 1.1 - 0.7 * b)
            }
        }
    }
    /// A torn sheet of his fire.
    fn pyre(&mut self, [x, z]: [f32; 2], age: f32, seed: i32, w: Curtain, run: f32) {
        self.torn(Wet::Pyre, Curtain { x, z, age, rise: 0.09, seed: seed as f32, ..w }, run)
    }
}
/// How a sheet stands: its radii, height, how far it is thrown out, and the seconds it hangs and falls.
fn sheet(rx: f32, rz: f32, high: f32, out: f32, hang: f32, fall: f32) -> Curtain {
    Curtain { rx, rz, high, out, hang, fall, ..Curtain::default() }
}
fn ahead(o: &Mark, far: f32, left: f32) -> [f32; 2] {
    let (s, c) = o.yaw.sin_cos();
    [o.p[0] + s * far + c * left, o.p[2] + c * far - s * left]
}
/// A lance of bone shoots out of the ground, leaning along `turn`, burns at its foot and falls to pieces.
fn lance(s: &mut Storm, [x, z]: [f32; 2], turn: f32, tall: f32, b: f32, stays: f32, seed: i32) {
    if b <= 0. || b > stays + 2.4 {
        return;
    }
    let (dx, dz) = turned(turn, 1.);
    let up = 1. - (-b * 19.).exp();
    let y = s.floor(x, z);
    let lean = 0.34 + 0.2 * dice(seed, 1);
    let root = [x, y - tall * (1.02 - 0.95 * up), z];
    s.finger(root, [dx * lean, 1., dz * lean], [dx, 0., dz], tall / FINGER, LANCE, b - stays);
    s.crust_cold(Stamp([x + dx, z + dz], 0.9 + tall * 0.13, dz.atan2(dx)), Life(b, 1.2), seed);
    if b > stays + 0.4 {
        return;
    }
    let low = ((stays + 0.4 - b) * 2.).min(1.);
    for i in 0..3 {
        let f = i as f32;
        let long = tall * (0.3 + 0.22 * dice(seed, i + 3)) * low * (0.8 + 0.2 * (b * 23. + f * 2.).sin());
        let (ox, oz) = turned(turn + (f - 1.) * 1.4, 0.5);
        s.jet([x + ox, y, z + oz], [dx * 0.2, 0.98, dz * 0.2], [long, 1.5], SOUL, seed + i, 0.1)
    }
}
pub fn prick(s: &mut Storm, o: &Mark, a: f32) {
    let [x, _, z] = o.p;
    let k = o.size;
    s.hole(o, 0.75 * k, a / 5.);
    s.plates([x, z], 1.2 * k, a, 8, 1.35 * k, o.seed);
    s.hurl([x, z], 0.4, a, Fragments { n: 7, speed: 8., size: 0.8 }, o.seed);
    s.dust_wall([x, z], [0.7, 2.4 * k], a, 14, 0.9, o.seed);
    s.throw_rock([x, z], a, Spray(14, 8., 0.4, o.seed), 0.);
    s.pyre([x, z], a, o.seed, sheet(0.8 * k, 0.8 * k, 3.4 * k, 1.6, 0.05, 0.4), 0.);
    s.cinders([x, z], a, 10, 9., 0.7, o.seed);
    if k <= 1. {
        return;
    }
    // The second finger splits the ground on, and lances run up the crack, each taller.
    for i in 0..6 {
        let u = i as f32 / 5.;
        let side = if i % 2 > 0 { 1. } else { -1. };
        let at = ahead(o, decree::FROM + (decree::TO - decree::FROM) * u, side * 0.75);
        let b = a - decree::WAIT - decree::OVER * u;
        lance(s, at, o.yaw + side * 0.5, 5. + 5.5 * u, b, 0.85 + 0.1 * i as f32, o.seed + i * 17);
        let w = Curtain { yaw: o.yaw, ..sheet(0.7, 1.5, 2.2 + 2.2 * u, 1.1, 0.03, 0.26) };
        s.pyre(at, b, o.seed + i, w, 0.);
        s.cinders(at, b, 6, 8. + 3. * u, 0.75, o.seed + i * 40)
    }
}
pub fn tolled(s: &mut Storm, o: &Mark, a: f32) {
    s.joints(o, 1.4, a, 16, 9., 0.95);
    if a > 1.2 {
        return;
    }
    for i in 0..20 {
        let j = o.seed + i * 3;
        let (dx, dz) = turned(i as f32 / 20. * TAU, 3. * spent(a * 7.) * (0.5 + 0.6 * dice(j, 1)));
        let y = o.p[1] + 1.3 + 2.4 * spent(a * 5.) * dice(j, 2);
        s.clod([o.p[0] + dx, y, o.p[2] + dz], 0.9 + a * 1.9, j, 0.03 + a * 0.75, BONE)
    }
}
/// A hand takes the weight.
pub fn tread(s: &mut Storm, o: &Mark, a: f32) {
    let ([x, _, z], k) = (o.p, o.size);
    s.dust_wall([x, z], [1.1 * k, 2.1 * k], a, 12, 0.8 + 0.5 * k, o.seed)
}
/// Five claws come home: the ground stands up before them and is thrown at him.
pub fn raked(s: &mut Storm, o: &Mark, a: f32) {
    let long = rake::FAR - rake::NEAR;
    let mid = (rake::FAR + rake::NEAR) * 0.5;
    rake_fire(s, o, a, long, mid);
    let [gx, gz] = ahead(o, mid, 0.);
    s.scar(gx, gz, long * 1.08, TAU * 0.5 - o.yaw, o.seed, a / 6.5);
    let (fx, fz) = turned(o.yaw, 1.);
    for i in 0..50 {
        let j = o.seed + i * 3;
        let u = ((i / 5) as f32 + dice(j, 1) * 0.7) / 10.;
        let b = a - 0.34 * u.powf(0.8);
        if b <= 0. || b > 1.9 {
            continue;
        }
        // What is torn out follows the hand for a moment.
        let [x, z] = ahead(o, rake::FAR - long * u - 2.2 * spent(b * 6.), ((i % 5) - 2) as f32 * 1.12);
        let turn = (-fz).atan2(-fx) + (dice(j, 2) - 0.5);
        s.crust_cold(Stamp([x, z], 0.9 + 1.2 * dice(j, 3), turn), Life(b, 0.25), j);
        if b < 1.4 {
            let p = [x, s.floor(x, z) + 0.4 + b * 1.4, z];
            s.clod(p, 1.1 + b * 2., j, 0.05 + b * 0.66, if i % 4 > 0 { CLOD } else { BONE })
        }
    }
    for i in 0..26 {
        let j = o.seed + 300 + i * 3;
        let b = a - 0.3 * dice(j, 1);
        let high = (5. + 6. * dice(j, 2)) * b - 10. * b * b;
        if b <= 0. || high < -0.3 {
            continue;
        }
        let far = rake::FAR - long * dice(j, 1) - (7. + 7. * dice(j, 3)) * b;
        let [x, z] = ahead(o, far, (dice(j, 4) - 0.5) * 5.);
        let size = 0.35 + 1.1 * dice(j, 5).powi(2);
        let way = [(b * 8. + i as f32).sin(), (b * 8.).cos(), 0.4];
        s.from(o.p[0], o.p[2], j);
        s.put(Relic::Block, [x, s.floor(x, z) + high, z], Axis(way, i as f32, size, size * 0.8), 0.)
    }
}
/// Fire follows the five claws home; what they dragged together goes up.
fn rake_fire(s: &mut Storm, o: &Mark, a: f32, long: f32, mid: f32) {
    for k in -2..=2 {
        let high = 2.5 + 0.7 * dice(o.seed, k + 5);
        let w = Curtain { yaw: o.yaw + TAU * 0.5, ..sheet(0.22, long * 0.5, high, 0.5, 0.1, 0.4) };
        s.pyre(ahead(o, mid, k as f32 * 1.12), a, o.seed + k, w, 0.3)
    }
    let at = ahead(o, rake::HEAP, 0.);
    let b = a - rake::BURST;
    if o.cut.is_some() {
        return;
    }
    if b < 0. {
        // The pile glows through before it goes.
        let u = 1. + b / 0.3;
        if u > 0. {
            s.glow([at[0], s.floor(at[0], at[1]) + 1.2, at[1]], 3. + 3. * u, SOUL, 1.3 * u)
        }
        return;
    }
    s.pyre(at, b, o.seed + 9, sheet(1.5, 1.5, 8.5, 3.2, 0.1, 0.5), 0.);
    s.pyre(at, b - 0.05, o.seed + 10, sheet(2.7, 2.7, 4.6, 2.4, 0.08, 0.45), 0.);
    s.cinders(at, b, 26, 15., 1.1, o.seed + 400);
    for i in 0..7 {
        let turn = o.yaw + i as f32 / 7. * TAU + 0.3 * dice(o.seed, i);
        let (dx, dz) = turned(turn, 2.2);
        let tall = 6. + 2.6 * dice(o.seed, i + 9);
        lance(s, [at[0] + dx, at[1] + dz], turn, tall, b - 0.02 * i as f32, 0.9, o.seed + 60 + i * 9)
    }
}
/// Whoever has been struck carries as many claws in the ground round it. A full count trembles.
pub fn marks(s: &mut Storm, stage: &Stage, lag: f32) {
    let Some(k) = stage.stances.iter().find(|b| b.form == crate::war::SLAB).map(|b| b.k) else { return };
    through(s, k, |s| {
        for q in &stage.tolled {
            let (x, z) = (q.p.0 / k, q.p.1 / k);
            let sunk = sat((q.age - lag - toll::LASTS + 0.6) / 0.6);
            for i in 0..q.n {
                let (dx, dz) = turned(0.6 + i as f32 * TAU / toll::FULL as f32, 1.);
                let r = q.r / k + 0.55;
                let shiver = if q.n == toll::FULL { 0.08 * (s.time * 43. + i as f32).sin() } else { 0. };
                let root = [x + dx * r, s.floor(x, z) + 1.75 - sunk * 2., z + dz * r];
                s.shard_of(root, [-dx * 0.35 + shiver, -1., -dz * 0.35], if q.wall { 2.3 } else { 1.9 }, 3)
            }
        }
    })
}
