//! The same checks drive the altar, the bag and the recorded order. A failed order consumes no loot rolls.
use super::*;

impl Kit {
    fn art_slot(&self, d: &Stores, base: usize) -> Option<usize> {
        let worn = d.bases[base].slot;
        if self.slots[worn].is_none() { Some(worn) } else { self.spare() }
    }
    fn artifacts(&self) -> impl Iterator<Item = usize> + '_ {
        self.slots.iter().flatten().chain(self.drops.iter().map(|x| &x.gear)).filter_map(|g| g.art)
    }
    pub(crate) fn valid_artifacts(&self, hero: Option<UnitKind>) -> bool {
        let mut items = self.artifacts();
        items.next().is_none_or(|i| UnitKind::HEROES.get(i).copied() == hero && items.next().is_none())
    }
    pub(super) fn item_level(&self, r: &Rules, source: usize, wave: u32) -> u8 {
        let d = &r.stores;
        let cap = if self.trial_level > 0 { r.legacy.trials.lv_cap } else { d.loot.lv_max };
        (wave.max(1) + u32::from(d.source[source].bonus) + u32::from(self.trial_level))
            .clamp(d.loot.lv_min as u32, cap as u32) as u8
    }
}

impl State {
    pub(crate) fn craft_slot(&self, r: &Rules) -> Result<(usize, usize), &'static str> {
        let owner = &self.seats[self.acting];
        let kind = owner.hero.ok_or("请先召唤英雄")?.hero_slot();
        let h = &owner.leader;
        let d = &r.stores;
        let a = &d.artifacts[kind];
        if h.id == 0 || self.champion_index().is_none_or(|i| !self.units[i].alive()) {
            return Err("英雄尚未复活");
        }
        if h.level < a.hero_lv {
            return Err("英雄等级不足");
        }
        if !self.at_counter(r, Building::HERO_ALTAR, d.altar_reach) {
            return Err("请让英雄靠近已建成的英雄祭坛");
        }
        let kit = &owner.kit;
        if kit.artifacts().next().is_some() {
            return Err("已拥有神器，遗落在地上也算");
        }
        let slot = kit.art_slot(d, a.base).ok_or("背包已满")?;
        if kit.mats[2] < a.essence {
            return Err("升品石不足");
        }
        if owner.gold < a.gold {
            return Err("金币不足");
        }
        Ok((kind, slot))
    }
}
impl Sim {
    pub(super) fn craft_artifact(&mut self, r: &Rules) -> ResultText {
        let (kind, slot) = self.s.craft_slot(r)?;
        let wave = self.s.phase().number;
        let owner = &mut self.s.seats[self.s.acting];
        let kit = &mut owner.kit;
        let a = &r.stores.artifacts[kind];
        let lv = kit.item_level(r, r.stores.artifact_source, wave);
        let mut g = kit.loot.roll_item(r, kind, a.base, a.q, lv);
        g.art = Some(kind);
        owner.gold -= a.gold;
        kit.mats[2] -= a.essence;
        kit.slots[slot] = Some(g);
        kit.touch();
        self.reset_gear(r);
        self.s.emit(Event::Commerce);
        self.s.emit(Event::Dispatch(crate::dispatch::Notice::Artifact { seat: self.s.acting, hero: kind, slot }));
        Ok(())
    }
}

#[cfg(test)]
mod tests;
