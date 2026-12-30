//! Send contiguous instance transforms and bounded contact lists. The HUD reads a small summary at its own rate.
mod actor;
mod blend;
mod console;
pub mod crowd;
mod flags;
pub(crate) mod release;
mod summary;
#[cfg(test)]
mod tests;
use crate::deeds::{place, show::horde::passing};
use crate::math;
use crate::{game::Sim, model::*};
use serde_json::{Value, json};
/// How the player wants units marked. Presentation only, never part of a save.
#[derive(Clone, Copy, serde::Deserialize)]
pub struct Style {
    pub friend: [u8; 3],
    pub foe: [u8; 3],
}
impl Default for Style {
    fn default() -> Self {
        Self { friend: [123, 230, 255], foe: [255, 71, 45] }
    }
}
/// For the shader: this body goes to ash, as far as its `hit` says.
const ASH: u8 = 7;
#[derive(Default)]
pub struct View {
    pub style: Style,
    pub batches: Vec<Vec<f32>>,
    pub slots: Vec<Vec<u32>>,
    pub tracers: Vec<f32>,
    pub flags: Vec<f32>,
    pub dots: Vec<f32>,
    pub fires: Vec<f32>,
    /// The selected fighters in display order, `console::ROLL` floats each.
    pub roll: Vec<f32>,
    pub survey: crate::probe::Survey,
    pub scene: crate::deeds::Scene,
    blend: blend::Blend,
    floor: crate::war::Floor,
}
pub use blend::lands;
impl View {
    /// The worker's frames take turns. The bodies' last poses and bearings go on from one to the next.
    pub fn pack_after(&mut self, keeper: &mut View, g: &Sim, r: &Rules, reset: bool) {
        if reset {
            keeper.blend = Default::default();
        }
        std::mem::swap(&mut self.blend, &mut keeper.blend);
        self.pack(g, r);
        std::mem::swap(&mut self.blend, &mut keeper.blend);
    }
    pub fn pack(&mut self, g: &Sim, r: &Rules) {
        self.batches.resize_with(r.units.len(), Vec::new);
        self.slots.resize_with(r.units.len(), Vec::new);
        for (rows, slots) in self.batches.iter_mut().zip(&mut self.slots) {
            rows.clear();
            slots.clear()
        }
        self.floor.prepare(&g.s, r);
        self.blend.begin(g.s.units.len(), g.s.step);
        self.fire_marks(g, r);
        g.s.scene(r, &mut self.scene);
        self.dots.clear();
        self.survey.actors.clear();
        self.tracers.clear();
        self.flags.clear();
        if g.s.combined() {
            self.standards(g, r)
        }
        for u in &g.s.units {
            self.actor(g, r, u, 0.)
        }
        g.mark_deputies(&mut self.survey.actors);
        for b in &g.s.sites {
            for j in 0..b.crew.len() {
                let (u, y) = b.sentry(r, &g.s.seats[b.seat].tech, j);
                self.actor(g, r, &u, y);
            }
        }
        self.roll_call(g, r);
        self.tracer_rows(g, r)
    }
    fn tracer_rows(&mut self, g: &Sim, r: &Rules) {
        let tick = g.s.step;
        let own: Vec<P> = g.s.sites.iter().filter(|b| release::own(b.k)).map(|b| b.p).collect();
        for m in g.s.shots.iter().rev().take(512) {
            let span = (m.due - m.fired) as f32;
            let f = (tick - m.fired) as f32 / span;
            let (src, high) = release::from(r, m);
            let x = src.0 + (m.dst.0 - src.0) * f;
            let z = src.1 + (m.dst.1 - src.1) * f;
            let before = f - (1. / span).min(f);
            // A bullet is drawn by its ray.
            let bullet = m.kind == Projectile::Snipe || m.kind == Projectile::Unit(UnitKind::GUNNER);
            if bullet || !g.s.visible(P(x, z)) || own.contains(&m.src) {
                continue;
            }
            let lift = m.arc;
            let rise = |f: f32| (r.flight.hit_y - high) * f + 4. * f * (1. - f) * lift;
            let h = g.height(P(x, z)) + high + rise(f);
            // The shader only needs the place, so the first column carries the way back to the last step.
            self.tracers.extend_from_slice(&[
                (m.dst.0 - src.0) * (before - f),
                0.,
                0.,
                x,
                rise(before) - rise(f),
                1.,
                0.,
                h,
                (m.dst.1 - src.1) * (before - f),
                0.,
                1.,
                z,
                src.aim(m.dst),
                m.splash,
                // Metres from the weapon: no tail reaches back behind it.
                f * math::sqrt(src.dist2(m.dst)),
                release::look(r, m),
            ]);
        }
    }
}
