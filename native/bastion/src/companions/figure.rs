//! Compact presentation data shared by combat and rehearsal. Distances preserve footfall across speed changes.
use super::{ARRIVE, Group, Member, P, Pose, RETIRE};
use serde::Serialize;

#[derive(Serialize, Debug, Copy, Clone, PartialEq)]
pub struct Figure {
    pub at: P,
    pub yaw: f32,
    pub target: Option<u32>,
    pub aim: P,
    pub pose: Pose,
    pub phase: f32,
    pub metres: f32,
    pub health: u32,
    pub show: f32,
    pub trophies: u8,
    pub passenger: Option<u32>,
}

impl Group {
    /// Retain the slot index, including retired slots. The renderer skips zero visibility.
    pub fn figures(&self) -> impl ExactSizeIterator<Item = Figure> + '_ {
        self.members().iter().map(|m| m.sample(self.tuning.windup))
    }
}

impl Member {
    fn sample(&self, windup: u16) -> Figure {
        let t = f32::from(self.phase);
        let base = f32::from(windup);
        let phase = match self.pose {
            Pose::Idle => f32::from(self.phase % 46) / 46.,
            Pose::Walk => f32::from(self.phase % 15) / 15.,
            Pose::Arrive => t / f32::from(ARRIVE),
            Pose::Die => t / f32::from(RETIRE),
            Pose::Hit => t / 6.,
            Pose::Attack if t <= base => t / base * 0.54,
            Pose::Attack => 0.54 + (t - base) / 6. * 0.46,
        };
        let show = match self.pose {
            Pose::Arrive => phase,
            Pose::Die => 1. - phase,
            _ => 1.,
        };
        Figure {
            at: self.at,
            yaw: self.facing,
            target: self.target,
            aim: self.aim,
            pose: self.pose,
            phase,
            metres: self.metres,
            show,
            health: self.hp,
            trophies: self.trophies,
            passenger: self.passenger,
        }
    }
}
