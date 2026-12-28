//! A battle receives a single immutable selection. It never reads the local profile or writes rewards.
mod archive;
mod defs;
mod ledger;
use crate::{game::Sim, gear::Gear, model::*};
pub use archive::Archive;
pub use defs::Ruleset;
pub(crate) use ledger::Ledger;
use serde::{Deserialize, Serialize};

type Tree = [u8; 5];
#[derive(Clone, Default, Serialize, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub(crate) struct Start {
    pub gear: Option<Gear>,
    pub tree: Tree,
    pub trial: u8,
}
impl Start {
    pub fn empty(&self) -> bool {
        self.gear.is_none() && self.trial == 0 && self.tree == [0; 5]
    }
    fn check(&self, r: &Rules) -> Result<(), &'static str> {
        if self.trial > r.legacy.trials.max {
            return Err("试炼等级无效");
        }
        if !r.legacy.valid_levels(&self.tree) {
            return Err("传承天赋等级无效");
        }
        if self.gear.as_ref().is_some_and(|g| !g.valid_heir(r)) {
            return Err("传家宝无效");
        }
        Ok(())
    }
}

#[derive(Default, Clone, Serialize, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub struct Journey {
    active: bool,
    pub tree: Tree,
    pub tier: u8,
    pub king: bool,
    pub rewound: u32,
    night: bool,
}
impl Journey {
    pub fn empty(&self) -> bool {
        !self.active && !self.king && self.rewound == 0
    }
    pub fn valid(&self, r: &Rules) -> bool {
        if self.rewound != 0 {
            return false;
        }
        if !self.active {
            return self.tree == [0; 5] && self.tier == 0 && !self.night;
        }
        self.tier <= r.legacy.trials.max && r.legacy.valid_levels(&self.tree) && r.preset.day_cycle.is_none()
    }
    fn bonus(&self, r: &Rules, i: usize) -> f32 {
        self.tree[i] as f32 * r.legacy.tree[i].per
    }
    pub fn enemy_hp(&self, r: &Rules, k: UnitKind) -> f32 {
        let t = &r.legacy.trials;
        (1. + self.tier as f32 * t.hp) * if k == KING { t.king.at(self.tier) } else { 1. }
    }
    pub fn runner_share(&self, r: &Rules, n: u32) -> f32 {
        let d = &r.wave.runners;
        let e = &r.legacy.trials.runners;
        if self.tier >= e.at { d.base + d.per_wave * n.min(r.waves) as f32 + e.add } else { crate::waves::mix(d, n) }
    }
}
impl State {
    pub(crate) fn veteran(&self, r: &Rules) -> (f32, f32) {
        if !self.journey.active || self.acting != self.mode.viewer() {
            return (0., 0.);
        }
        (self.journey.bonus(r, 2), self.journey.bonus(r, 3))
    }
    pub(crate) fn earns(&self, r: &Rules) -> bool {
        !self.trial && !self.heavy && self.war.mode == 0 && r.preset.day_cycle.is_none()
    }
}
impl Sim {
    pub(crate) fn inherit(&mut self, r: &Rules, selection: Start) -> Result<(), &'static str> {
        let id = self.s.acting;
        if self.s.step != 0
            || self.s.journey.active
            || !self.s.earns(r)
            || self.lab.is_some()
            || id != self.s.mode.viewer()
        {
            return Err("传承只能在开局时选择一次");
        }
        selection.check(r)?;
        let start = self.s.base(id).ok_or("没有主城")?.p;
        let journey = Journey { active: true, tree: selection.tree, tier: selection.trial, ..Default::default() };
        let d = &r.legacy;
        let count = journey.bonus(r, 4) as usize;
        if self.s.units.len() + count > MAX_BODIES {
            return Err("兵力已满");
        }
        let owner = &mut self.s.seats[id];
        if let Some(g) = selection.gear {
            let slot = g.slot(&r.stores);
            if owner.kit.slots[slot].is_some() {
                return Err("传家宝栏位已占用");
            }
            owner.kit.slots[slot] = Some(g);
            owner.kit.touch()
        }
        owner.gold += journey.bonus(r, 0) as i32;
        owner.wood += journey.bonus(r, 1) as i32;
        owner.kit.trial_level = journey.tier;
        self.s.journey = journey;
        for i in 0..count {
            let p = start.offset(i as f32 - (count - 1) as f32 * 0.5, r.distance - d.ranger_row);
            self.s.spawn(r, id, UnitKind::RANGER, self.field.opening(p).unwrap_or(p), false)
        }
        if count > 0 {
            self.near.rebuild(&self.s.units);
            self.vision(r)
        }
        self.reset_gear(r);
        Ok(())
    }
    pub(crate) fn night_heir(&mut self, r: &Rules) {
        if !self.s.journey.active {
            return;
        }
        let dark = self.s.night(r);
        let fall = dark && !self.s.journey.night;
        self.s.journey.night = dark;
        let id = self.s.mode.viewer();
        if fall && self.s.seats[id].kit.grow_heirs(r) {
            self.as_seat(id, |g| g.reset_gear(r))
        }
    }
}
