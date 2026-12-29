//! Switches and overdrive requests.
use super::*;
impl Sim {
    pub(crate) fn switch(&mut self, site: u32, on: bool) -> Result<(), &'static str> {
        let seat = self.s.acting;
        let w = self.s.war_of_forge.plants.iter_mut().find(|w| w.site == site && w.seat == seat);
        let w = w.filter(|w| !matches!(w.id, P01 | P02)).ok_or("这座建筑没有电源开关")?;
        w.off = !on;
        Ok(())
    }
    pub(crate) fn overdrive(&mut self, r: &Rules, site: u32) -> Result<(), &'static str> {
        let (seat, o) = (self.s.acting, &r.sky.yard.overload);
        let w = self.s.war_of_forge.plants.iter_mut().find(|w| w.site == site && w.seat == seat && w.id == P04);
        let w = w.ok_or("请先选择超载装置")?;
        if !w.run {
            return Err("没有电力");
        }
        if w.cool > 0. {
            return Err("超载装置正在冷却");
        }
        (w.rush, w.cool) = (o.lasts, o.wait);
        Ok(())
    }
}
