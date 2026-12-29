//! Leader traits and the king's reinforcements.
use super::*;
/// What the hits of a leader leave in their victims.
#[derive(Clone, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Creed {
    /// Every so many moves that hit, a blast follows.
    Crown { every: u32, delay: f32, r: f32, amount: f32 },
    /// So many threads within the time close: harm, and it is held.
    Cocoon { most: u32, time: f32, amount: f32, hold: f32 },
    /// Struck by all three heads within the time, its soul bursts.
    Souls { time: f32, r: f32, amount: f32 },
    /// Harm every second for each dose.
    Venom { most: u32, time: f32, amount: f32 },
}
pub(super) fn common() -> Vec<u32> {
    vec![32, 32, 0]
}
/// How the corpse king changes as his life runs out.
#[derive(Clone, Deserialize)]
pub struct Reign {
    /// Shares of his life at which his second and his third stage begin.
    pub rage: [f32; 2],
    /// Times his pace in the last stage, and seconds by which his plain blow comes sooner there.
    pub pace: f32,
    pub haste: f32,
    /// Elites he calls up, and how far from him they rise.
    pub guards: u32,
    pub ring: f32,
    /// Seconds from the last stage to the first nova.
    pub wait: f32,
}
