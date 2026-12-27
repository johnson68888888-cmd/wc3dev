//! Standalone deterministic campaign and draw packet builder.
#![forbid(unsafe_code)]
mod city;
mod climate;
mod combat;
#[cfg(test)]
mod digest;
mod effects;
mod forts;
mod frontier;
mod game;
mod gear;
mod hero;
mod march;
mod model;
mod orders;
mod probe;
mod research;
mod rules;
mod session;
mod space;
mod tactics;
#[cfg(test)]
mod tests;
mod timing;
#[cfg(test)]
mod traces;
mod view;
mod war;
mod waves;
mod wild;
pub mod worker;
mod world;
pub use session::Session;
