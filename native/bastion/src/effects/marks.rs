//! The client alone maps combat facts to art, clip names and residual lifetimes.
use super::*;
use crate::events::Cast;
impl Act {
    fn key(self) -> &'static str {
        match self {
            Self::Hero(key) => crate::kinds::fixed::SPELLS.split_whitespace().nth(key).expect("validated spell"),
            Self::Focus(_) => "focus",
            Self::LordStrike(_) => "lordStrike",
            Self::Awakening(k) => ["", "ironFront", "bloodFront", "snowFront"][k],
            Self::Wild { aspect, slot, .. } => {
                crate::wild::KEYS[usize::from(aspect == crate::wild::Aspect::Stag)][slot]
            }
            Self::Acid => "acid",
            Self::Treasure => "treasure",
            Self::SiteBolt => "siteBolt",
            Self::Rockfall => "rockfall",
            Self::Sentry => "sentry",
            Self::Taken => "taken",
            Self::Overrun => "overrun",
            Self::Passage => "passage",
            Self::Drink => "drink",
            Self::Haste => "haste",
            Self::Recall => "recall",
            Self::ForgeHit => "forgeHit",
            Self::Chain => "chain",
            Self::Mirror => "mirror",
            Self::Cleave => "cleave",
            Self::Level => "level",
            Self::Vow(_) => "vow",
            Self::Rise => "rise",
            Self::Meteor => "meteor",
            Self::Pierce => "pierce",
            Self::PierceBoom => "pierceBoom",
            Self::Echo => "echo",
            Self::StormEnd => "stormEnd",
            Self::Thorns => "thorns",
            Self::Slash => "slash",
            Self::Fault => "fault",
            Self::Rime => "rime",
            Self::FrostTip => "frostTip",
            Self::WindNova => "windNova",
            Self::Burst => "burst",
            Self::Dismiss => "dismiss",
            Self::Summon => "summon",
            Self::GhoulBurst => "ghoulBurst",
            Self::Soul => "soul",
            Self::Breath => "breath",
            Self::BladeWave => "bladeWave",
            Self::Frostmourne => "frostmourne",
            Self::Claw => "claw",
            Self::Promotion => "promotion",
        }
    }
}
#[derive(Serialize, Clone, Copy)]
pub(crate) struct Mark {
    pub id: u64,
    pub key: &'static str,
    pub p: P,
    pub q: P,
    pub radius: f32,
    pub start: u32,
    pub life: u32,
    #[serde(skip)]
    pub seat: SeatId,
    #[serde(skip)]
    pub skill: Act,
}
impl Mark {
    pub fn new(id: u64, start: u32, c: Cast) -> Self {
        let radius = match c.skill {
            Act::Focus(n) | Act::LordStrike(n) => n as f32,
            _ => c.radius,
        };
        Self { id, key: c.skill.key(), p: c.p, q: c.q, radius, start, life: c.life, seat: c.seat, skill: c.skill }
    }
    fn tail(&self) -> u32 {
        match self.key {
            "frostnova" => ticks(2.75),
            "raiseghoul" => ticks(1.4),
            "flare" | "meteor" | "stomp" | "frostwyrm" | "breath" | "dawn" | "echo" | "stormEnd" => ticks(1.85),
            "ghoulBurst" | "summon" | "pierce" | "pierceBoom" | "dash" | "thorns" | "burst" => ticks(1.2),
            "slash" | "windNova" | "bladestorm" | "cleave" | "bladeWave" | "mirror" | "windwalk" | "frostTip"
            | "claw" => ticks(0.65),
            _ => 0,
        }
    }
    pub fn active(&self, step: u32) -> bool {
        step < self.start + self.life + self.tail()
    }
}

#[derive(Serialize)]
pub(super) struct Voice {
    pub id: u64,
    pub key: std::borrow::Cow<'static, str>,
    pub p: P,
    pub radius: f32,
}
impl From<&Mark> for Voice {
    fn from(m: &Mark) -> Self {
        let p = match m.skill {
            Act::Focus(_) | Act::Hero(_) | Act::Awakening(_) | Act::Pierce => m.p,
            _ => m.q,
        };
        Self { id: m.id, key: m.key.into(), p, radius: m.radius }
    }
}
