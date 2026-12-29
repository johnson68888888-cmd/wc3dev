//! What the machines leave behind, drawn anew every frame from the age of each omen. Transcribed from the web game's
//! shows of the same names (games/bastion3d/src/sky/*-show.ts), number for number.
use crate::deeds::show::forms::{Spray, Stamp};
mod aura;
mod blows;
mod casts;
mod cut;
mod drake;
mod emperor;
mod fallen;
mod gravity;
mod judge;
mod shaft;
use shaft::midpoints;
mod titan;
mod yard;
use super::super::sky::{Forge, Note, Omen, Stage};
use super::storm::Hue;
use super::storm::*;
use super::*;
pub use aura::Memory;
pub use yard::Memory as Yarn;

struct Debris {
    rocks: i32,
    size: f32,
    speed: f32,
    heat: f32,
}
impl Debris {
    fn scatter(self, s: &mut Storm, [x, z]: [f32; 2], age: f32, seed: i32, (sparks, reach): (i32, f32)) {
        s.throw_rock([x, z], age, Spray(self.rocks, self.speed, self.size, seed), self.heat);
        s.throw_sparks(x, z, age, sparks, reach, seed)
    }
}
/// An omen with its heights brought down to the world's.
#[derive(Clone)]
pub struct Mark {
    pub p: P3,
    pub yaw: f32,
    pub size: f32,
    pub seed: i32,
    pub path: Vec<f32>,
}
impl Mark {
    fn plate_ring(&self, s: &mut Storm, a: f32, count: i32, step: f32, r: f32) {
        for i in 0..count {
            let turn = i as f32 * step;
            s.plate(Stamp([self.p[0] + turn.cos() * r, self.p[2] + turn.sin() * r], 1.1, turn), a, self.seed + i, 0.)
        }
    }
    fn of(s: &Storm, n: &Note) -> Self {
        let mut path = n.path.clone();
        // Where triples of a path are points, they stand on their own ground.
        let points = match n.kind {
            Omen::Fork | Omen::Chain | Omen::Mend | Omen::Verdict => 0,
            Omen::Tracer | Omen::Rail | Omen::Lance | Omen::Doom | Omen::Shock => 0,
            Omen::Starfire => 1,
            _ => path.len(),
        };
        let until = if n.kind == Omen::Verdict { 3 } else { path.len() };
        for q in path[points..until.max(points)].as_chunks_mut::<3>().0 {
            q[1] += s.floor(q[0], q[2])
        }
        Self { p: [n.p.0, n.y + s.floor(n.p.0, n.p.1), n.p.1], yaw: n.yaw, size: n.size, seed: n.seed, path }
    }
    /// Ahead and to the side of it, on the plane.
    fn way(&self) -> (f32, f32) {
        self.yaw.sin_cos()
    }
    /// The point `d` metres from it along `turn` (radians from +x to +z), `up` above the ground there.
    fn round(&self, s: &Storm, turn: f32, d: f32, up: f32) -> P3 {
        let (z, x) = turn.sin_cos();
        let (x, z) = (self.p[0] + x * d, self.p[2] + z * d);
        [x, s.floor(x, z) + up, z]
    }
    fn ends(&self) -> (P3, P3) {
        (self.at(0), self.at(3))
    }
    fn at(&self, i: usize) -> P3 {
        [self.path[i], self.path[i + 1], self.path[i + 2]]
    }
}
/// Seconds it shows, and how hard it is felt.
fn life(kind: Omen) -> (f32, f32) {
    match kind {
        Omen::Muzzle => (1.1, 0.04),
        Omen::Fork => (1.2, 0.1),
        Omen::Chain => (1., 0.05),
        Omen::Nova => (1.6, 0.05),
        Omen::Spark => (0.6, 0.),
        Omen::Fist => (1.1, 0.14),
        Omen::Quake => (2.6, 0.075),
        Omen::Rend => (1.1, 0.07),
        Omen::Fulgur | Omen::Lift => (2.2, 0.08),
        Omen::Scythes => (1.6, 0.01),
        Omen::Gale => (2.2, 0.),
        Omen::Seal => (2., 0.),
        Omen::Verdict => (2.5, 0.),
        Omen::Leap | Omen::Pulse => (0.9, 0.05),
        Omen::Mend => (1.2, 0.),
        Omen::Rift => (4., 0.02),
        Omen::Starfire => (2.2, 0.012),
        Omen::Gnash => (0.5, 0.09),
        Omen::Crown | Omen::Shatter => (3.2, 0.085),
        Omen::Slash => (0.35, 0.02),
        Omen::Parting => (1., 0.01),
        Omen::Crush => (2.7, 0.09),
        Omen::Dig => (2.3, 0.3),
        Omen::Squall => (1.5, 0.025),
        Omen::Geyser => (1.9, 0.045),
        Omen::Furrow => (4., 0.012),
        Omen::Unveil => (1.1, 0.4),
        Omen::Maul => (2.4, 0.03),
        Omen::Launch => (2.7, 0.08),
        Omen::Crater => (6., 0.09),
        Omen::Cleft => (4., 0.028),
        Omen::Weightless => (2.1, 0.02),
        Omen::Slam => (2.8, 0.09),
        Omen::Night => (6.3, 0.012),
        Omen::Sunk => (0.9, 0.12),
        Omen::Supernova => (6., 0.065),
        Omen::Aftershock => (1.8, 0.05),
        Omen::Tracer => (1.1, 0.),
        Omen::Boom => (3.2, 0.05),
        Omen::Pock => (1.2, 0.03),
        Omen::Rail => (1.2, 0.12),
        Omen::Lance => (1.4, 0.16),
        Omen::Doom => (4., 0.4),
        Omen::Shock => (0.4, 0.),
        Omen::Dent => (1., 0.),
        Omen::Burst => (1.4, 0.03),
    }
}
/// Draws the stage as it was `lag` seconds before its step. Returns the hardest blow that fell since `dt` before.
pub fn draw(s: &mut Storm, stage: &Stage, step: u32, r: &Forge, lag: f32, dt: f32) -> [f32; 3] {
    let mut jolt = [0f32; 3];
    for note in &stage.notes {
        let a = (step as f32 - note.at as f32) * DT - lag;
        let (long, shake) = life(note.kind);
        if a < 0. || a > long {
            continue;
        }
        if a <= dt && shake * note.size > jolt[2] {
            jolt = [note.p.0, note.p.1, shake * note.size]
        }
        let n = &Mark::of(s, note);
        omen(s, n, a, note.kind, stage, r);
    }
    for q in &stage.shots {
        yard::shots::fly(s, q, &r.yard.siege, lag)
    }
    yard::draw(s, stage, r, step, lag);
    let felt = aura::draw(s, stage, r, lag);
    if felt[2] > jolt[2] {
        jolt = felt
    }
    jolt
}
fn omen(s: &mut Storm, n: &Mark, a: f32, kind: Omen, stage: &Stage, r: &Forge) {
    use Omen::*;
    match kind {
        Muzzle => blows::muzzle(s, n, a),
        Fork => blows::forked(s, n, a),
        Chain => blows::chain(s, n, a),
        Nova => blows::nova(s, n, a),
        Spark => blows::spark(s, n, a),
        Fist => blows::fist(s, n, a),
        Quake => blows::quake(s, n, a),
        Rend => blows::rend(s, n, a),
        Gale => blows::gale(s, n, a),
        Seal => casts::seal(s, n, a, stage),
        Leap => casts::leap(s, n, a),
        Pulse => casts::pulse(s, n, a),
        Mend => casts::mend(s, n, a),
        Rift => casts::rift(s, n, a),
        Verdict => judge::verdict(s, n, a, stage),
        Slash => judge::slash(s, n, a),
        Parting => judge::parting(s, n, a),
        Starfire => drake::starfire(s, n, a),
        Gnash => drake::gnash(s, n, a),
        Crown => drake::crown(s, n, a, r.crown),
        Crush => titan::crush(s, n, a),
        Dig => titan::dig(s, n, a),
        Shatter => titan::shatter(s, n, a),
        Fulgur => emperor::fulgur(s, n, a),
        Scythes => emperor::scythes(s, n, a),
        Squall => emperor::squall(s, n, a),
        Geyser => emperor::geyser(s, n, a),
        Furrow => emperor::furrow(s, n, a),
        Unveil => emperor::unveil(s, n, a),
        Maul => cut::maul(s, n, a),
        Cleft => cut::cleft(s, n, a, &r.verdict),
        Launch => fallen::launch(s, n, a),
        Crater => fallen::crater(s, n, a),
        Night => fallen::night(s, n, a, &r.end),
        Sunk => fallen::sunk(s, n, a),
        Supernova => fallen::supernova(s, n, a, &r.end),
        Aftershock => fallen::aftershock(s, n, a),
        Weightless => gravity::weightless(s, n, a, r.invert.down - r.invert.lift, r.invert.turns),
        Slam => gravity::slam(s, n, a),
        Tracer | Boom | Pock | Lift | Rail | Lance | Doom | Shock | Burst | Dent => yard::omen(s, n, a, kind, r),
    }
}
