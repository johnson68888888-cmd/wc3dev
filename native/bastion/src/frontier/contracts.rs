//! Ordinary hires depend on a live outpost. Defeating a world lord makes a permanent, unique pact.
use super::*;
use crate::research::Answer;
use serde_json::{Value, json};

pub const LODGE: Building = Building::LODGE;
pub const ALTAR: Building = Building::LORD_ALTAR;
impl Spec {
    pub fn veteran(&self, _k: UnitKind) -> bool {
        self.veteran
    }
    /// Heroes and whoever is recruited or hired, not the horde or the wild.
    pub fn enlisted(&self, k: UnitKind) -> bool {
        self.veteran || self.contract || is_hero(k)
    }
    /// Raiders go for him before whoever stands nearer.
    pub fn lures(&self, k: UnitKind) -> bool {
        k == UnitKind::GUARD || self.contract && self.taunt > 0.
    }
    pub fn hand_to_hand(&self) -> bool {
        if self.contract { self.melee } else { self.range <= 3. }
    }
}
impl Rules {
    /// Machines and spires take more ground than a clearing has. The trees on it are felled.
    pub fn wide(&self, k: Building) -> bool {
        self.sky.yard.work(k).is_some() || self.arcane.tower(k).is_some()
    }
}
impl State {
    fn felled(&self, r: &Rules, req: &str) -> bool {
        let Some(t) = self.trip else { return false };
        r.maps[t.key]
            .layer
            .camps
            .iter()
            .zip(&self.camps)
            .any(|(d, c)| d.id.as_deref() == Some(req) && c.chief != 0 && c.left == 0)
    }
    fn held(&self, r: &Rules, req: &str) -> bool {
        self.landmark(r, self.acting, req)
    }
    /// Whether a side holds the landmark that looks like `req`.
    pub(crate) fn landmark(&self, r: &Rules, seat: SeatId, req: &str) -> bool {
        let Some(t) = self.trip else { return false };
        r.maps[t.key].layer.sites.iter().zip(&self.seats[seat].frontier.claims).any(|(d, c)| d.skin == req && c.own)
    }
    fn pact_available(&self, r: &Rules) -> bool {
        self.trip.is_some() && r.buildings[ALTAR].train.iter().any(|&k| self.felled(r, &r.units[k].origin))
    }
    pub fn contract_building(&self, r: &Rules, k: Building) -> Answer {
        match k {
            LODGE if !self.seats[self.acting].frontier.lodge => Err("先占领一处可以招募佣兵的营地"),
            ALTAR if !self.pact_available(r) => Err("先击败一名世界首领"),
            ALTAR if self.sites.iter().any(|b| b.seat == self.acting && b.hp > 0. && b.k == ALTAR) => {
                Err("只能建造一座首领祭坛")
            }
            _ => match r.sky.yard.work(k) {
                Some(w) => self.forge_building(r, w),
                None => r.arcane.tower(k).map_or(Ok(()), |t| self.court_building(r, t)),
            },
        }
    }
    /// The court's towers need its college, the greatest of them the fall of its master too.
    fn court_building(&self, r: &Rules, t: &crate::deeds::arcane::Plan) -> Answer {
        if t.master.as_ref().is_some_and(|m| !self.felled(r, m)) {
            return Err("先击败万法之主");
        }
        if !self.held(r, &t.holds) {
            return Err("先占领大魔法学院");
        }
        self.room_for(r, t.site)
    }
    fn room_for(&self, r: &Rules, k: Building) -> Answer {
        let cap = r.buildings[k].cap;
        let own = self.sites.iter().filter(|b| b.seat == self.acting && b.hp > 0. && b.k == k).count();
        if cap > 0 && own >= cap { Err("这种塔已达上限") } else { Ok(()) }
    }
    /// Machines need the works, the great ones the shrine too, and the greatest the emperor's fall.
    fn forge_building(&self, r: &Rules, w: &crate::deeds::sky::Work) -> Answer {
        use crate::deeds::sky::Tier;
        if w.tier == Tier::Dragon && !self.felled(r, "sky-emperor") {
            return Err("先击败野外的苍翼龙皇");
        }
        if !self.held(r, "sky-works") {
            return Err("先占领龙脊机械工坊");
        }
        if w.tier == Tier::High && !self.held(r, "sky-shrine") {
            return Err("先占领苍穹能源圣殿");
        }
        self.room_for(r, w.site)
    }
    fn contract_open(&self, r: &Rules, d: &Spec) -> bool {
        if d.unique { self.felled(r, &d.origin) } else { self.held(r, &d.origin) }
    }
    fn full(&self, r: &Rules, k: UnitKind) -> bool {
        let cap = r.units[k].cap;
        if cap == 0 {
            return false;
        }
        let queued: usize = self
            .sites
            .iter()
            .filter(|b| b.seat == self.acting)
            .map(|b| b.queue.iter().filter(|&&v| v == k).count())
            .sum();
        // One who has become another since is still the one who was hired.
        let same = |v: UnitKind| v == k || r.sky.first(v).or(r.arcane.first(v)) == Some(k);
        let deployed = self.units.iter().filter(|u| u.seat == self.acting && u.alive() && same(u.k)).take(cap).count();
        queued + deployed >= cap
    }
    pub fn contract_order(&self, r: &Rules, k: UnitKind) -> Answer {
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
    pub fn recruitment(&self, r: &Rules, site: u32) -> Value {
        let k = self.sites.iter().find(|b| b.id == site).map_or(CC, |b| b.k);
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
        json!({"camp":self.seats[self.acting].frontier.lodge,"altar":self.pact_available(r),
            "college":self.held(r, "arcane-college"),
            "master":self.felled(r, "arcane-lord"),
            "court":self.trip.is_some_and(|t| r.maps[t.key].layer.sites.iter().any(|s| s.skin == "arcane-college")),
            "list":active,
            "capped":capped,
            "works":self.held(r, "sky-works"),
            "shrine":self.held(r, "sky-shrine"),
            "emperor":self.felled(r, "sky-emperor"),
            "forge":self.trip.is_some_and(|t| r.maps[t.key].layer.sites.iter().any(|s| s.skin == "sky-works"))})
    }
}
