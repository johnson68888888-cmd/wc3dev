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
    /// Out of its lair.
    Birth,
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
    /// The bats bite, a shower strikes, its thorns break; the furrows go up, the lance goes through, its forest opens.
    Bite,
    Pours,
    Breaks,
    Erupts,
    Pierces,
    Forest,
    /// The great cut lights a facet; the shards of a slash, and the fin of glass of a full stone. A pair of wings throws, or all three call their blades home.
    Facet,
    Shards,
    Sliver,
    Quills,
    /// Stretches of what runs along a strip.
    Rift,
    Crumble,
    Crescent,
    Embers,
    /// A leap of fire lands; a cut of one unseen; a sword goes into the ground, and falls for good; a shadow cuts.
    Lands,
    Cut,
    Stands,
    Rains,
    Shadow,
    /// The warlock's bolt and star, the guard's crescent, what the executioner hooks and how it ends.
    Bolt,
    Star,
    Moon,
    Hooks,
    Hooked,
}
#[derive(Clone, Deserialize)]
pub struct Book {
    pub heard: BTreeMap<Sign, Vec<(f32, usize)>>,
    pub sounds: Vec<String>,
    /// How many times further than their size the slighter forms reach.
    pub wide: f32,
    /// Those who serve the widow, in the order of their coffins.
    pub servants: crate::kinds::roster::Roster<super::retinue::Servitor>,
}
