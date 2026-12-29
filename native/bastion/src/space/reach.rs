//! How far a weapon carries. Every distance ends at the edge of the target's body, as the players see it: a blade that
//! touches a colossus hits it, though the middle of the colossus is two metres further in.
use crate::{game::Sim, math, model::*, targeting::Target};
/// The plague king is as wide as his boils, but whoever swings with a windup steps in to his torso.
const TORSO: f32 = 1.12;
/// Half the shoulders of a soldier. He strikes a wall from as much further off.
const SHOULDER: f32 = 0.28;

/// Which bodies a search counts.
#[derive(Clone, Copy, Default, PartialEq)]
pub enum Girth {
    /// The distance runs from middle to middle.
    None,
    #[default]
    Full,
    /// To the torso.
    Trim,
}
#[derive(Clone, Copy, Default)]
pub struct Reach {
    pub range: f32,
    pub min: f32,
    pub girth: Girth,
}
impl Reach {
    pub fn to(range: f32) -> Self {
        Self { range, ..Self::default() }
    }
    /// From middle to middle.
    pub fn bare(range: f32) -> Self {
        Self { range, min: 0., girth: Girth::None }
    }
    pub fn of(d: &Spec, range: f32) -> Self {
        Self { range, min: d.min, girth: if d.trim { Girth::Trim } else { Girth::Full } }
    }
    pub fn body(&self, r: &Rules, k: UnitKind) -> f32 {
        match self.girth {
            Girth::None => 0.,
            Girth::Trim if k == UnitKind::KING => TORSO,
            _ => r.units[k].body,
        }
    }
    /// The widest body a search can meet.
    pub fn widest(&self, r: &Rules) -> f32 {
        if self.girth == Girth::None { 0. } else { r.widest }
    }
    /// Whether a target `dist2` away, whose body takes up `body`, is neither too far nor too near.
    pub fn holds(&self, dist2: f32, body: f32) -> bool {
        let gap = gap(dist2, body);
        gap <= self.range && (self.min <= 0. || gap >= self.min)
    }
}
/// Metres of open ground up to a body. Negative inside it.
#[inline]
pub fn gap(dist2: f32, body: f32) -> f32 {
    math::sqrt(dist2) - body
}
/// Whether a body `dist2` away can be no nearer than `best`. Saves the root for most of a crowd; the margin leaves
/// ties to `gap`.
#[inline]
pub fn beyond(dist2: f32, best: f32, body: f32) -> bool {
    let far = best + body;
    far < 0. || dist2 > far * far * 1.0001 + 1e-6
}
impl Rules {
    pub(crate) fn measure_bodies(&mut self) {
        self.widest = 0.;
        for i in 0..self.units.len() {
            let k = UnitKind::at(i);
            let d = &mut self.units[k];
            d.trim = d.contract || d.wild.active() || matches!(k, UnitKind::BLADEMASTER | UnitKind::FROST_KNIGHT);
            if let Some(other) = &mut d.simultaneous {
                other.trim = d.trim
            }
            self.widest = self.widest.max(d.body)
        }
        let corner = |d: &Spec| math::hypot(d.width as f32, d.depth as f32) * 0.5;
        self.half_site = self.buildings.iter().map(corner).fold(0., f32::max)
    }
}
impl Sim {
    /// What the target's own body adds to the reach of `d`.
    pub fn girth(&self, r: &Rules, d: &Spec, q: Target) -> f32 {
        match q {
            Target::Unit(i) => Reach::of(d, 0.).body(r, self.s.units[i].k),
            Target::Site(_) => shoulder(d),
        }
    }
    /// What a raider's arm gains on a giant or a guest from another age: he claws at the outside of it.
    pub fn outskirts(&self, r: &Rules, u: &Body) -> f32 {
        let d = &r.units[u.k];
        let vast = d.contract && d.body > SHOULDER * 2.
            || d.wild.active()
            || r.tide.fighter(u.k).is_some()
            || r.sky.machine(u.k).is_some()
            || r.arcane.mage(u.k).is_some();
        self.rim(r, u.id) + if vast { (d.body - SHOULDER).max(0.) } else { 0. }
    }
    /// Middle to middle, how far a raider strikes at this soldier.
    pub fn claws(&self, r: &Rules, d: &Spec, u: &Body) -> f32 {
        d.range.max(d.body + r.zombie.reach_soldier) + self.outskirts(r, u)
    }
}
/// A wall has an edge already. Only an arm is measured from the shoulder.
pub fn shoulder(d: &Spec) -> f32 {
    if d.hand_to_hand() { SHOULDER } else { 0. }
}
#[cfg(test)]
#[path = "reach_tests.rs"]
mod tests;
