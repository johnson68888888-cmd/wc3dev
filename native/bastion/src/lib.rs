//! Standalone deterministic campaign and draw packet builder.
#![forbid(unsafe_code)]
mod audit;
pub use audit::Report;
mod city;
mod climate;
mod combat;
pub mod companions;
mod data;
mod digest;
mod dispatch;
mod legacy;
pub use data::{
    Catalog,
    profile::{Options, Preset},
};
pub use legacy::Archive;
pub mod deeds;
mod effects;
mod events;
mod forts;
mod frontier;
mod game;
mod gear;
mod hero;
mod kinds;
mod lab;
#[cfg(test)]
mod lab_tests;
#[cfg(any(test, feature = "league"))]
pub mod league;
mod local;
mod march;
mod math;
mod model;
mod orders;
mod overlay;
mod persistence;
mod probe;
mod random;
mod replay;
pub use replay::replay_info;
mod research;
mod rules;
mod seats;
mod session;
mod space;
mod strike;
mod tactics;
mod targeting;
#[cfg(test)]
mod tests;
mod timing;
#[cfg(test)]
mod traces;
mod unsealed;
mod verify;
mod view;
mod war;
mod waves;
mod wild;
pub mod worker;
mod world;
pub use probe::Verdict;
pub use session::Session;
pub use view::{crowd, lands};
pub use world::forge::{Land, Spec, soil::Soil};
