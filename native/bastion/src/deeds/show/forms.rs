//! Geometry, light and timing shared by faction effects.
use super::storm::{Hue, P3};

/// Ground position, size and turn in radians.
#[derive(Clone, Copy)]
pub struct Stamp(pub [f32; 2], pub f32, pub f32);

/// Colour and strength.
#[derive(Clone, Copy)]
pub struct Glow(pub Hue, pub f32);

/// Age and duration in seconds.
#[derive(Clone, Copy)]
pub struct Life(pub f32, pub f32);

/// Particle count, launch speed, size and seed.
#[derive(Clone, Copy)]
pub struct Spray(pub i32, pub f32, pub f32, pub i32);

/// Direction, spin, length and width of a solid.
#[derive(Clone, Copy)]
pub struct Axis(pub P3, pub f32, pub f32, pub f32);
