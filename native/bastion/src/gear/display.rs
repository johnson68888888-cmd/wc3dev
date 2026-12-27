//! Item details are fetched on a bag revision. Ground rows omit all rolls until the item is picked up.
use super::*;
use serde_json::{Value, json};
impl Gear {
    fn details(&self, r: &Rules, kit: &Kit, kind: usize) -> Value {
        let d = &r.stores;
        let slot = self.slot(d);
        let aff: Vec<_> = self.values(d, kit).collect();
        let promotion = if self.q == PURPLE && self.set.is_none() { self.candidates(d, kind) } else { vec![] };
        json!({"base":self.base,"slot":slot,"q":self.q,"lv":self.lv,"leg":self.leg,"set":self.set,"grow":self.grow,
      "level":self.effective(d,kit),"aff":aff,"skill":self.skill_bonus(d,kit),"keep":self.keep,"holes":self.holes,
      "ink":self.ink,"gems":self.gem_mul(d,kit),"price":self.value(d),"choices":promotion})
    }
}
impl State {
    pub fn cargo(&self, r: &Rules) -> String {
        let kit = &self.seats[self.acting].kit;
        let kind = self.seats[self.acting].hero.unwrap_or(HERO).hero_slot();
        let slots: Vec<_> = kit.slots.iter().map(|g| g.as_ref().map(|v| v.details(r, kit, kind))).collect();
        let ground: Vec<_> = kit
            .drops
            .iter()
            .filter(|x| self.shade(x.p) > 0)
            .map(|x| {
                let g = &x.gear;
                json!({"id":x.id,"p":x.p,"q":g.q,"lv":g.lv,"base":g.base,"leg":g.leg,"set":g.set,"grow":g.grow,
       "keep":g.spared(),"until":if x.lock{x.step+ticks(r.stores.loot.lock_t)}else{0}})
            })
            .collect();
        json!({"slots":slots,"ground":ground,"mats":kit.mats,"sets":kit.mods.sets,"levels":kit.level,
    "practice":kit.sample,"offers":kit.offers,"wish":kit.wish,"auto":kit.auto})
        .to_string()
    }
}
