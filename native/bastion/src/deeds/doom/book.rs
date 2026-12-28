//! The calamities as data: tools/calamity.mjs writes the clips into the units' rows and the sounds into one of the rules.
use super::Sign;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

/// Every clip of the seven forms.
#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Deserialize, Serialize, Debug)]
pub enum Stunt {
    Idle,
    Walk,
    Death,
    Devour,
    Bite,
    /// A bite in a rage: the same, faster.
    Maul,
    Sweep,
    Spit,
    Siphon,
    Dive,
    Under,
    Breach,
    Frenzy,
    Uproot,
    Decree,
    Rake,
    Cage,
    Knell,
    Sunder,
    Cleave,
    Rift,
    Quills,
    Starfall,
    Shroud,
    Arise,
    Seven,
    Reap,
    Pyre,
    Blades,
    Flash,
    Banquet,
    Talons,
    Shower,
    Summon,
    Swap,
    Redden,
    Unfurl,
    Rip,
    Lance,
    Swarm,
    Puppets,
    Beats,
    Fury,
    Spikes,
    Ram,
    Overload,
}
/// Blows that land later than the beat that called for them.
#[derive(Clone, Copy, PartialEq, Eq, Deserialize, Serialize, Debug)]
pub enum Fate {
    /// A glob comes down, and its pool goes on eating.
    Splash,
    Simmer,
    /// The crack runs on, the heap goes up, the fist shuts and bursts, a toll passes.
    Crack,
    Heap,
    Shuts,
    Bursts,
    Tolls,
    /// A spike of the runaway god lands.
    Nail,
}
#[derive(Clone, Deserialize)]
pub struct Book {
    pub heard: BTreeMap<Sign, Vec<(f32, usize)>>,
    pub sounds: Vec<String>,
    /// How many times further than their size the slighter forms reach.
    pub wide: f32,
}
