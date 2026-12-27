//! Projectiles are distinct from their source actor. Variant tags never double as troop types.
use super::UnitKind;
use serde::{Deserialize, Serialize};
#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize, Default)]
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
            Self::Tower => 20,
        }
    }
}
impl Serialize for Projectile {
    fn serialize<S: serde::Serializer>(&self, out: S) -> Result<S::Ok, S::Error> {
        if !out.is_human_readable() {
            return match u8::try_from(self.visual()) {
                Ok(v) => out.serialize_u8(v),
                Err(_) => out.serialize_u64(self.visual() as u64),
            };
        }
        match self {
            Self::Unit(v) => out.serialize_newtype_variant("Projectile", 0, "unit", v),
            Self::Bolt => out.serialize_str("bolt"),
            Self::Flame => out.serialize_str("flame"),
            Self::Mortar => out.serialize_str("mortar"),
            Self::Snipe => out.serialize_str("snipe"),
            Self::Acid => out.serialize_str("acid"),
            Self::Arrow => out.serialize_str("arrow"),
            Self::Frost => out.serialize_str("frost"),
            Self::DeepFrost => out.serialize_str("deep_frost"),
            Self::Incendiary => out.serialize_str("incendiary"),
            Self::Tower => out.serialize_str("tower"),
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
