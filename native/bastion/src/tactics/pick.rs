//! Pick projected, vertical actor capsules in the native simulation. UI calls this only on pointer presses.
use super::*;
use glam::Vec3;
#[derive(Deserialize)]
pub struct Window {
    pub eye: [f32; 3],
    pub edges: [[f32; 3]; 4],
}
impl Window {
    pub fn contains(&self, v: Vec3) -> bool {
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
}
