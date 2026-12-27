//! Pick projected, vertical actor capsules in the native simulation. UI calls this only on pointer presses.
use super::*;
use godot::prelude::Vector3;
#[derive(Deserialize)]
pub struct Window {
    pub eye: [f32; 3],
    pub edges: [[f32; 3]; 4],
}
impl Window {
    fn contains(&self, v: Vector3) -> bool {
        let ray = v - Vector3::from_array(self.eye);
        self.edges.iter().all(|p| Vector3::from_array(*p).dot(ray) >= 0.)
    }
}
impl Body {
    fn selectable(&self) -> bool {
        self.ally() && self.alive()
    }
}
impl Sim {
    pub fn unit_height(&self, r: &Rules, u: &Body) -> f32 {
        let d = &r.units[u.k];
        let scale = u.scale * if d.factor > 0. { d.factor } else { 1. };
        (d.height * scale - if crate::war::lord(u.k) { 0. } else { 0.22 }).max(0.55)
    }
    pub fn pick_actor(&self, r: &Rules, eye: Vector3, ray: Vector3, pad: f32, foes: bool) -> i64 {
        let mut best = f32::INFINITY;
        let mut pick = 0;
        if !eye.is_finite() || !ray.is_finite() || ray.y >= -0.01 {
            return 0;
        }
        let ground = eye + ray * (-eye.y / ray.y);
        let ray = ray.normalized();
        let horizontal = (ray.x * ray.x + ray.z * ray.z).max(0.000001);
        for u in &self.s.units {
            if !u.alive() || foes && u.ally() || u.pos.dist2(P(ground.x, ground.z)) > 48. * 48. {
                continue;
            }
            let d = &r.units[u.k];
            let half = (d.body * 1.12).max(0.33) + pad.clamp(0., 1.);
            let base = self.height(u.pos) + self.support(r, u);
            let tall = self.unit_height(r, u);
            let t = ((u.pos.0 - eye.x) * ray.x + (u.pos.1 - eye.z) * ray.z) / horizontal;
            let h = (eye.y + t * ray.y).clamp(base + 0.12, base + tall * 0.92);
            let v = Vector3::new(u.pos.0, h, u.pos.1) - eye;
            let depth = v.dot(ray);
            if depth <= 0. {
                continue;
            }
            let dist = (v - ray * depth).length_squared();
            if dist > half * half || !u.ally() && !self.s.visible(u.pos) {
                continue;
            }
            let score = depth - (half * half - dist).max(0.).sqrt() + dist / (half * half);
            if score < best {
                best = score;
                pick = if u.ally() { u.id as i64 } else { -(u.id as i64) }
            }
        }
        pick
    }
    pub fn identify(&mut self, r: &Rules, id: u32, add: bool, window: Option<Window>) -> Answer {
        let target = *self
            .s
            .units
            .iter()
            .find(|u| u.alive() && u.id == id && (u.ally() || self.s.visible(u.pos)))
            .ok_or("目标已离开视野")?;
        if !target.ally() {
            self.focus(0);
            self.s.tactics.inspect = target.id;
            return Ok(());
        }
        self.pick_window(r, Some((target.id, target.k)), add, window);
        Ok(())
    }
    pub fn pick_window(&mut self, r: &Rules, kind: Option<(u32, usize)>, add: bool, window: Option<Window>) {
        self.s.selected = 0;
        self.s.tactics.inspect = 0;
        for i in 0..self.s.units.len() {
            let u = &self.s.units[i];
            if !u.selectable() {
                continue;
            }
            let mut include = kind.is_some_and(|k| u.id == k.0);
            if let Some(w) = &window
                && kind.is_none_or(|k| k.1 == u.k)
            {
                let y = self.height(u.pos) + self.support(r, u);
                let height = self.unit_height(r, u);
                include |= w.contains(Vector3::new(u.pos.0, y + height * 0.46, u.pos.1))
                    || w.contains(Vector3::new(u.pos.0, y + 0.07, u.pos.1));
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
        let found =
            self.s.units.iter().any(|u| u.selectable() && if store { u.selected } else { u.platoon & bit != 0 });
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
        for u in &mut self.s.units {
            if !u.selectable() {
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
        if !all && let Some(index) = self.s.units.iter().position(|u| u.selectable() && u.selected) {
            start = index + 1
        }
        let mut choices =
            self.s.units.iter().enumerate().cycle().skip(start).take(self.s.units.len()).filter(|(_, u)| {
                u.selectable()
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
