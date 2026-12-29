//! Claim an item immediately or order the hero to its position. Worn slots hold only their own equipment type.
use super::*;
use crate::math;
#[derive(Clone, Serialize, Deserialize)]
#[serde(tag = "act", rename_all = "snake_case")]
pub enum Action {
    Practice,
    Craft,
    Pickup {
        id: u32,
    },
    Sweep {
        min: usize,
    },
    Equip {
        slot: usize,
    },
    Transfer {
        slot: usize,
        to: usize,
    },
    Discard {
        slot: usize,
    },
    Trade {
        slot: usize,
    },
    Keep {
        slot: usize,
    },
    Sort {
        #[serde(default)]
        gain: bool,
    },
    Wish {
        leg: Option<usize>,
    },
    Claim {
        id: u32,
        leg: usize,
    },
    Melt {
        slot: usize,
    },
    Clear {
        q: usize,
    },
    Reclaim,
    Auto {
        q: Option<usize>,
        #[serde(default)]
        routine: Option<Routine>,
    },
    Smelt,
    Boost {
        track: usize,
    },
    Hammer {
        slot: usize,
    },
    Inscribe {
        slot: usize,
        index: usize,
    },
    Decide {
        slot: usize,
        pick: Option<usize>,
    },
    Socket {
        slot: usize,
        hole: usize,
        jewel: Option<usize>,
    },
    Promote {
        slot: usize,
        leg: Option<usize>,
        sacrifice: Option<usize>,
        #[serde(default)]
        confirmed: bool,
    },
}
impl Kit {
    pub fn at(&self, i: usize) -> Result<&Gear, &'static str> {
        self.slots.get(i).and_then(|x| x.as_ref()).ok_or("该栏位没有装备")
    }
    pub(super) fn spare(&self) -> Option<usize> {
        (WORN..self.slots.len()).find(|i| self.slots[*i].is_none())
    }
    pub(super) fn can_take(&self, d: &Stores, g: &Gear) -> bool {
        self.auto_melt(g) || self.slots[g.slot(d)].is_none() || self.spare().is_some()
    }
    fn auto_melt(&self, g: &Gear) -> bool {
        self.auto.is_some_and(|q| g.q <= q) && !g.spared()
    }
    pub(super) fn take(&mut self, d: &Stores, i: usize) -> bool {
        let g = &self.drops[i].gear;
        if !self.can_take(d, g) {
            return false;
        }
        let x = self.drops.remove(i);
        if self.pending == x.id {
            self.pending = 0
        }
        let g = x.gear;
        if self.auto_melt(&g) {
            self.melt(d, g)
        } else {
            let k = g.slot(d);
            let slot = if self.slots[k].is_none() { k } else { self.spare().unwrap() };
            self.slots[slot] = Some(g)
        }
        self.touch();
        true
    }
    fn sweep(&mut self, d: &Stores, p: P, min: usize) -> ResultText {
        let mut ids: Vec<_> = self
            .drops
            .iter()
            .filter_map(|x| {
                let dist = p.dist2(x.p);
                (x.gear.q >= min && dist <= math::square(d.loot.area_r)).then_some((x.gear.q, dist, x.id))
            })
            .collect();
        if ids.is_empty() {
            return Err("英雄附近没有可拾取的装备");
        }
        ids.sort_by(|a, b| b.0.cmp(&a.0).then(a.1.total_cmp(&b.1)).then(a.2.cmp(&b.2)));
        let mut found = false;
        for (_, _, id) in ids {
            let i = self.drops.iter().position(|d| d.id == id).unwrap();
            found |= self.take(d, i)
        }
        if found { Ok(()) } else { Err("背包已满") }
    }
    fn transfer(&mut self, d: &Stores, from: usize, to: usize) -> ResultText {
        self.at(from)?;
        let fits = |i: usize, j: usize| j >= WORN || self.slots[i].as_ref().is_none_or(|g| g.slot(d) == j);
        if to >= self.slots.len() || to == from || !fits(from, to) || !fits(to, from) {
            return Err("装备部位不符");
        }
        if self.slots[to].is_some() && from.min(to) < WORN {
            let worn = from.min(to);
            let bag = from.max(to);
            let jewels = std::mem::take(&mut self.slots[worn].as_mut().unwrap().holes);
            self.slots[worn].as_mut().unwrap().holes = vec![None; jewels.len()];
            for j in jewels.into_iter().flatten() {
                let fresh = self.slots[bag].as_mut().unwrap();
                if let Some(h) = fresh.holes.iter_mut().find(|h| h.is_none()) { *h = Some(j) } else { self.jewel(d, j) }
            }
        }
        self.slots.swap(from, to);
        Ok(())
    }
}
impl Sim {
    fn pickup(&mut self, r: &Rules, id: u32) -> ResultText {
        let d = &r.stores;
        let i = self.s.champion_index().ok_or("英雄尚未复活")?;
        let kit = &mut self.s.seats[self.s.acting].kit;
        let j = kit.drops.iter().position(|x| x.id == id).ok_or("物品已被取走")?;
        let target = kit.drops[j].p;
        if !kit.can_take(d, &kit.drops[j].gear) {
            return Err("背包已满");
        }
        let hero = &mut self.s.units[i];
        if hero.pos.dist2(target) <= math::square(d.loot.pick_r) {
            kit.take(d, j);
            kit.pending = 0;
            self.reset_gear(r);
            self.s.emit(Event::Commerce);
        } else {
            let dst = self
                .field
                .opening(target)
                .filter(|dst| dst.dist2(target) < math::square(d.loot.pick_r))
                .ok_or("无法靠近此处")?;
            self.s.tactics.cancel(hero.id);
            hero.victim = 0;
            hero.goal = Some(dst);
            hero.portal = 0;
            hero.hold = false;
            hero.tolerance = 0.35;
            hero.due = 0;
            kit.pending = id;
            kit.touch();
        }
        Ok(())
    }
    pub fn step_pickup(&mut self, r: &Rules) {
        let owner = &mut self.s.seats[self.s.acting];
        let kit = &mut owner.kit;
        if kit.pending == 0 {
            return;
        }
        let Some(j) = kit.drops.iter().position(|o| o.id == kit.pending) else {
            kit.pending = 0;
            return;
        };
        if owner.leader.id == 0 {
            kit.pending = 0;
            return;
        }
        if kit.drops[j].p.dist2(owner.leader.p) <= math::square(r.stores.loot.pick_r) {
            kit.pending = 0;
            if kit.take(&r.stores, j) {
                self.reset_gear(r);
                self.s.emit(Event::Commerce);
            }
        }
    }
    fn trade_gear(&mut self, r: &Rules, slot: usize) -> ResultText {
        let d = &r.stores;
        let kit = &mut self.s.seats[self.s.acting].kit;
        let g = kit.at(slot)?;
        if g.keep {
            return Err("装备已锁定");
        }
        let price = g.value(d);
        self.exchange(r, price)?;
        self.s.seats[self.s.acting].kit.slots[slot] = None;
        Ok(())
    }
    pub fn gear(&mut self, r: &Rules, cmd: Action) -> ResultText {
        use Action::*;
        if let Craft = cmd {
            return self.craft_artifact(r);
        }
        if let Smelt | Boost { .. } = cmd {
            return self.legion(r, cmd);
        }
        let k = self.s.seats[self.s.acting].hero.ok_or("请先召唤英雄")?.hero_slot();
        if self.s.seats[self.s.acting].leader.id == 0 && !matches!(cmd, Keep { .. } | Sort { .. } | Wish { .. }) {
            return Err("英雄尚未复活");
        }
        if let Sort { gain: true } = cmd {
            self.s.sort_by_gain(r);
            return Ok(());
        }
        if let Pickup { id } = cmd {
            return self.pickup(r, id);
        }
        self.change_gear(r, cmd, k)
    }
    fn reclaim_gear(&mut self, r: &Rules, t: u32) -> ResultText {
        let d = &r.stores;
        if self.s.night(r) {
            return Err("仅白昼能回收遗落装备");
        }
        self.s.seats[self.s.acting].kit.reclaim(d, t)
    }
    fn change_gear(&mut self, r: &Rules, cmd: Action, k: usize) -> ResultText {
        use Action::*;
        let d = &r.stores;
        let p = self.s.seats[self.s.acting].leader.p;
        let kit = &mut self.s.seats[self.s.acting].kit;
        let t = self.s.step;
        let before = kit.level[0];
        let hammer = matches!(cmd, Hammer { .. });
        match cmd {
            Practice if self.s.trial && !kit.sample => kit.practice(r, k, p, t),
            Sweep { min } => kit.sweep(d, p, min)?,
            Equip { slot } => {
                let own = kit.at(slot)?.slot(d);
                let to = if slot >= WORN { own } else { kit.spare().ok_or("背包已满")? };
                kit.transfer(d, slot, to)?
            }
            Transfer { slot, to } => kit.transfer(d, slot, to)?,
            Discard { slot } => {
                kit.at(slot)?;
                let g = kit.slots[slot].take().unwrap();
                kit.put(d, g, p, t, true)
            }
            Trade { slot } => self.trade_gear(r, slot)?,
            Keep { slot } => {
                let old = kit.at(slot)?.keep;
                kit.slots[slot].as_mut().unwrap().keep = !old
            }
            Sort { .. } => kit.slots[WORN..]
                .sort_by_key(|g| g.as_ref().map_or((9, 9, 9), |x| (ORANGE - x.q, 255 - x.lv, x.slot(d)))),
            Wish { leg } => {
                if leg.is_some_and(|i| !d.kinds[k].special.contains(&i)) {
                    return Err("请选择本英雄的专属传奇");
                }
                kit.wish = leg;
            }
            Claim { id, leg } => kit.take_offer(r, k, id, leg, t)?,
            Reclaim => self.reclaim_gear(r, t)?,
            _ => kit.forge(r, k, cmd)?,
        }
        if hammer {
            self.weapon_notice(r, before)
        }
        self.s.seats[self.s.acting].kit.touch();
        self.reset_gear(r);
        self.s.emit(Event::Commerce);
        Ok(())
    }
}
