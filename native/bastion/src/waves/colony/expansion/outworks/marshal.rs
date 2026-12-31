//! The rostrum trains a marshal, one at a time. With him one more soldier goes on every sortie (sorties.rs).
use super::*;

impl Sim {
    /// A boss of the colony is out.
    pub(super) fn led(&self, r: &Rules) -> bool {
        self.s.units.iter().any(|u| self.s.boss(r, u))
    }
    pub(in crate::waves::colony::expansion) fn marshal(&self, r: &Rules) -> Option<u32> {
        let m = &r.outworks.marshal;
        self.s.units.iter().find(|u| u.k == m.unit && u.seat == self.s.acting && u.alive()).map(|u| u.id)
    }
    pub(in crate::waves::colony) fn call_marshal(&self, r: &Rules, c: &mut Colony, home: u32) -> Answer {
        let m = &r.outworks.marshal;
        let site = self.s.sites.iter().find(|b| b.id == home && b.seat == self.s.acting && b.ready());
        site.filter(|b| b.k == m.at && r.colony.plot(b.k).is_some()).ok_or("号令台已毁")?;
        if self.marshal(r).is_some() || c.hatch.iter().any(|h| h.kind == m.unit) || !c.can_pay(m.price) {
            return Err("已有督军或储备不足");
        }
        c.pay(m.price);
        let at = self.s.step + m.seconds * HZ;
        c.hatch.push(Hatch { door: home, at, kind: m.unit, batch: at });
        Ok(())
    }
    pub(super) fn raise_marshal(&mut self, r: &Rules) {
        let id = self.s.acting;
        let rich = self.s.seats[id].colony.as_ref().is_some_and(|c| c.goods[0] > r.colony.reserve * 2);
        let home = self.s.sites.iter().find(|b| b.seat == id && b.ready() && b.k == r.outworks.marshal.at);
        if let Some(home) = home.map(|b| b.id).filter(|_| rich) {
            let _ = self.direct_horde(r, id, Action::Marshal { home });
        }
    }
}
