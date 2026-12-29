//! Build the visible move scene and water poses.
use super::*;
/// What the picture needs of one step.
#[derive(Clone, Default)]
pub struct Scene {
    pub step: u32,
    pub casts: Vec<Cast>,
    pub splashes: Vec<Splash>,
    pub veils: Vec<Dome>,
    /// The court of the sea: water never leaves them.
    pub wet: Vec<show::Damp>,
    /// Tide marks: whose they are, where it is and was, its width and height, and how many.
    pub marks: Vec<(P, P, f32, f32, u32)>,
    pub stage: sky::Stage,
    pub court: arcane::Stage,
    pub doom: doom::Stage,
    pub camp: horde::Stage,
}
#[derive(Clone)]
pub struct Dome {
    pub p: P,
    pub prev: P,
    pub share: f32,
    pub age: f32,
    pub dents: Vec<(f32, f32)>,
}
impl State {
    pub fn deed_pose(&self, r: &Rules, u: &Body) -> Option<(f32, f32)> {
        if r.sky.machine(u.k).is_some() {
            return self.engine_pose(r, u);
        }
        if r.arcane.mage(u.k).is_some() {
            return self.mage_pose(r, u);
        }
        if r.legion.kin(u.k).is_some() {
            return self.raid_pose(r, u);
        }
        if r.doom.servitor(u.k).is_some() {
            return self.servant_pose(r, u);
        }
        let m = self.house.performers.iter().find(|m| m.id == u.id)?;
        let d = r.tide.fighter(u.k)?.deed(m.act?);
        let at = |t: f32| d.base + (d.frames - 1.) * (t / d.seconds).clamp(0., 1.);
        let t = self.seconds(m.start);
        Some((at(t), at(t) - at(t - DT)))
    }
    pub fn scene(&self, r: &Rules, out: &mut Scene) {
        out.step = self.step;
        self.stage(r, &mut out.stage);
        self.court(r, &mut out.court);
        self.dooms(r, &mut out.doom);
        self.camp(r, &mut out.camp);
        let lit = |p: P| self.visible(p);
        out.casts.clear();
        out.casts.extend(self.house.casts.iter().filter(|c| lit(c.p)).cloned());
        out.splashes.clear();
        out.splashes.extend(self.house.splashes.iter().filter(|c| lit(c.p)));
        out.marks.clear();
        out.wet.clear();
        let marked = if self.house.marks.is_empty() { &[][..] } else { &self.units[..] };
        for u in marked.iter().filter(|u| u.alive() && lit(u.pos)) {
            if let Some(m) = self.house.marks.get(&u.id) {
                out.marks.push((u.pos, u.prev, r.units[u.k].body, r.units[u.k].height * 0.5, m.0))
            }
        }
        for m in &self.house.performers {
            let Some(u) = self.units.iter().find(|u| u.id == m.id && u.alive() && lit(u.pos)) else { continue };
            // The last skill of each is its own. The pincer's is its other claw.
            let own = r.tide.fighter(u.k).and_then(|f| f.skills.iter().rfind(|d| d.key != Move::Left));
            if let Some(d) = own {
                out.wet.push(show::Damp { p: u.pos, prev: u.prev, yaw: u.yaw, id: u.id, key: d.key })
            }
        }
        out.veils.clear();
        for m in self.house.performers.iter().filter(|m| m.veil_end > self.step) {
            let Some(u) = self.units.iter().find(|u| u.id == m.id && u.alive() && lit(u.pos)) else { continue };
            out.veils.push(Dome {
                p: u.pos,
                prev: u.prev,
                share: u.condition.guard / r.tide.veil.hp,
                age: r.tide.veil.lasts - (m.veil_end - self.step) as f32 * DT,
                dents: m.dents.iter().map(|d| (d.0, self.seconds(d.1))).collect(),
            });
        }
    }
}
