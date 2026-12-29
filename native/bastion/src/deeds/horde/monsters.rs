//! Stats for the special fighters mixed into a wave.
use super::*;
use crate::kinds::Building;
#[derive(Clone, Deserialize)]
pub struct Bloat {
    pub unit: UnitKind,
    /// The first wave with them, and their share of its walkers.
    pub(super) from: u32,
    pub(super) share: f32,
    pub r: f32,
    pub(super) amount: f32,
    pub(super) sound: usize,
}
#[derive(Clone, Deserialize)]
pub struct Breaker {
    pub unit: UnitKind,
    /// The first wave with them, their share of its fat ones, the most at once, and how many dead walk for each.
    pub(super) from: u32,
    pub(super) share: f32,
    pub(super) max: usize,
    pub(super) per: usize,
    pub r: f32,
    /// Damage to a building, and to a fighter.
    pub(super) site: f32,
    pub(super) amount: f32,
    pub(super) sound: usize,
}
#[derive(Clone, Deserialize)]
pub struct Ram {
    pub unit: UnitKind,
    pub(super) from: u32,
    pub(super) share: f32,
    /// Times as much against the wooden ones.
    pub(super) times: f32,
    pub(super) wood: Vec<Building>,
}
#[derive(Clone, Deserialize)]
pub struct Witch {
    pub unit: UnitKind,
    /// The first wave with them, and how many lead a wave of the two highest difficulties.
    pub(super) from: u32,
    pub(super) max: u32,
    pub(super) r: f32,
    pub(super) every: f32,
    /// Raised by one call, and by all calls of a wave.
    pub(super) count: u32,
    pub(super) most: u32,
    pub(super) sound: usize,
}
#[derive(Clone, Deserialize)]
pub struct Crowd {
    pub bloat: Bloat,
    pub breaker: Breaker,
    pub ram: Ram,
    pub witch: Witch,
}
