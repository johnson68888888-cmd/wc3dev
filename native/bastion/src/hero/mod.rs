//! Saved hero progression, commands and effect clocks. Skill indices follow the shared SKILL_KEYS table.
use crate::math;
mod area;
mod awaken;
mod cast;
mod discharge;
mod relic;
mod vow;
use relic::*;
pub mod defs;
mod growth;
mod powers;
mod stats;
use area::Strike;
mod pulse;
mod summons;
mod swings;

use crate::{game::Sim, model::*};
use defs::*;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

pub(crate) fn ground_action(key: usize) -> Option<Act> {
    match key {
        relic::RIFT => Some(Act::Fault),
        relic::DRAKE => Some(Act::Rime),
        _ => None,
    }
}
pub const PIERCE: usize = 0;
pub const FLARE: usize = 1;
pub const AURA: usize = 2;
pub const INSTINCT: usize = 3;
pub const DAWN: usize = 4;
pub const STOMP: usize = 5;
pub const BULWARK: usize = 6;
pub const MEND: usize = 7;
pub const CLEAVE: usize = 8;
pub const UNBOWED: usize = 9;
pub const WINDWALK: usize = 10;
pub const DASH: usize = 11;
pub const CRITICAL: usize = 12;
pub const BLOOD: usize = 13;
pub const STORM: usize = 14;
pub const NOVA: usize = 15;
pub const RAISE: usize = 16;
pub const BLADE: usize = 17;
pub const DEATH: usize = 18;
pub const WYRM: usize = 19;
/// Seconds the body still turns after the blade storm.
const UNWIND: f32 = 0.3;

#[derive(Serialize, Deserialize, Clone, Copy, Default)]
pub struct Cast {
    #[serde(with = "crate::kinds::fixed::spells")]
    pub skill: usize,
    pub lv: usize,
    pub start: u32,
    pub release: u32,
    pub end: u32,
    pub target: P,
    pub fired: bool,
}

#[derive(Serialize, Deserialize, Clone, Copy)]
pub struct FieldSpell {
    #[serde(with = "crate::kinds::fixed::spells")]
    pub skill: usize,
    pub next: u32,
    pub end: u32,
    pub p: P,
    pub range: f32,
    pub power: f32,
    pub stun: f32,
    #[serde(default, skip_serializing_if = "crate::digest::nought")]
    pub burn: f32,
}

#[derive(Serialize, Deserialize, Clone, Copy, Default)]
pub struct Dragon {
    pub born: u32,
    pub until: u32,
    pub next: u32,
    pub shot: u32,
    pub pos: P,
    #[serde(serialize_with = "crate::digest::visual")]
    pub prev: P,
    pub yaw: f32,
    pub lv: usize,
}
#[derive(Serialize, Deserialize, Clone, Default)]
pub struct Champion {
    #[serde(default)]
    pub relics: relic::Relics,
    pub id: u32,
    pub p: P,
    pub xp: u32,
    pub level: u8,
    pub mana: f32,
    pub skills: [u8; 5],
    pub cooldown: [u32; 5],
    pub toggles: [bool; 5],
    pub picks: [Option<usize>; 4],
    pub cast: Option<Cast>,
    pub zones: Vec<FieldSpell>,
    pub dragon: Dragon,
    pub souls: u32,
    pub ward: u32,
    pub wall: u32,
    pub raised: u32,
    pub wind: u32,
    pub storm: u32,
    pub pulse: u32,
    pub thorns: u32,
    pub decay: u32,
    /// The step in which his weapon awoke. He raises it for as long as the rite lasts.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub vow: Option<u32>,
}
impl Champion {
    pub fn points(&self) -> u8 {
        self.level.saturating_sub(self.skills[..4].iter().sum::<u8>())
    }
    pub fn visible(&self, t: u32) -> bool {
        self.id != 0 && self.wind <= t
    }
    pub fn busy(&self) -> bool {
        self.cast.is_some_and(|c| !c.fired)
    }
    pub fn active(&self, t: u32) -> bool {
        self.wall > t || self.ward > t
    }
    pub fn valid(&self, r: &Rules, k: Option<UnitKind>, t: u32) -> bool {
        if !self.relics.valid(t)
            || self.picks.iter().flatten().any(|&v| v >= 2)
            || self.zones.len() > 64
            || self.mana < 0.
        {
            return false;
        }
        let Some(k) = k else {
            return self.id == 0
                && self.level == 0
                && self.cast.is_none()
                && self.zones.is_empty()
                && self.dragon.until == 0;
        };
        if !is_hero(k) || !(1..=10).contains(&self.level) || !self.p.inside() {
            return false;
        }
        let start = (k.hero_slot()) * 5;
        self.skills.iter().enumerate().all(|(i, &lv)| {
            lv == 0 || r.champion.spells[start + i].learn_at.get(lv as usize - 1).is_some_and(|&n| n <= self.level)
        }) && self.skills[..4].iter().map(|&v| v as u32).sum::<u32>() <= self.level as u32
            && self
                .picks
                .iter()
                .enumerate()
                .all(|(i, p)| p.is_none() || self.level >= r.champion.kinds[k.hero_slot()].talents[i].at)
            && self.cast.is_none_or(|c| {
                (start..start + 5).contains(&c.skill)
                    && c.start <= t
                    && c.release >= c.start
                    && c.end >= c.release
                    && c.lv < r.champion.spells[c.skill].ranks.len()
                    && c.target.inside()
            })
            && self
                .zones
                .iter()
                .all(|z| matches!(z.skill, FLARE | STOMP) && z.p.inside() && z.burn >= 0. && z.burn.is_finite())
            && self.dragon.lv < r.champion.spells[WYRM].ranks.len()
    }
}
impl State {
    pub fn champion_index(&self) -> Option<usize> {
        let id = self.seats[self.acting].leader.id;
        if id == 0 {
            return None;
        }
        self.units.iter().position(|u| u.id == id && u.alive())
    }
    pub fn skill(&self, r: &Rules, key: usize) -> Option<Rank> {
        self.ability(self.acting, r, key)
    }
    pub fn ability(&self, owner: SeatId, r: &Rules, key: usize) -> Option<Rank> {
        self.ability_with(owner, r, key, &self.seats[owner].kit.mods)
    }
    pub fn ability_with(&self, owner: SeatId, r: &Rules, key: usize, mods: &crate::gear::Modifiers) -> Option<Rank> {
        if self.seats[owner].hero != UnitKind::HEROES.get(key / 5).copied() {
            return None;
        }
        let n = self.seats[owner].leader.skills[key % 5] as usize;
        if n == 0 {
            return None;
        }
        Some(mods.rank(key, r.champion.spells[key].ranks[n - 1]))
    }
    /// Steps at which the blade storm was begun, breaks loose and ends. Presentation only.
    pub fn turning(&self, r: &Rules, owner: SeatId) -> Option<[u32; 3]> {
        let h = &self.seats[owner].leader;
        let windup = ticks(r.champion.spells[STORM].release).max(1);
        if let Some(c) = h.cast.filter(|c| c.skill == STORM && !c.fired) {
            return Some([c.start, c.release, c.release + ticks(self.ability(owner, r, STORM)?.dur)]);
        }
        if h.storm == 0 {
            return None;
        }
        let loose = h.storm.checked_sub(h.relics.storm + ticks(self.ability(owner, r, STORM)?.dur))?;
        Some([loose.saturating_sub(windup), loose, h.storm])
    }
    pub fn champion_info(&self, r: &Rules, sheet: &Sheet) -> Value {
        let Some(k) = self.seats[self.acting].hero else { return Value::Null };
        let h = &self.seats[self.acting].leader;
        let unit = self.champion_index().map(|i| self.units[i]);
        let left = h.cooldown.map(|t| t.saturating_sub(self.step));
        let share = self.cooldown_share(r);
        let total: [u32; 5] = std::array::from_fn(|j| {
            self.skill(r, (k.hero_slot()) * 5 + j).map_or(0, |v| {
                ticks(self.seats[self.acting].kit.mods.cooldown(r, (k.hero_slot()) * 5 + j, v.cd * sheet.cd) * share)
            })
        });
        let base = (k.hero_slot()) * 5;
        let radius: [f32; 5] = std::array::from_fn(|j| self.skill(r, base + j).map_or(0., |v| v.r));
        let key = h.cast.map(|c| c.skill);
        let point = h.cast.map(|c| c.target);
        json!({"k":k,"id":h.id,"level":h.level,"craft":self.craft_slot(r).err(),"xp":h.xp,"mp":h.mana,"hp":unit.map_or(0.,|u|u.hp),
   "x":h.p.0,"z":h.p.1,"prev":unit.map_or(h.p,|u|u.prev),"yaw":unit.map_or(0.,|u|u.yaw),"points":h.points(),"learned":h.skills,"cd":left,"auto":h.toggles,
   "radius":radius,"skill_bonus":&self.seats[self.acting].kit.mods.powers[base..base+5],"socket_bonus":&self.seats[self.acting].kit.mods.gems[base..base+5],
   "full":total,"gifts":h.picks,"stat":sheet.stats,"plain":self.plain_stats(r),"power":self.worth(r,sheet,&self.seats[self.acting].kit.mods,&self.seats[self.acting].kit.worn()),"attrs":sheet.attrs,"soul":h.souls,"cast":key,
   "target":point,"locked":h.busy(),"phase":[h.ward,h.wall,h.wind,h.storm],"turn":self.turning(r,self.acting),"amp":sheet.amp})
    }
}
impl Sim {
    pub fn hero_spawned(&mut self, r: &Rules, k: UnitKind) {
        if self.s.seats[self.s.acting].hero.is_none() {
            self.s.seats[self.s.acting].kit.fit(r, k.hero_slot());
        }
        self.s.seats[self.s.acting].hero = Some(k);
        self.s.refresh_gear(r);
        let h = &mut self.s.seats[self.s.acting].leader;
        let b = self.s.units.last().unwrap();
        h.id = b.id;
        h.p = b.pos;
        h.level = h.level.max(1);
        self.resolve_levels(r, self.s.units.len() - 1);
        self.recalculate(r, true);
        self.s.seats[self.s.acting].leader.mana = self.s.seats[self.s.acting].sheet.stats.mana;
        self.s.action(Act::Rise, self.s.seats[self.s.acting].leader.p, self.s.seats[self.s.acting].leader.p, 1.8, 1.15);
    }
    pub fn training_cost(&self, r: &Rules, k: UnitKind) -> (i32, i32) {
        if is_hero(k) && self.s.seats[self.s.acting].hero.is_some() {
            (r.champion.revive.gold, r.champion.revive.wood)
        } else {
            (r.units[k].gold, r.units[k].wood)
        }
    }
    /// The frame of a cast and how many frames it moves in a step.
    pub fn hero_pose(&self, r: &Rules, owner: SeatId) -> Option<(f32, f32)> {
        if self.s.seats[owner].leader.cast.is_none()
            && let Some(pose) = self.vow_pose(r, owner)
        {
            return Some(pose);
        }
        // The turning blade outlasts its cast when kills prolong the storm, and runs out a moment after it.
        let (skill, start) = match self.s.seats[owner].leader.cast {
            Some(c) => (c.skill, c.start),
            None => (STORM, self.s.turning(r, owner).filter(|t| self.s.step < t[2] + ticks(UNWIND))?[0]),
        };
        let a = r.champion.spells[skill].animation.as_ref()?;
        let age = self.s.step.saturating_sub(start) as f32 * DT;
        let mut t = (a.start + age * a.speed) / a.length.max(DT);
        if a.repeat {
            t = math::fract(t)
        }
        let pace = if t < 1. { 19. * DT * a.speed / a.length.max(DT) } else { 0. };
        Some((a.base as f32 + t.clamp(0., 1.) * 19., pace))
    }
}
pub use stats::{Sheet, Stats};
