//! Projectiles are distinct from their source actor. Variant tags never double as troop types.
use super::{Building, UnitKind};
use serde::{Deserialize, Serialize};
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "snake_case")]
pub enum Projectile {
    Unit(UnitKind),
    #[default]
    Bolt,
    Flame,
    Mortar,
    Snipe,
    Acid,
    Arrow,
    Frost,
    DeepFrost,
    Incendiary,
    Tower,
    /// From a gun of the horde camp. What it does besides its damage is in the row of the gun.
    Camp(Building),
}
impl Projectile {
    pub fn for_skill(actor: UnitKind, skill: Skill) -> Self {
        match skill {
            Skill::Arrow => Self::Bolt,
            Skill::Fire => Self::Flame,
            Skill::Snipe => Self::Snipe,
            Skill::Shell => Self::Mortar,
            Skill::Acid => Self::Acid,
            Skill::None | Skill::Heal => Self::Unit(actor),
        }
    }
    pub fn hero(self) -> bool {
        matches!(self,Self::Unit(k) if UnitKind::HEROES.contains(&k))
    }
    /// Flies too fast to be seen: its ray is drawn instead.
    pub fn bullet(self) -> bool {
        self == Self::Snipe || matches!(self,Self::Unit(k) if k.shoots_bullets())
    }
    pub fn visual(self) -> usize {
        match self {
            Self::Unit(k) => k.index(),
            Self::Bolt => UnitKind::RANGER.index(),
            Self::Flame => UnitKind::FIREBEARER.index(),
            Self::Mortar => UnitKind::MORTAR.index(),
            Self::Snipe => UnitKind::SNIPER.index(),
            Self::Acid => UnitKind::SPITTER.index(),
            Self::Arrow => 16,
            Self::Frost => 17,
            Self::DeepFrost => 18,
            Self::Incendiary => 19,
            Self::Tower | Self::Camp(_) => 20,
        }
    }
}
#[derive(Deserialize, Default, Debug, PartialEq, Clone, Copy)]
pub enum Skill {
    #[serde(rename = "core:none")]
    #[default]
    None,
    #[serde(rename = "core:heal")]
    Heal,
    #[serde(rename = "core:arrow")]
    Arrow,
    #[serde(rename = "core:fire")]
    Fire,
    #[serde(rename = "core:snipe")]
    Snipe,
    #[serde(rename = "core:shell")]
    Shell,
    #[serde(rename = "core:acid")]
    Acid,
}
