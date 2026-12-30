//! Optional, deterministic summons. The owner supplies a local query and applies the resulting impacts once per step.
//! No Godot state, global scans, implicit hero assignment or changes to the existing campaign roster.
mod advance;
pub mod exercise;
mod figure;
mod orders;
mod snapshot;
mod stats;
#[cfg(test)]
mod tests;

pub use crate::model::P;
pub use figure::{Figure, Release};
use serde::{Deserialize, Serialize};
pub use stats::{Kind, Profile};

pub const HZ: u16 = 20;
pub const RETIRE: u16 = 16;
pub const ARRIVE: u16 = 11;

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Owner {
    pub id: u32,
    pub at: P,
    pub yaw: f32,
    pub max_hp: u32,
    pub power: u32,
    pub alive: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Role {
    Enemy,
    Friend,
    Missile,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Contact {
    pub id: u32,
    pub at: P,
    pub role: Role,
    pub hp: u32,
    pub max_hp: u32,
}

#[derive(Clone, Copy, Default, Debug, PartialEq, Serialize, Deserialize)]
pub enum Order {
    Follow,
    Guard(P),
    Mark(u32),
    #[default]
    Auto,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Pose {
    Arrive,
    Idle,
    Walk,
    Attack,
    Hit,
    Die,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Member {
    pub at: P,
    pub yaw: f32,
    pub hp: u32,
    pub max_hp: u32,
    pub power: u32,
    pub pose: Pose,
    pub target: Option<u32>,
    pub trophies: u8,
    /// While returning, present this ally on the carrier. A command or death releases it at the last position.
    pub passenger: Option<u32>,
    rescued: u16,
    pub phase: u16,
    pub aim: P,
    metres: f32,
    facing: f32,
    previous: P,
    gait: f32,
    turn: f32,
    bank: f32,
    #[serde(default)]
    release: Option<Release>,
    cooldown: u16,
    hurt: u16,
    strike: u16,
    down: Option<u16>,
}

/// The consumer controls terrain, armour, resistance, actual health, kills and displacement. Coordinates are metres.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Impact {
    pub kind: Kind,
    pub owner: u32,
    pub slot: u8,
    pub victim: u32,
    pub power: u32,
    pub origin: P,
    pub contact: P,
    pub destination: P,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(try_from = "snapshot::Saved")]
pub struct Group {
    kind: Kind,
    tuning: Profile,
    owner: u32,
    tick: u16,
    order: Order,
    members: Vec<Member>,
}

/// Products may temporarily exceed the owner's width even though the derived stat fits.
fn inherit(base: u32, percent: u16) -> u32 {
    (u64::from(base) * u64::from(percent) / 100).clamp(1, u64::from(u32::MAX)) as u32
}

impl Group {
    pub fn summon(kind: Kind, owner: Owner, tuning: Profile) -> Result<Self, &'static str> {
        tuning.validate()?;
        if !owner.alive || !owner.at.inside() || !owner.yaw.is_finite() || owner.max_hp == 0 || owner.power == 0 {
            return Err("Summons need a living owner with a finite position and positive stats");
        }
        let hp = inherit(owner.max_hp, tuning.health_percent);
        let power = inherit(owner.power, tuning.attack_percent);
        let members = (0..tuning.count)
            .map(|i| {
                let at = orders::post(kind, owner.at, owner.yaw, i, tuning.count);
                Member {
                    at,
                    yaw: owner.yaw,
                    hp,
                    max_hp: hp,
                    power,
                    pose: Pose::Arrive,
                    target: None,
                    trophies: 0,
                    passenger: None,
                    rescued: 0,
                    phase: 0,
                    aim: at,
                    metres: 0.,
                    facing: owner.yaw,
                    previous: at,
                    gait: 0.,
                    turn: 0.,
                    bank: 0.,
                    release: None,
                    cooldown: 2 * u16::from(i),
                    hurt: 0,
                    strike: 0,
                    down: None,
                }
            })
            .collect();
        Ok(Self { kind, tuning, owner: owner.id, tick: 0, order: Order::Auto, members })
    }

    pub fn members(&self) -> &[Member] {
        &self.members
    }
    pub fn kind(&self) -> Kind {
        self.kind
    }
    pub fn profile(&self) -> Profile {
        self.tuning
    }
    pub fn order(&self) -> Order {
        self.order
    }
    pub fn ticks(&self) -> u16 {
        self.tick
    }
    pub fn finished(&self) -> bool {
        self.members.iter().all(|m| m.down == Some(RETIRE))
    }

    pub fn command(&mut self, order: Order) -> bool {
        if self.members.iter().all(|m| m.hp == 0) || matches!(order,Order::Guard(p) if !p.inside()) {
            return false;
        }
        if self.order != order {
            for m in &mut self.members {
                m.release_target();
            }
            self.order = order;
        }
        true
    }

    pub fn damage(&mut self, slot: usize, amount: u32) -> bool {
        let Some(m) = self.members.get_mut(slot) else {
            return false;
        };
        if m.hp == 0 || amount == 0 {
            return false;
        }
        m.hp = m.hp.saturating_sub(amount);
        m.release_target();
        if m.hp == 0 {
            m.retire();
        } else {
            m.hurt = 6;
        }
        true
    }

    /// Call once per confirmed fatal cleave, after damage and armour in the owning game.
    pub fn claim(&mut self, slot: usize) -> bool {
        let Some(m) = self.members.get_mut(slot) else {
            return false;
        };
        if self.kind != Kind::Sovereign || m.hp == 0 || m.trophies >= 3 {
            return false;
        }
        m.trophies += 1;
        m.power = m.power.saturating_add((m.power / 8).max(1));
        m.hp = m.hp.saturating_add(m.max_hp / 10).min(m.max_hp);
        true
    }
}

impl Member {
    fn release_target(&mut self) {
        self.target = None;
        self.passenger = None;
        self.strike = 0;
        self.aim = self.at;
    }

    fn retire(&mut self) {
        self.hp = 0;
        self.release_target();
        self.pose = Pose::Die;
        self.phase = 0;
        self.down = Some(0);
    }

    pub fn visible(&self) -> bool {
        self.down != Some(RETIRE)
    }
}
