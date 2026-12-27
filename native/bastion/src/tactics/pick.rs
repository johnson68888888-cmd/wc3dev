//! Pick projected, vertical actor capsules in the native simulation. UI calls this only on pointer presses.
use super::*;
use glam::Vec3;
#[derive(Deserialize)]
pub struct Window {
    pub eye: [f32; 3],
    pub edges: [[f32; 3]; 4],
}
impl Window {
    fn contains(&self, v: Vec3) -> bool {
        let ray = v - Vec3::from_array(self.eye);
        self.edges.iter().all(|p| Vec3::from_array(*p).dot(ray) >= 0.)
    }
}
impl Sim {
    pub fn unit_height(&self, r: &Rules, u: &Body) -> f32 {
        let d = &r.units[u.k];
        let scale = u.scale * if d.factor > 0. { d.factor } else { 1. };
        (d.height * scale - if crate::war::lord(u.k) { 0. } else { 0.22 }).max(0.55)
    }
    pub fn pick_actor(&self, r: &Rules, eye: Vec3, ray: Vec3, pad: f32, foes: bool) -> i64 {
        let live = self.s.units.iter().filter(|u| u.alive()).map(|u| {
            self.capsule(
                r,
                u,
                self.height(u.pos) + self.support(r, u),
                self.s.controls(u.seat) || self.s.visible(u.pos),
            )
        });
        crate::probe::pick_actor(live, eye, ray, pad, foes)
    }
    pub fn identify(&mut self, r: &Rules, id: u32, add: bool, window: Option<Window>) -> Answer {
        let target = *self
            .s
            .units
            .iter()
            .find(|u| u.alive() && u.id == id && (self.s.controls(u.seat) || self.s.visible(u.pos)))
            .ok_or("目标已离开视野")?;
        if !self.s.controls(target.seat) {
            self.focus(0);
            self.s.tactics.inspect = target.id;
            return Ok(());
        }
        self.pick_window(r, Some((target.id, target.k)), add, window);
        Ok(())
    }
    pub fn pick_window(&mut self, r: &Rules, kind: Option<(u32, UnitKind)>, add: bool, window: Option<Window>) {
        self.s.selected = 0;
        self.s.tactics.inspect = 0;
        for i in 0..self.s.units.len() {
            let u = &self.s.units[i];
            if !u.alive() || !self.s.controls(u.seat) {
                continue;
            }
            let mut include = kind.is_some_and(|k| u.id == k.0);
            if let Some(w) = &window
                && kind.is_none_or(|k| k.1 == u.k)
            {
                let y = self.height(u.pos) + self.support(r, u);
                let height = self.unit_height(r, u);
                include |= w.contains(Vec3::new(u.pos.0, y + height * 0.46, u.pos.1))
                    || w.contains(Vec3::new(u.pos.0, y + 0.07, u.pos.1));
            }
            let toggle = add && window.is_none() && include;
            self.s.units[i].selected = if toggle { !u.selected } else { include || add && u.selected };
        }
    }
    pub fn squad(&mut self, number: u8, store: bool, add: bool) -> Answer {
        if !(1..=9).contains(&number) {
            return Err("编队编号无效");
        }
        let bit = 1u16 << (number - 1);
        let found = self
            .s
            .units
            .iter()
            .any(|u| u.alive() && self.s.controls(u.seat) && if store { u.selected } else { u.platoon & bit != 0 });
        if !found && !store {
            return Err("此编队没有可用部队");
        }
        if !store {
            self.s.selected = 0;
            self.s.tactics.inspect = 0
        }
        if store && !add {
            for u in self.s.sites.iter_mut().flat_map(|b| b.crew.iter_mut()) {
                u.platoon &= !bit
            }
        }
        let control = self.s.controlled();
        for u in &mut self.s.units {
            if !u.alive() || !u.seat.in_set(control) {
                continue;
            }
            if store {
                if !add {
                    u.platoon &= !bit
                }
                if u.selected {
                    u.platoon |= bit
                }
            } else {
                u.selected = add && u.selected || u.platoon & bit != 0
            }
        }
        Ok(())
    }
    pub fn idle(&mut self, all: bool) -> Answer {
        let mut start = 0;
        if !all
            && let Some(index) = self.s.units.iter().position(|u| u.alive() && self.s.controls(u.seat) && u.selected)
        {
            start = index + 1
        }
        let mut choices =
            self.s.units.iter().enumerate().cycle().skip(start).take(self.s.units.len()).filter(|(_, u)| {
                u.alive()
                    && self.s.controls(u.seat)
                    && !u.hero()
                    && !u.hold
                    && u.goal.is_none()
                    && !self.s.tactics.active(u.id)
                    && u.cool <= self.s.step + 3
            });
        let (first, _) = choices.next().ok_or("没有闲置士兵")?;
        let mut indices = vec![first];
        if all {
            indices.extend(choices.map(|(i, _)| i))
        }
        self.focus(0);
        for i in indices {
            self.s.units[i].selected = true
        }
        Ok(())
    }
}
