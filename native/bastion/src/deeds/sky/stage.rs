//! Forge poses, projectile rows and effect cues.
use super::*;
/// What the picture needs of one machine at one step.
#[derive(Clone, Copy)]
pub struct Stance {
    pub id: u32,
    pub k: UnitKind,
    pub p: P,
    pub prev: P,
    pub yaw: f32,
    pub act: Option<Feat>,
    pub t: f32,
    pub charge: u32,
    pub full: bool,
    pub focus: P,
    pub walks: bool,
    /// The same row the picture of the body is drawn from, pose and motion included.
    pub row: [f32; 16],
    /// Where the blow under way is meant to land.
    pub aim: P,
    /// Seconds since it fell, below 0 while it lives.
    pub fell: f32,
}
#[derive(Clone, Default)]
pub struct Stage {
    pub stances: Vec<Stance>,
    pub notes: Vec<Note>,
    pub shots: Vec<Shot>,
    /// Machine buildings in sight, and the lines of current between their pylons.
    pub plants: Vec<Plant>,
    pub fences: Vec<(P, P)>,
    /// Bodies an omen hangs over: x, height above the ground, z.
    pub bodies: BTreeMap<u32, [f32; 3]>,
}
impl Stage {
    pub fn quiet(&self) -> bool {
        self.stances.is_empty() && self.notes.is_empty() && self.shots.is_empty() && self.plants.is_empty()
    }
    pub fn place(&self, id: u32) -> Option<[f32; 3]> {
        self.bodies.get(&id).copied()
    }
}
impl State {
    fn engine_for(&self, id: u32) -> Option<&Engine> {
        let engines = &self.war_of_forge.engines;
        place(engines, id, |e| e.id).map(|i| &engines[i])
    }
    pub fn engine_pose(&self, r: &Rules, u: &Body) -> Option<(f32, f32)> {
        let e = self.engine_for(u.id)?;
        let c = r.sky.machine(u.k)?.clip(e.act?);
        let at = |t: f32| c.base + (c.frames - 1.) * (t / c.seconds).clamp(0., 1.);
        Some((at(e.t), at(e.t) - at(e.was.min(e.t))))
    }
    pub fn stage(&self, r: &Rules, out: &mut Stage) {
        let w = &self.war_of_forge;
        let lit = |p: P| self.visible(p);
        out.notes.clear();
        out.notes.extend(w.notes.iter().filter(|n| lit(n.p)).cloned());
        out.shots.clear();
        out.shots.extend(w.shots.iter().filter(|s| lit(P(s.p[0], s.p[2]))).cloned());
        out.plants.clear();
        out.plants.extend(w.plants.iter().filter(|w| lit(w.p)).cloned());
        out.fences = if w.plants.is_empty() { vec![] } else { self.fences(r) };
        out.fences.retain(|l| lit(l.0) || lit(l.1));
        out.bodies.clear();
        for n in &out.notes {
            let id = match n.kind {
                Omen::Seal => n.path[1],
                Omen::Verdict => n.path[8],
                _ => continue,
            } as u32;
            if let Some(u) = self.live_body(id) {
                out.bodies.insert(id, [u.pos.0, r.units[u.k].height * 0.5, u.pos.1]);
            }
        }
        out.stances.clear();
        for u in self.units.iter().filter(|u| r.sky.machine(u.k).is_some() && lit(u.pos)) {
            let e = self.engine_for(u.id);
            out.stances.push(Stance {
                id: u.id,
                k: u.k,
                p: u.pos,
                prev: u.prev,
                yaw: u.yaw,
                act: e.and_then(|e| e.act),
                t: e.map_or(0., |e| e.t),
                charge: e.map_or(0, |e| e.charge),
                full: e.is_some_and(|e| e.full),
                focus: e.map_or(u.pos, |e| e.focus),
                row: [0.; 16],
                aim: e.map_or(u.pos, |e| e.aim),
                walks: u.prev.dist2(u.pos) > 0.0001,
                fell: if u.alive() { -1. } else { u.age as f32 * DT },
            })
        }
    }
}
