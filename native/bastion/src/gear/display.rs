//! Item details are fetched on a bag revision. Ground rows carry the same details, so a plate can be compared before pickup.
use super::*;
use serde_json::{Value, json};
impl Gear {
    /// `worth` is the hero's power gained by this piece alone, `gain` the change against what is worn now.
    fn details(&self, r: &Rules, kit: &Kit, kind: usize, (worth, gain): (i32, i32)) -> Value {
        let d = &r.stores;
        let slot = self.slot(d);
        let aff: Vec<_> = self.values(d, kit).collect();
        let promotion = if self.q == PURPLE && self.set.is_none() { self.candidates(d, kind) } else { vec![] };
        json!({"base":self.base,"slot":slot,"q":self.q,"lv":self.lv,"leg":self.leg,"set":self.set,"grow":self.grow,
      "level":self.effective(d,kit),"aff":aff,"skill":self.skill_bonus(d,kit),"keep":self.keep,"holes":self.holes,
      "ink":self.ink,"gems":self.gem_mul(d,kit),"price":self.value(d),"choices":promotion,"worth":worth,"gain":gain})
    }
}
impl State {
    pub fn cargo(&self, r: &Rules) -> String {
        let kit = &self.seats[self.acting].kit;
        let kind = self.seats[self.acting].hero.unwrap_or(HERO).hero_slot();
        let slots: Vec<_> = kit
            .slots
            .iter()
            .enumerate()
            .map(|(i, g)| g.as_ref().map(|v| v.details(r, kit, kind, self.appraise(r, v, i < WORN))))
            .collect();
        let ground: Vec<_> = kit
            .drops
            .iter()
            .filter(|x| self.shade(x.p) > 0)
            .map(|x| {
                let g = &x.gear;
                let mut row = g.details(r, kit, kind, self.appraise(r, g, false));
                row["id"] = json!(x.id);
                row["p"] = json!(x.p);
                row["spared"] = json!(g.spared());
                row["until"] = json!(if x.lock { x.step + ticks(r.stores.loot.lock_t) } else { 0 });
                row
            })
            .collect();
        json!({"slots":slots,"ground":ground,"mats":kit.mats,"sets":kit.mods.sets,"levels":kit.level,
    "practice":kit.sample,"offers":kit.offers,"wish":kit.wish,"auto":kit.auto,"routine":kit.routine})
        .to_string()
    }
}
