//! Compact presentation data shared by combat and rehearsal. Distances preserve footfall across speed changes.
use super::{ARRIVE, Group, Member, P, Pose, RETIRE};
use serde::{Deserialize, Serialize};

/// An interrupted windup withdraws over a few ticks. Its old aim is relative, with no target ID or impact.
#[derive(Serialize, Deserialize, Debug, Copy, Clone, PartialEq)]
pub struct Release {
    pub phase: f32,
    pub radius: f32,
    pub angle: f32,
    pub age: u8,
}

impl Release {
    pub(super) fn valid(self) -> bool {
        (0.0..=1.).contains(&self.phase)
            && (0.0..=64.001).contains(&self.radius)
            && self.angle.is_finite()
            && self.age < 5
    }
}

#[derive(Serialize, Debug, Copy, Clone, PartialEq)]
pub struct Figure {
    pub at: P,
    pub yaw: f32,
    /// Displacement and heading change since the last tick. Gait is the share of the moving pose.
    pub travel: P,
    pub gait: f32,
    pub turn: f32,
    pub bank: f32,
    pub target: Option<u32>,
    pub aim: P,
    pub pose: Pose,
    pub phase: f32,
    pub metres: f32,
    pub health: u32,
    pub show: f32,
    pub trophies: u8,
    pub passenger: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub release: Option<Release>,
}

impl Group {
    /// Retain the slot index, including retired slots. The renderer skips zero visibility.
    pub fn figures(&self) -> impl ExactSizeIterator<Item = Figure> + '_ {
        self.members().iter().map(|m| m.sample(self.tuning.windup))
    }
}

impl Member {
    pub(super) fn retract(&mut self, windup: u16) {
        self.release = match self.pose {
            Pose::Attack if self.target.is_some() && self.phase < windup + 6 => Some(Release {
                phase: self.animation_phase(windup),
                radius: crate::math::sqrt(self.at.dist2(self.aim)),
                angle: self.at.aim(self.aim) - self.facing,
                age: 0,
            }),
            Pose::Walk | Pose::Idle | Pose::Die => self.release.and_then(|mut r| {
                r.age += 1;
                (r.age < 5).then_some(r)
            }),
            _ => None,
        };
    }

    fn animation_phase(&self, windup: u16) -> f32 {
        let t = f32::from(self.phase);
        let base = f32::from(windup);
        match self.pose {
            Pose::Idle => f32::from(self.phase % 46) / 46.,
            Pose::Walk => f32::from(self.phase % 15) / 15.,
            Pose::Arrive => t / f32::from(ARRIVE),
            Pose::Die => t / f32::from(RETIRE),
            Pose::Hit => t / 6.,
            Pose::Attack if t <= base => t / base * 0.54,
            Pose::Attack => 0.54 + (t - base) / 6. * 0.46,
        }
    }

    fn sample(&self, windup: u16) -> Figure {
        let phase = self.animation_phase(windup);
        let show = match self.pose {
            Pose::Arrive => phase,
            Pose::Die => 1. - phase,
            _ => 1.,
        };
        Figure {
            at: self.at,
            yaw: self.facing,
            travel: P(self.at.0 - self.previous.0, self.at.1 - self.previous.1),
            gait: self.gait,
            turn: self.turn,
            bank: self.bank,
            target: self.target,
            aim: self.aim,
            pose: self.pose,
            phase,
            metres: self.metres,
            show,
            health: self.hp,
            trophies: self.trophies,
            passenger: self.passenger,
            release: self.release.filter(|r| r.age > 0),
        }
    }
}
