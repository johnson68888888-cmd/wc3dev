//! Each source submits an order for its seat. Only accepted human input enters the recording.
use super::*;
impl Sim {
    pub(super) fn delegate(&mut self, r: &Rules, module: crate::seats::Domain, enabled: bool) -> ResultText {
        let id = self.s.acting;
        let mind = &mut self.s.seats[id].ai;
        use crate::seats::Domain;
        if module == Domain::Hero && !enabled && mind.level() == 4 {
            return Err("全托管期间由副官指挥英雄");
        }
        let adopt = module == Domain::Army && enabled && mind.level() == 0;
        let old = mind.deputy.enabled(Domain::Hero);
        if module != Domain::Hero {
            mind.control().graded = false
        }
        mind.deputy.set(module, enabled);
        if mind.level() == 4 {
            mind.control().previous.get_or_insert(old);
        }
        if mind.level() > 0 {
            mind.control().level = mind.level() as u8
        }
        mind.synchronize(id, self.s.step);
        if adopt {
            self.protect_recent(r);
        }
        Ok(())
    }
    pub(super) fn signal(&mut self, p: P, help: bool) -> ResultText {
        if !self.s.inside(p) {
            return Err("请标记地图中的位置");
        }
        let id = self.s.acting;
        self.s.seats[id].ping = Some(crate::seats::Ping { p, help, step: self.s.step });
        Ok(())
    }
    fn teammate(&self, id: SeatId) -> ResultText {
        if !self.s.mode.valid_id(id)
            || id == self.s.acting
            || self.s.seats[id].eliminated
            || self.s.mode.slot(id).team != self.s.mode.slot(self.s.acting).team
        {
            return Err("请选择未出局的同队席位");
        }
        Ok(())
    }
    pub(super) fn transfer(&mut self, r: &Rules, to: SeatId, gold: i32, wood: i32) -> ResultText {
        self.teammate(to)?;
        let from = self.s.acting;
        let a = &self.s.seats[from];
        if gold < 0 || wood < 0 || (gold == 0 && wood == 0) || gold > a.gold || wood > a.wood {
            return Err("赠送数量无效");
        }
        let cap = self.as_seat(to, |g| g.revenue(r));
        let b = &mut self.s.seats[to];
        if gold > 0 && b.gold + gold > cap[2] || wood > 0 && b.wood + wood > cap[3] {
            return Err("对方仓储不足");
        }
        b.gold += gold;
        b.wood += wood;
        self.s.seats[from].gold -= gold;
        self.s.seats[from].wood -= wood;
        Ok(())
    }
    pub(super) fn authorize(&mut self, id: SeatId, enabled: bool) -> ResultText {
        self.teammate(id)?;
        let grants = &mut self.s.seats[self.s.acting].grants;
        if enabled {
            *grants |= id.bit()
        } else {
            *grants &= !id.bit()
        }
        Ok(())
    }
    /// Resolve in world order, rejecting the whole command on any missing, dead, duplicate or unauthorized id.
    pub fn unit_indices(&self, mut ids: Vec<u32>) -> Result<Vec<usize>, &'static str> {
        let allowed = self.s.controlled();
        if ids.is_empty() || ids.len() > self.s.units.len() {
            return Err("请选择可用部队");
        }
        ids.sort_unstable();
        let result: Vec<_> = self
            .s
            .units
            .iter()
            .enumerate()
            .filter(|(_, u)| u.alive() && u.seat.in_set(allowed) && ids.binary_search(&u.id).is_ok())
            .map(|(i, _)| i)
            .collect();
        if result.len() != ids.len() {
            return Err("无权指挥该单位");
        }
        Ok(result)
    }
    pub(crate) fn stand_down(&mut self, ids: Vec<u32>, hold: bool) -> ResultText {
        self.interrupt_orders(self.unit_indices(ids)?, hold);
        Ok(())
    }
    pub(crate) fn interrupt_orders(&mut self, targets: Vec<usize>, hold: bool) {
        for i in targets {
            let u = &mut self.s.units[i];
            if u.hero() {
                self.s.seats[u.seat].kit.pending = 0
            }
            self.s.tactics.cancel(u.id);
            u.stand(hold)
        }
    }
}
