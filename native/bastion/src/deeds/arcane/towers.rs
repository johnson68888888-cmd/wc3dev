//! Court tower definitions and attack dimensions.
use super::*;

#[derive(Clone, Copy, PartialEq, Eq, Deserialize, Serialize, Debug)]
pub enum Tower {
    Spring,
    Ember,
    Storm,
    Rime,
    Lance,
    Barrier,
    Doom,
}
/// One kind of tower: where its spell leaves it (`top` up, `ahead` in front, both times `size`), and its pace.
#[derive(Clone, Deserialize)]
pub struct Plan {
    pub site: Building,
    pub id: Tower,
    pub ground: f32,
    pub size: f32,
    pub every: f32,
    pub windup: f32,
    pub top: f32,
    pub ahead: f32,
    /// The landmark that must be held, and the lord who must have fallen.
    pub holds: String,
    pub master: Option<String>,
}
/// Seconds a tower stands still after its spell before it counts to the next.
pub(super) const AFTER: f32 = 1.3;
pub mod breath {
    pub const LASTS: f32 = 1.2;
    pub const BEATS: usize = 9;
    pub const HALF: f32 = 9.;
    pub const R: f32 = 3.6;
    pub const BURNS: f32 = 4.;
}
pub mod skybolt {
    pub const WAIT: f32 = 0.3;
    pub const R: f32 = 6.;
    pub const SHARE: f32 = 2.6;
    pub const LINKS: usize = 6;
    pub const LINKED: usize = 9;
    pub const REACH: f32 = 9.;
}
pub mod comet {
    pub const FALLS: f32 = 0.85;
    pub const R: f32 = 8.;
}
/// The lance's one straight beam: its foot ploughs across the crowd, `SIDE` metres to each hand of its foe.
pub mod blade {
    pub const LASTS: f32 = 0.7;
    pub const SIDE: f32 = 14.;
    pub const CUTS: usize = 15;
    pub const R: f32 = 4.;
    pub const AFTER: f32 = 0.12;
    pub const DIP: f32 = 0.22;
    pub const HOLD: f32 = 0.32;
    /// Where its turret sits on the tower, up and ahead, and how far over that its barrel tips.
    pub const SEAT: [f32; 2] = [3.92, -0.5];
    pub const HINGE: f32 = 1.6;
}
/// Then the whole furrow goes up at once: metres before and behind it, share of the tower's damage.
pub(super) mod upheaval {
    pub const NEAR: f32 = 5.;
    pub const BEYOND: f32 = 11.;
    pub const SHARE: f32 = 4.;
    pub const PUSH: f32 = 4.;
    pub const STUN: f32 = 1.2;
}
pub mod dome {
    pub const R: f32 = 13.;
    pub const SHOTS: i32 = 40;
    pub const BEARS: f32 = 1800.;
    pub const BACK: f32 = 20.;
    pub const BURSTS: f32 = 16.;
    pub const DMG: f32 = 240.;
}
/// Pairings the high tower waits for, or seconds without any. Then stars fall, the last of them much the greatest.
pub mod sentence {
    pub const NEEDS: u32 = 4;
    pub const ALONE: f32 = 45.;
    pub const WARNS: f32 = 1.5;
    pub const R: f32 = 12.;
    pub const STARS: usize = 9;
    pub const APART: f32 = 0.11;
    pub const LAST: f32 = 0.75;
    pub const GREAT: f32 = 10.;
    pub const FALLS: f32 = WARNS + STARS as f32 * APART + LAST;
}
/// How far off the middle the lance looks `u` of the way through its sweep: slow to bite, then hard across.
pub fn sweep_at(far: f32, u: f32) -> f32 {
    0.75f32.min(blade::SIDE / far) * (2. * u * u * (3. - 2. * u) - 1.)
}
/// Where star `k` of the constellation over `p` hangs and falls.
pub fn star_spot(p: P, k: usize) -> P {
    let turn = (k * 4) as f32 * std::f32::consts::TAU / sentence::STARS as f32;
    p.along(turn, sentence::R * if k.is_multiple_of(3) { 0.42 } else { 0.74 })
}
