//! What the machines leave behind, drawn anew every frame from the age of each omen. Transcribed from the web game's
//! shows of the same names (games/bastion3d/src/sky/*-show.ts), number for number.
mod aura;
mod blows;
mod casts;
mod cut;
mod drake;
mod emperor;
mod fallen;
mod gravity;
mod judge;
mod titan;
mod yard;
use super::super::sky::{Forge, Note, Omen, Stage};
use super::storm::Hue;
use super::storm::*;
use super::*;
pub use aura::Memory;
pub use yard::Memory as Yarn;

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
    fn at(&self, i: usize) -> P3 {
        [self.path[i], self.path[i + 1], self.path[i + 2]]
    }
}
/// Seconds it shows, and how hard it is felt.
fn life(kind: Omen) -> (f32, f32) {
    use Omen::*;
    match kind {
        Muzzle => (1.1, 0.04),
        Fork => (1.2, 0.1),
        Chain => (1., 0.05),
        Nova => (1.6, 0.05),
        Spark => (0.6, 0.),
        Fist => (1.1, 0.14),
        Quake => (2.6, 0.075),
        Rend => (1.1, 0.07),
        Fulgur => (2.2, 0.08),
        Scythes => (1.6, 0.01),
        Gale => (2.2, 0.),
        Seal => (2., 0.),
        Verdict => (2.5, 0.),
        Leap => (0.9, 0.05),
        Pulse => (0.9, 0.05),
        Mend => (1.2, 0.),
        Rift => (4., 0.02),
        Starfire => (2.2, 0.012),
        Gnash => (0.5, 0.09),
        Crown => (3.2, 0.085),
        Slash => (0.35, 0.02),
        Parting => (1., 0.01),
        Crush => (2.7, 0.09),
        Dig => (2.3, 0.3),
        Shatter => (3.2, 0.085),
        Squall => (1.5, 0.025),
        Geyser => (1.9, 0.045),
        Furrow => (4., 0.012),
        Unveil => (1.1, 0.4),
        Maul => (2.4, 0.03),
        Launch => (2.7, 0.08),
        Crater => (6., 0.09),
        Cleft => (4., 0.028),
        Weightless => (2.1, 0.02),
        Slam => (2.8, 0.09),
        Night => (6.3, 0.012),
        Sunk => (0.9, 0.12),
        Supernova => (6., 0.065),
        Aftershock => (1.8, 0.05),
        Tracer => (1.1, 0.),
        Boom => (3.2, 0.05),
        Pock => (1.2, 0.03),
        Rail => (1.2, 0.12),
        Lance => (1.4, 0.16),
        Lift => (2.2, 0.08),
        Doom => (4., 0.4),
        Shock => (0.4, 0.),
        Dent => (1., 0.),
        Burst => (1.4, 0.03),
    }
}
/// Draws the stage as it was `lag` seconds before its step. Returns the hardest blow that fell since `dt` before.
pub fn draw(s: &mut Storm, stage: &Stage, step: u32, r: &Forge, lag: f32, dt: f32) -> [f32; 3] {
    use Omen::*;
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
        match note.kind {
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
            Tracer => yard::powder::tracer(s, n, a),
            Boom => yard::powder::boom(s, n, a),
            Pock => yard::powder::pock(s, n, a),
            Lift => yard::powder::lift(s, n, a),
            Rail => yard::volt::rail(s, n, a),
            Lance => yard::volt::lance(s, n, a),
            Doom => yard::volt::doom(s, n, a, r.yard.doom.lasts),
            Shock => yard::volt::shock(s, n, a),
            Burst => yard::shield::burst(s, n, a),
            // The shield itself rings.
            Dent => {}
        }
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
