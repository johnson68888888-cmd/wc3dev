//! Ordinary hires depend on a live outpost. Defeating a world lord makes a permanent, unique pact.
use super::*;
use crate::research::Answer;
use serde_json::{Value, json};

pub const LODGE: usize = 17;
pub const ALTAR: usize = 18;
impl Spec {
    pub fn veteran(&self, k: usize) -> bool {
        k < HERO || self.contract && !self.unique && self.copy.is_none()
    }
    pub fn hand_to_hand(&self) -> bool {
        if self.contract { self.melee } else { self.range <= 3. }
    }
}
impl State {
    fn felled(&self, r: &Rules, req: &str) -> bool {
        let Some(t) = self.trip else { return false };
        r.maps[t.key]
            .layer
            .camps
            .iter()
            .zip(&self.frontier.garrisons)
            .any(|(d, c)| d.id.as_deref() == Some(req) && c.chief != 0 && c.left == 0)
    }
    fn held(&self, r: &Rules, req: &str) -> bool {
        let Some(t) = self.trip else { return false };
        r.maps[t.key].layer.sites.iter().zip(&self.frontier.claims).any(|(d, c)| d.skin == req && c.own)
    }
    fn pact_available(&self, r: &Rules) -> bool {
        self.trip.is_some() && r.buildings[ALTAR].train.iter().any(|&k| self.felled(r, &r.units[k].origin))
    }
    pub fn contract_building(&self, r: &Rules, k: usize) -> Answer {
        match k {
            LODGE if !self.frontier.lodge => Err("先占领一处可以招募佣兵的营地"),
            ALTAR if !self.pact_available(r) => Err("先击败一名世界首领"),
            ALTAR if self.sites.iter().any(|b| b.hp > 0. && b.k == ALTAR) => Err("只能建造一座首领祭坛"),
            _ => Ok(()),
        }
    }
    fn contract_open(&self, r: &Rules, d: &Spec) -> bool {
        if d.unique { self.felled(r, &d.origin) } else { self.held(r, &d.origin) }
    }
    fn full(&self, r: &Rules, k: usize) -> bool {
        let cap = r.units[k].cap;
        if cap == 0 {
            return false;
        }
        let queued: usize = self.sites.iter().map(|b| b.queue.iter().filter(|&&v| v == k).count()).sum();
        let deployed = self.units.iter().filter(|u| u.alive() && u.k == k).take(cap).count();
        queued + deployed >= cap
    }
    pub fn contract_order(&self, r: &Rules, k: usize) -> Answer {
        let d = &r.units[k];
        if !d.contract {
            return Ok(());
        }
        if !self.contract_open(r, d) {
            return Err(if d.unique { "尚未击败对应世界首领" } else { "对应的招募据点已失守" });
        }
        if self.full(r, k) {
            return Err("该兵种已达上限，包含训练队列");
        }
        Ok(())
    }
    pub fn recruitment(&self, r: &Rules) -> Value {
        let k = self.sites.iter().find(|b| b.id == self.selected).map_or(0, |b| b.k);
        let (mut active, mut capped) = (vec![], vec![]);
        if matches!(k, LODGE | ALTAR) {
            for &key in &r.buildings[k].train {
                if self.contract_open(r, &r.units[key]) {
                    active.push(key);
                    if self.full(r, key) {
                        capped.push(key)
                    }
                }
            }
        }
        json!({"camp":self.frontier.lodge,"altar":self.pact_available(r),"list":active,"capped":capped})
    }
}
