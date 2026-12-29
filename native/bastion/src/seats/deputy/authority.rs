//! Manual orders take priority over all delegated duties.
use super::*;
use crate::seats::Controller;
impl Sim {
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
        !matches!(o, Order::Power{sites,..} if sites.iter().any(|&id| a.ai.held(id)))
            && !o.troops().iter().any(|&id| a.ai.held(id))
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
        if let Order::Power { sites, .. } = o {
            for &id in sites {
                self.borrow_target(id, true, None);
            }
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
    pub(super) fn troops(&self) -> &[u32] {
        match self {
            Self::Hold { units } | Self::Stop { units } | Self::Attack { units, .. } | Self::Move { units, .. } => {
                units
            }
            _ => &[],
        }
    }
    pub(crate) fn destination(&self, g: &Sim) -> Option<u32> {
        match *self {
            Self::Overload { site }
            | Self::Train { site, .. }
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
