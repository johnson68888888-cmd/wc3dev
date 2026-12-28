//! 战力: the hero's power and what one piece of gear changes, with the web client's weights (data/power.ts).
use super::*;
use crate::hero::{Sheet, Stats};
const DPS: f32 = 8.;
const SPLASH_TARGETS: f32 = 1.5;
const RECOVERY_HITS: f32 = 12.;
const RANGE_AMP: f32 = 0.02;
const EHP: f32 = 0.5;
const SPEED: f32 = 20.;
const SKILL: f32 = 40.;
const LEGEND: f32 = 120.;
const SET: f32 = 60.;
fn body(r: &Rules, d: &Stats, splash: f32, recovery: f32) -> f32 {
    let armor = r.soft.at.min(d.armor) + (d.armor - r.soft.at).max(0.) * r.soft.rate;
    let dps = d.damage / d.rate * (1. + d.crit.min(1.) * (d.mul - 1.)) * (1. + d.range * RANGE_AMP);
    let hp = d.hp * (1. + armor * r.armor_k) / (1. - d.evade.min(0.9));
    DPS * (dps + splash * SPLASH_TARGETS / d.rate) + EHP * (hp + recovery * RECOVERY_HITS) + SPEED * d.speed
}
impl State {
    pub fn worth(&self, r: &Rules, sheet: &Sheet, m: &Modifiers, worn: &[Option<&Gear>]) -> f32 {
        let d = &sheet.stats;
        let mut sum = body(r, d, m.add[0], m.add[1]);
        if m.cleave && self.seats[self.acting].hero != Some(HERO) {
            sum += DPS * d.damage * r.stores.wave.splash * SPLASH_TARGETS / d.rate
        }
        for g in worn.iter().flatten() {
            sum += if g.leg.is_some() {
                LEGEND
            } else if g.set.is_some() {
                SET
            } else {
                0.
            }
        }
        sum + SKILL * self.seats[self.acting].leader.skills.iter().map(|n| *n as f32).sum::<f32>()
    }
    fn worth_wearing(&self, r: &Rules, slot: usize, g: Option<&Gear>) -> f32 {
        let seat = &self.seats[self.acting];
        let Some(k) = seat.hero else { return 0. };
        let mut worn = seat.kit.worn();
        worn[slot] = g;
        let m = seat.kit.total(r, k.hero_slot(), &worn);
        self.worth(r, &self.sheet_with(r, &m), &m, &worn)
    }
    /// What g adds in its own slot, and how power changes if it replaces what is worn there.
    pub(crate) fn appraise(&self, r: &Rules, g: &Gear, worn: bool) -> (i32, i32) {
        let slot = g.slot(&r.stores);
        let with = self.worth_wearing(r, slot, Some(g));
        let now = self.seats[self.acting].kit.slots[slot].as_ref();
        let gain = if worn { 0. } else { with - self.worth_wearing(r, slot, now) };
        (math::round(with - self.worth_wearing(r, slot, None)) as i32, math::round(gain) as i32)
    }
    pub(super) fn sort_by_gain(&mut self, r: &Rules) {
        let kit = &self.seats[self.acting].kit;
        let mut rows: Vec<_> =
            kit.slots[WORN..].iter().flatten().map(|g| (self.appraise(r, g, false).1, g.clone())).collect();
        rows.sort_by_key(|(gain, g)| std::cmp::Reverse((*gain, g.q, g.lv)));
        let kit = &mut self.seats[self.acting].kit;
        let mut rows = rows.into_iter();
        for s in &mut kit.slots[WORN..] {
            *s = rows.next().map(|x| x.1)
        }
        kit.touch()
    }
}
