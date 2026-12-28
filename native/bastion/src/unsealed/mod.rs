//! The last chapter belongs to the match. A rehearsal of five bosses never
//! changes its clocks, releases waves or earns a campaign victory.
pub mod defs;
use crate::{game::Sim, math, model::*, war, waves::HELL};
use serde::{Deserialize, Serialize};
#[cfg(test)]
mod tests;

mod birth;
mod breed;
mod clocks;
mod host;
mod hunt;
mod life;
mod places;
mod queue;
mod rewind;
mod travel;
pub use life::Shell;
mod breach;
mod revival;
mod throne;
mod verify;
mod watch;
pub use throne::Throne;
mod state;
pub use state::Seal;
use state::*;
