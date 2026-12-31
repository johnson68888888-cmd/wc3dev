//! The defense scenario names its seats and objectives. A controller can operate any roster.
use super::*;
use serde::{Deserialize, Serialize};
pub const COMMANDERS: usize = 8;
pub const CAPACITY: usize = COMMANDERS + 3;
#[derive(Clone, Copy, Default, PartialEq, Eq, PartialOrd, Ord, Debug, Serialize, Deserialize, Hash)]
pub struct SeatId(pub u8);
impl SeatId {
    #[inline]
    pub fn index(self) -> usize {
        self.0 as usize
    }
    #[inline]
    pub fn bit(self) -> u16 {
        1u16.checked_shl(self.0.into()).unwrap_or(0)
    }
    #[inline]
    pub fn in_set(self, mask: u16) -> bool {
        self.bit() & mask != 0
    }
}
#[derive(Clone, Copy, Deserialize, Serialize, Debug, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum Controller {
    Human,
    Ai,
    Director,
    Guard,
}
#[derive(Clone, Copy, Deserialize, Serialize, Debug, PartialEq, Eq)]
pub enum Race {
    #[serde(rename = "core:city")]
    City,
    #[serde(rename = "core:undead")]
    Undead,
    #[serde(rename = "core:wild")]
    Wild,
}
#[derive(Clone, Copy, Default, Debug, PartialEq, Eq, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Resources {
    pub gold: i32,
    pub wood: i32,
}
#[derive(Clone, Deserialize, Serialize, Debug, PartialEq)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Slot {
    pub id: SeatId,
    pub controller: Controller,
    pub race: Race,
    pub team: u8,
    #[serde(serialize_with = "crate::digest::visual")]
    pub color: [u8; 3],
    pub ai_level: u8,
    pub spawn: P,
    pub base: bool,
    pub subsidy: Resources,
    pub free_waves: bool,
}
#[derive(Clone, Copy, Default, Deserialize, Serialize, Debug, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum Victory {
    #[default]
    SurviveWaves,
    LastTeam,
}
#[derive(Clone, Copy, Debug, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum Stance {
    Allied,
    Hostile,
    Neutral,
}
#[derive(Clone, Copy, Debug, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Treaty {
    pub a: u8,
    pub b: u8,
    pub stance: Stance,
    pub share_sight: bool,
}
#[derive(Clone, Default, Debug, Deserialize, Serialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Mode {
    pub key: String,
    pub seats: Vec<Slot>,
    pub victory: Victory,
    #[serde(serialize_with = "super::columns::sources")]
    pub waves: Vec<Source>,
    pub guards: Option<SeatId>,
    pub treaties: Vec<Treaty>,
}
impl Mode {
    pub fn validate(&mut self) -> Result<(), &'static str> {
        self.seats.sort_by_key(|s| s.id);
        let n = self.seats.len();
        if !(1..=CAPACITY).contains(&n)
            || self.seats.iter().filter(|s| s.base).count() > COMMANDERS
            || !self.seats.iter().any(|s| s.base)
        {
            return Err("参战席位应为一至八个");
        }
        if self.waves.len() > 2
            || self.guards.is_some_and(|id| id.index() >= n)
            || self.waves.iter().enumerate().any(|(i, w)| {
                w.seat.index() >= n
                    || Some(w.seat) == self.guards
                    || !w.approach.valid()
                    || self.waves[..i].iter().any(|u| u.seat == w.seat)
            })
            || (self.victory == Victory::SurviveWaves && self.waves.is_empty())
        {
            return Err("波次或守卫席位无效");
        }
        for (i, s) in self.seats.iter().enumerate() {
            if i != s.id.index()
                || !s.spawn.inside()
                || !(1..=5).contains(&s.ai_level)
                || !(0..=100000).contains(&s.subsidy.gold)
                || !(0..=100000).contains(&s.subsidy.wood)
            {
                return Err("席位编号、出生点、补贴或难度无效");
            }
            if !s.base && !self.waves.iter().any(|w| w.seat == s.id) && Some(s.id) != self.guards {
                return Err("附加席位须指定为波次或野外来源");
            }
            if s.base && self.seats[..i].iter().any(|p| p.base && s.spawn.dist2(p.spawn) < 36.) {
                return Err("指挥中心出生点重叠");
            }
        }
        let mut pairs = std::collections::BTreeSet::new();
        for t in &self.treaties {
            if t.a == t.b
                || !pairs.insert((t.a.min(t.b), t.a.max(t.b)))
                || ![t.a, t.b].iter().all(|team| self.seats.iter().any(|s| s.team == *team))
                || (t.share_sight && t.stance != Stance::Allied)
            {
                return Err("队伍关系无效或重复");
            }
        }
        Ok(())
    }
    pub fn viewer(&self) -> SeatId {
        self.seats
            .iter()
            .find(|s| s.controller == Controller::Human)
            .or_else(|| self.seats.iter().find(|s| s.base))
            .expect("validated seats")
            .id
    }
    pub fn valid_id(&self, seat: SeatId) -> bool {
        seat.index() < self.seats.len()
    }
    pub fn slot(&self, seat: SeatId) -> &Slot {
        &self.seats[seat.index()]
    }
    fn relation(&self, a: u8, b: u8) -> (Stance, bool) {
        if a == b {
            return (Stance::Allied, true);
        }
        self.treaties
            .iter()
            .find(|t| (t.a == a && t.b == b) || (t.a == b && t.b == a))
            .map_or((Stance::Hostile, false), |t| (t.stance, t.share_sight))
    }
}
/// These bitsets are rebuilt on load, never edited separately from the team table.
#[derive(Clone, Copy, Default)]
pub struct Teams {
    pub bases: u16,
    pub guided: u16,
    pub ai: u16,
    allies: [u16; CAPACITY],
    enemies: [u16; CAPACITY],
    vision: [u16; CAPACITY],
}
impl Teams {
    pub fn new(mode: &Mode) -> Self {
        let mut t = Self::default();
        for a in &mode.seats {
            let i = a.id.index();
            if a.base {
                t.bases |= a.id.bit()
            }
            if a.controller == Controller::Ai {
                t.ai |= a.id.bit()
            }
            if matches!(a.controller, Controller::Human | Controller::Ai) {
                t.guided |= a.id.bit()
            }
            for b in &mode.seats {
                let (stance, vision) = mode.relation(a.team, b.team);
                if vision {
                    t.vision[i] |= b.id.bit()
                }
                match stance {
                    Stance::Allied => t.allies[i] |= b.id.bit(),
                    Stance::Hostile => t.enemies[i] |= b.id.bit(),
                    Stance::Neutral => {}
                }
            }
        }
        t
    }
    #[inline]
    pub fn hostile(&self, a: SeatId, b: SeatId) -> bool {
        b.in_set(self.foes(a))
    }
    #[inline]
    pub fn foes(&self, a: SeatId) -> u16 {
        self.enemies[a.index()]
    }
    #[inline]
    pub fn friendly(&self, a: SeatId, b: SeatId) -> bool {
        b.in_set(self.allies[a.index()])
    }
    /// Whether the gates of `owner` open for `seat`: for all but his foes. The wild dead go with the last wave of the
    /// horde and so through its camp.
    #[inline]
    pub fn admits(&self, owner: SeatId, seat: SeatId) -> bool {
        !self.hostile(seat, owner)
    }
    /// Every seat that shares its sight with `a`.
    #[inline]
    pub fn sharers(&self, a: SeatId) -> u16 {
        self.vision[a.index()]
    }
    #[inline]
    pub fn shares_sight(&self, a: SeatId, b: SeatId) -> bool {
        b.in_set(self.vision[a.index()])
    }
    #[inline]
    pub fn guided(&self, id: SeatId) -> bool {
        id.in_set(self.guided)
    }
}
pub fn members(mask: u16) -> impl Iterator<Item = SeatId> {
    let mut mask = mask;
    std::iter::from_fn(move || {
        if mask == 0 {
            return None;
        }
        let id = SeatId(mask.trailing_zeros() as u8);
        mask &= mask - 1;
        Some(id)
    })
}
