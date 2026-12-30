//! Example summon profiles in world metres and simulation ticks. Each bearer may override the full profile.
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, PartialEq, Eq, Debug, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    Bastion,
    Hunt,
    Kitsune,
    Coil,
    Cavalry,
    Howdah,
    Swift,
    Sovereign,
    Beacon,
    Ark,
}

#[derive(Clone, Copy, PartialEq, Debug, Serialize, Deserialize)]
pub struct Profile {
    pub count: u8,
    pub duration: u16,
    pub health_percent: u16,
    pub attack_percent: u16,
    pub speed: f32,
    pub range: f32,
    pub sense: f32,
    pub windup: u16,
    pub recovery: u16,
}

impl Profile {
    pub(super) fn validate(self) -> Result<(), &'static str> {
        if !(1..=8).contains(&self.count) || !(12..=36000).contains(&self.duration) {
            return Err("Expected one to eight members and 12 to 36000 active ticks");
        }
        if self.health_percent == 0
            || self.attack_percent == 0
            || !(1..=36000).contains(&self.windup)
            || !(1..=36000).contains(&self.recovery)
        {
            return Err("A summon needs positive inherited stats, windup and recovery");
        }
        if !(0.1..=48.).contains(&self.speed)
            || !(0.1..=64.).contains(&self.range)
            || !(self.range..=128.).contains(&self.sense)
        {
            return Err("Invalid movement, reach or acquisition radius");
        }
        Ok(())
    }
}

impl Kind {
    pub const ALL: [Kind; 10] = [
        Self::Bastion,
        Self::Hunt,
        Self::Kitsune,
        Self::Coil,
        Self::Cavalry,
        Self::Howdah,
        Self::Swift,
        Self::Sovereign,
        Self::Beacon,
        Self::Ark,
    ];

    pub fn profile(self) -> Profile {
        // count, hp %, power %, speed, reach, sensing distance, anticipation, recovery
        let (count, health_percent, attack_percent, speed, range, sense, windup, recovery) = match self {
            Self::Bastion => (1, 145, 88, 6.3, 2.02, 10., 10, 24),
            Self::Hunt => (2, 47, 61, 9.6, 1.51, 12., 4, 14),
            Self::Kitsune => (1, 63, 74, 6.4, 5.8, 12., 8, 19),
            Self::Coil => (1, 107, 82, 4.6, 1.32, 9., 13, 23),
            Self::Cavalry => (3, 61, 56, 8.8, 2.86, 12., 6, 21),
            Self::Howdah => (1, 158, 109, 3.1, 9., 15., 15, 9),
            Self::Swift => (3, 29, 100, 13., 1.27, 13., 2, 7),
            Self::Sovereign => (1, 141, 126, 3.81, 4.18, 10., 16, 22),
            Self::Beacon => (1, 48, 68, 7.7, 2.31, 14., 8, 19),
            Self::Ark => (1, 137, 75, 8.2, 2.44, 17., 9, 26),
        };
        Profile { count, duration: 360, health_percent, attack_percent, speed, range, sense, windup, recovery }
    }
}
