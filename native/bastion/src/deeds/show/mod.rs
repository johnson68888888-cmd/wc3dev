//! How let-loose water looks, placed anew every frame from the age of its cast. Nothing here strikes anybody and nothing
//! knows the engine: the client uploads the lists of `Ink` as they are.
pub mod arcane;
pub mod doom;
pub mod dread;
mod field;
pub mod forge;
pub mod grand;
pub mod home;
pub mod horde;
mod ink;
pub mod loom;
mod queen;
mod rest;
mod shots;
pub mod sod;
mod spill;
pub mod storm;
mod whale;
use super::*;
pub use ink::*;
pub use rest::Damp;

/// How long the wet ground of each is still to be seen after it ended, seconds.
pub fn linger(kind: Kind) -> f32 {
    match kind {
        Kind::Eddy | Kind::Walls => 3.5,
        Kind::Depths => 6.,
        Kind::Slam => 3.,
        Kind::Mine => 2.5,
        Kind::Spill | Kind::Backflow => 2.,
        _ => 1.,
    }
}
pub fn sat(v: f32) -> f32 {
    v.clamp(0., 1.)
}
pub fn glide(v: f32) -> f32 {
    let u = sat(v);
    u * u * (3. - 2. * u)
}
/// A fixed pseudo-random number in [0, 1) for item `i` of kind `k`.
pub fn dice(i: i32, k: i32) -> f32 {
    let mut h = i.wrapping_mul(374761393) ^ k.wrapping_mul(668265263);
    h = (h ^ ((h as u32) >> 13) as i32).wrapping_mul(1274126177);
    ((h ^ ((h as u32) >> 16) as i32) as u32) as f32 / 4294967296.
}
/// Fades a warning in at once and out after the blow. A cut one goes quickly.
fn shown(c: &Cast, t: f32, hit: f32) -> f32 {
    if c.cut { 1. - sat((t - c.end) / 0.25) } else { sat(t / 0.18).min(1. - sat((t - hit) / 0.3)) }
}
impl Scene {
    pub fn quiet(&self) -> bool {
        self.casts.is_empty() && self.splashes.is_empty() && self.veils.is_empty() && self.wet.is_empty()
    }
    /// Fills `ink` with the picture `back` steps before this scene's own.
    pub fn draw(&self, r: &Rules, back: f32, s: &mut Ink) {
        let lag = back * DT;
        s.time = self.step as f32 * DT - lag;
        let w = &r.tide;
        for c in &self.casts {
            let t = ((self.step - c.start) as f32 * DT - lag).max(0.);
            match c.kind {
                Kind::Lance => shots::lance(s, c, t, lag),
                Kind::Pearl => shots::pearl(s, c, t, lag),
                Kind::Spear | Kind::Pierce => shots::wake(s, w, c, t, lag),
                Kind::Arc => shots::bolt(s, c, t),
                Kind::Mine => shots::mine(s, w, c, t),
                Kind::Mend => shots::mending(s, w, c, t),
                Kind::Slam => queen::slam(s, w, c, t),
                Kind::Eddy => queen::eddy(s, w, c, t),
                Kind::Walls => queen::walls(s, w, c, t),
                Kind::Spill => queen::spill(s, w, c, t),
                Kind::Backflow => queen::backflow(s, w, c, t),
                Kind::Depths => whale::depths(s, w, c, t),
            }
        }
        spill::splashes(s, self, lag);
        spill::marks(s, self, back);
        rest::rest(s, self, back);
        spill::veils(s, self, back);
    }
}
