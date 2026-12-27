//! Each source submits an order for its seat. Only accepted human input enters the recording.
use super::*;
use crate::seats::Controller;
impl Sim {
    pub fn command(&mut self, r: &Rules, text: &str) -> ResultText {
        self.player(r, self.s.acting, text)
    }
    pub fn player(&mut self, r: &Rules, seat: SeatId, text: &str) -> ResultText {
        if !self.s.mode.valid_id(seat) || self.s.mode.slot(seat).controller != Controller::Human {
            return Err("此席位不受真人控制");
        }
        let cmd = serde_json::from_str(text)
            .or_else(|_| r.keys.using(|| serde_json::from_str(text)))
            .map_err(|_| "无效指令")?;
        let key = match &cmd {
            Order::Build { k, .. } | Order::Rampart { k, .. } => Some(r.keys.buildings.get(k.index())),
            Order::Train { k, .. } | Order::Filter { k } => Some(r.keys.units.get(k.index())),
            _ => None,
        };
        let logged = if let Some(id) = key {
            let mut record: serde_json::Value = serde_json::from_str(text).map_err(|_| "无效指令")?;
            record["k"] = serde_json::json!(id.ok_or("无效单位或建筑")?);
            record.to_string()
        } else {
            text.to_owned()
        };
        self.as_seat(seat, |g| g.execute(r, cmd))?;
        self.s.log.push((self.s.step, seat, logged));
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
    pub fn unit_indices(&self, ids: Option<Vec<u32>>) -> Result<Vec<usize>, &'static str> {
        let allowed = self.s.controlled();
        let Some(mut ids) = ids else {
            if self.s.mode.viewer() != self.s.acting {
                return Err("须指定单位编号");
            }
            return Ok(self
                .s
                .units
                .iter()
                .enumerate()
                .filter(|(_, u)| u.alive() && u.selected && u.seat.in_set(allowed))
                .map(|(i, _)| i)
                .collect());
        };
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
    pub(super) fn stand_down(&mut self, ids: Option<Vec<u32>>, hold: bool) -> ResultText {
        for i in self.unit_indices(ids)? {
            let u = &mut self.s.units[i];
            if u.hero() {
                self.s.seats[u.seat].kit.pending = 0
            }
            self.s.tactics.cancel(u.id);
            u.stand(hold)
        }
        Ok(())
    }
}
