//! Control is an explicit exception to a seat-wide duty. A new order restarts the idle timer.
use super::*;
use crate::seats::Controller;
use std::collections::BTreeSet;

#[derive(Clone, Copy, Serialize, Deserialize)]
enum Kind {
    Troop,
    Hero,
    Building,
    Altar,
}
#[derive(Clone, Copy, Serialize, Deserialize)]
pub(super) struct Held {
    kind: Kind,
    pub(super) since: Option<u32>,
    grace: Option<u32>,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    repair_only: bool,
}
impl Held {
    pub(super) fn scope(&self, orders: Orders) -> bool {
        let city = orders.enabled(Domain::City) || orders.enabled(Domain::Economy) || orders.enabled(Domain::Recruit);
        match self.kind {
            Kind::Troop => orders.enabled(Domain::Army),
            Kind::Hero => orders.enabled(Domain::Hero),
            Kind::Building => city,
            Kind::Altar => city || orders.enabled(Domain::Hero),
        }
    }
    fn unit(s: &State, u: &Body) -> Self {
        let busy = u.hold
            || u.goal.is_some()
            || u.victim != 0
            || u.post != 0
            || s.tactics.active(u.id)
            || (u.hero() && s.seats[u.seat].kit.pending != 0);
        Self {
            kind: if u.hero() { Kind::Hero } else { Kind::Troop },
            since: (!busy).then_some(s.step),
            grace: None,
            repair_only: false,
        }
    }
    fn site(s: &State, b: &Site) -> Self {
        let busy = !b.ready() || b.repair.is_some() || !b.queue.is_empty() || s.seats[b.seat].tech.busy(b.id);
        Self {
            kind: if b.k == Building::HERO_ALTAR { Kind::Altar } else { Kind::Building },
            since: (!busy).then_some(s.step),
            grace: None,
            repair_only: false,
        }
    }
    fn delay(&self, r: &Rules, delay: Delay) -> Option<u32> {
        let d = &r.deputy.idle;
        match delay {
            Delay::Mode(Clock::Never) => None,
            Delay::Time(t) => Some(t),
            Delay::Mode(Clock::Default) => Some(match self.kind {
                Kind::Hero => d.hero,
                Kind::Troop => d.soldier,
                _ => d.building,
            }),
        }
    }
    pub(super) fn remaining(&self, r: &Rules, delay: Delay, t: u32) -> Option<u32> {
        if let Some(end) = self.grace {
            return Some(end.saturating_sub(t));
        }
        Some((self.since? + self.delay(r, delay)? * HZ).saturating_sub(t))
    }
}
impl Mind {
    pub(crate) fn held(&self, id: u32) -> bool {
        self.control.as_ref().is_some_and(|c| c.held.contains_key(&id))
    }
}
impl Sim {
    fn find_held(&self, id: u32, site: bool) -> Option<Held> {
        let s = &self.s;
        if site {
            let b = &s.sites[self.site_index(id)?];
            return Some(Held::site(s, b));
        }
        // Index entries are from the beginning of this step. Verify the id after removals.
        let u = self
            .near
            .index_of(&id)
            .and_then(|&j| s.units.get(j))
            .filter(|u| u.id == id)
            .or_else(|| s.units.iter().find(|u| u.id == id))?;
        (u.alive() && u.seat == s.acting).then(|| Held::unit(s, u))
    }
    pub(crate) fn can_borrow(&self, id: u32, site: bool) -> bool {
        self.find_held(id, site).is_some_and(|h| h.scope(self.s.seats[self.s.acting].ai.deputy))
    }
    fn borrow_target(&mut self, id: u32, site: bool, grace: Option<u32>) {
        if let Some(mut h) = self.find_held(id, site) {
            let m = &mut self.s.seats[self.s.acting].ai;
            if h.scope(m.deputy) {
                h.grace = grace;
                m.control().held.insert(id, h);
            }
        }
    }
    pub(crate) fn control_targets(&mut self, units: Vec<u32>, sites: Vec<u32>, all: bool, ai: bool) -> Answer {
        let seat = self.s.acting;
        if self.s.seats[seat].ai.deputy.off() {
            return Err("请先开启副官或英雄托管");
        }
        if all {
            if !ai || !units.is_empty() || !sites.is_empty() {
                return Err("请选择要接管的对象");
            }
            self.s.seats[seat].ai.control().held.clear();
            return Ok(());
        }
        let mut unique = BTreeSet::new();
        if units.len() + sites.len() == 0
            || sites.len() > self.s.sites.len()
            || units.len() > self.s.units.len()
            || units.iter().any(|&id| !unique.insert(id) || !self.can_borrow(id, false))
            || sites.iter().any(|&id| !unique.insert(id) || !self.can_borrow(id, true))
        {
            return Err("只能接管托管范围内的己方单位和建筑");
        }
        if ai {
            let d = self.s.seats[seat].ai.control();
            for id in unique {
                d.held.remove(&id);
            }
        } else {
            if !units.is_empty() {
                self.interrupt_orders(self.unit_indices(units.clone())?, false);
            }
            for id in units {
                self.borrow_target(id, false, None)
            }
            for id in sites {
                self.borrow_target(id, true, None)
            }
        }
        Ok(())
    }
    pub(crate) fn manual(&self) -> BTreeSet<u32> {
        let mut held = BTreeSet::new();
        for a in &self.s.seats.0 {
            if let Some(d) = &a.ai.control {
                held.extend(d.held.keys().copied());
            }
        }
        held
    }
    // An allied commander can borrow the army while the owner's deputy is off.
    // Keep this protection separate from the owner's own idle return setting.
    pub(crate) fn recently_ordered(&self, r: &Rules) -> BTreeSet<u32> {
        let mut held = BTreeSet::new();
        let grace = r.deputy.ally_grace * HZ;
        for o in self.history.orders.iter().rev().take_while(|o| o.step + grace > self.s.step) {
            held.extend(o.input.troops());
        }
        held.extend(self.history.released.iter().filter(|(t, _)| *t + grace > self.s.step).map(|x| x.1));
        held
    }
    // The independent military duty also inherits the native grace period of recent direct orders.
    pub(crate) fn protect_recent(&mut self, r: &Rules) {
        let mut recent = BTreeMap::new();
        for o in self.history.orders.iter().rev().take_while(|o| o.step + r.deputy.ally_grace * HZ > self.s.step) {
            if o.seat != self.s.acting {
                continue;
            }
            for &id in o.input.troops() {
                recent.entry(id).or_insert(o.step + r.deputy.ally_grace * HZ);
            }
        }
        for &(t, id) in &self.history.released {
            if t + r.deputy.ally_grace * HZ > self.s.step {
                recent.entry(id).or_insert(t + r.deputy.ally_grace * HZ);
            }
        }
        for (id, end) in recent {
            self.borrow_target(id, false, Some(end))
        }
    }
    pub(crate) fn return_idle(&mut self, r: &Rules) {
        for id in self.s.live_seats() {
            if self.s.seats[id].ai.control.as_ref().is_some_and(|c| !c.held.is_empty()) {
                self.as_seat(id, |g| g.return_seat(r))
            }
        }
    }
    fn return_seat(&mut self, r: &Rules) {
        let id = self.s.acting;
        let mut d = self.s.seats[id].ai.control.take().unwrap();
        d.held.retain(|&key, h| {
            let site = matches!(h.kind, Kind::Building | Kind::Altar);
            let Some(now) = self.find_held(key, site) else { return false };
            if h.repair_only {
                return self.site_index(key).is_some_and(|i| self.s.sites[i].repair.is_some());
            }
            if now.since.is_none() {
                h.since = None
            } else if h.since.is_none() {
                h.since = Some(self.s.step)
            }
            h.remaining(r, d.delay, self.s.step) != Some(0)
        });
        self.s.seats[id].ai.control = Some(d)
    }
    pub(crate) fn deputy_accepts(&self, o: &Order) -> bool {
        if matches!(
            o,
            Order::Deputy { .. }
                | Order::HeroPilot { .. }
                | Order::Control { .. }
                | Order::Blueprint { .. }
                | Order::PriestHeal { .. }
        ) {
            return false;
        }
        let seat = self.s.acting;
        let a = &self.s.seats[seat];
        let human = self.s.mode.slot(seat).controller == Controller::Human;
        if !human {
            return true;
        }
        !o.troops().iter().any(|&id| a.ai.held(id))
            && !o.destination(self).is_some_and(|id| a.ai.held(id))
            && !(o.for_hero() && a.ai.held(a.leader.id))
    }
    pub(crate) fn take_order(&mut self, o: &Order, before: usize, old_site: Option<u32>) {
        let a = &self.s.seats[self.s.acting];
        if a.ai.deputy.off() {
            return;
        }
        if let Order::Repair { site, all: true } = *o {
            if !a.ai.held(site)
                && let Some(mut h) = self.find_held(site, true)
                && h.scope(a.ai.deputy)
            {
                h.repair_only = true;
                self.s.seats[self.s.acting].ai.control().held.insert(site, h);
            }
            return;
        }
        if o.for_hero() && a.leader.id != 0 {
            self.borrow_target(a.leader.id, false, None)
        }
        if let Some(id) = old_site.or_else(|| o.destination(self)) {
            self.borrow_target(id, true, None);
        }
        for &id in o.troops() {
            self.borrow_target(id, false, None);
        }
        if matches!(o, Order::Unload { .. } | Order::Remove { .. }) {
            for i in before..self.s.units.len() {
                self.borrow_target(self.s.units[i].id, false, None)
            }
        }
    }
}
impl Order {
    fn troops(&self) -> &[u32] {
        match self {
            Self::Hold { units } | Self::Stop { units } | Self::Attack { units, .. } | Self::Move { units, .. } => {
                units
            }
            _ => &[],
        }
    }
    pub(crate) fn destination(&self, g: &Sim) -> Option<u32> {
        match *self {
            Self::Train { site, .. }
            | Self::Repair { site, .. }
            | Self::Upgrade { site }
            | Self::Cancel { site, .. }
            | Self::Remove { site }
            | Self::Unload { site, .. }
            | Self::Rally { site, .. }
            | Self::Study { site: Some(site), .. } => Some(site),
            Self::Study { key, .. } | Self::Abandon { key } => {
                g.s.seats[g.s.acting].tech.jobs.iter().find(|j| j.topic == key).map(|j| j.site)
            }
            _ => None,
        }
    }
    fn for_hero(&self) -> bool {
        matches!(
            self,
            Self::Gear { .. }
                | Self::Buy { .. }
                | Self::Sell { .. }
                | Self::Use { .. }
                | Self::Rearrange { .. }
                | Self::Learn { .. }
                | Self::Gift { .. }
                | Self::Toggle { .. }
                | Self::Cast { .. }
        )
    }
}
