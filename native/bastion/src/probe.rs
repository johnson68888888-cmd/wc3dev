//! Read-only interaction proxy. The same geometry and cost checks run again in the authoritative command.
use crate::math;
use crate::{
    game::Sim,
    model::*,
    research::{Answer, DOCK},
    space::footprint,
    world::{ARENA, Board},
};
use glam::Vec3;
use std::sync::Arc;
#[derive(Clone, Copy)]
pub struct Capsule {
    pub id: u32,
    pub k: UnitKind,
    pub idle: bool,
    pub hostile: bool,
    pub pos: P,
    pub base: f32,
    pub tall: f32,
    pub radius: f32,
    pub ally: bool,
    pub visible: bool,
}
impl Sim {
    pub fn capsule(&self, r: &Rules, u: &Body, base: f32, visible: bool) -> Capsule {
        Capsule {
            id: u.id,
            k: u.k,
            idle: self.s.controls(u.seat)
                && !u.hero()
                && !u.hold
                && u.goal.is_none()
                && !self.s.tactics.active(u.id)
                && u.cool <= self.s.step + 3,
            hostile: self.s.enemy(u.seat),
            pos: u.pos,
            ally: self.s.controls(u.seat),
            visible,
            base,
            tall: self.unit_height(r, u),
            radius: (r.units[u.k].body * 1.12).max(0.33),
        }
    }
}
pub fn pick_actor(units: impl Iterator<Item = Capsule>, eye: Vec3, ray: Vec3, pad: f32, foes: bool) -> i64 {
    let mut best = f32::INFINITY;
    let mut pick = 0;
    if !eye.is_finite() || !ray.is_finite() || ray.y >= -0.01 {
        return 0;
    }
    let ground = eye + ray * (-eye.y / ray.y);
    let ray = ray / math::sqrt(ray.length_squared());
    let horizontal = (ray.x * ray.x + ray.z * ray.z).max(0.000001);
    for u in units {
        if !u.visible || foes && !u.hostile || u.pos.dist2(P(ground.x, ground.z)) > 48. * 48. {
            continue;
        }
        let half = u.radius + pad.clamp(0., 1.);
        let base = u.base;
        let tall = u.tall;
        let t = ((u.pos.0 - eye.x) * ray.x + (u.pos.1 - eye.z) * ray.z) / horizontal;
        let h = (eye.y + t * ray.y).clamp(base + 0.12, base + tall * 0.92);
        let v = Vec3::new(u.pos.0, h, u.pos.1) - eye;
        let depth = v.dot(ray);
        if depth <= 0. {
            continue;
        }
        let dist = (v - ray * depth).length_squared();
        if dist > half * half {
            continue;
        }
        let score = depth - math::sqrt((half * half - dist).max(0.)) + dist / (half * half);
        if score < best {
            best = score;
            pick = if u.ally { u.id as i64 } else { -(u.id as i64) }
        }
    }
    pick
}

pub trait Placement {
    fn permit(&self, r: &Rules, k: Building) -> Answer;
    fn owns(&self, p: P, r: &Rules) -> bool;
    fn board(&self) -> Option<&Board>;
    fn blocked(&self, i: usize) -> bool;
    fn live(&self) -> impl Iterator<Item = (P, bool)>;
    fn wood_at(&self, p: P, r: &Rules) -> bool;
    fn wet(&self, p: P) -> bool;
    fn test_site(&self, r: &Rules, k: Building, p: P, vertical: bool) -> Answer {
        if k == CC || k.index() >= r.buildings.len() {
            return Err("无法建造");
        }
        let d = &r.buildings[k];
        self.permit(r, k)?;
        let size = d.dims(vertical);
        let (w, h) = (size.0 as f32 * 0.5, size.1 as f32 * 0.5);
        if !p.in_grid(self.board().map_or(ARENA, |b| b.n)) || math::fract(p.0 - w) != 0. || math::fract(p.1 - h) != 0. {
            return Err("请选择地块");
        }
        if !self.owns(p, r) {
            return Err("超出领地范围");
        }
        if footprint(p, size).any(|i| self.blocked(i)) {
            return Err("地块已被占用");
        }
        if let Some(board) = self.board()
            && footprint(p, size).any(|i| !board.buildable(i, board.sample(p)))
        {
            return Err("需要平整且未预留的地块");
        }
        if self.live().any(|(q, ally)| {
            let clear = if ally { 0. } else { r.build.zombie_clear };
            (q.0 - p.0).abs() < w + clear && (q.1 - p.1).abs() < h + clear
        }) {
            return Err("地块上有单位");
        }
        if k == MILL && !self.wood_at(p, r) {
            return Err("附近没有可采伐的树木");
        }
        if k == DOCK && !(-4..=4).any(|x| (-4..=4).any(|z| self.wet(p.offset(x as f32, z as f32)))) {
            return Err("请靠近水域建造");
        }
        Ok(())
    }
}
impl Placement for Sim {
    fn permit(&self, r: &Rules, k: Building) -> Answer {
        self.s.contract_building(r, k)?;
        self.affordable(&r.buildings[k])
    }
    fn owns(&self, p: P, r: &Rules) -> bool {
        self.s.sites.iter().any(|b| {
            b.seat == self.s.acting
                && b.ready()
                && p.dist2(b.p) <= r.preset.zone(self.s.seats[self.s.acting].tech.design(r, b.k).zone)
        })
    }
    fn board(&self) -> Option<&Board> {
        self.board.as_deref()
    }
    fn blocked(&self, i: usize) -> bool {
        self.field.cells[i] != 0
    }
    fn live(&self) -> impl Iterator<Item = (P, bool)> {
        self.s.units.iter().filter(|u| u.alive()).map(|u| (u.pos, self.s.controls(u.seat)))
    }
    fn wood_at(&self, p: P, r: &Rules) -> bool {
        !self.claims(p, r).is_empty()
    }
    fn wet(&self, p: P) -> bool {
        self.water(p)
    }
}
#[derive(Default)]
pub struct Lots {
    revision: u64,
    cells: Vec<u8>,
    trees: Vec<P>,
    pub felled: Vec<i32>,
}
impl Lots {
    pub fn update(shared: &mut Arc<Self>, g: &Sim, reset: bool) {
        if !reset && shared.revision == g.field.revision {
            return;
        }
        let out = Arc::get_mut(shared);
        if let Some(out) = out {
            out.rebuild(g)
        } else {
            let mut fresh = Self::default();
            fresh.rebuild(g);
            *shared = Arc::new(fresh)
        }
    }
    fn rebuild(&mut self, g: &Sim) {
        self.revision = g.field.revision;
        self.cells.clear();
        self.cells.extend(g.field.cells.iter().map(|v| u8::from(*v != 0)));
        self.trees.clear();
        self.felled.clear();
        for (i, t) in g.s.trees.iter().enumerate() {
            if t.stock == 0 {
                self.felled.push(i as i32);
            } else if !g.s.sites.iter().any(|b| b.trees.contains(&i)) {
                self.trees.push(t.p)
            }
        }
    }
}
#[derive(Default)]
pub struct Survey {
    pub actors: Vec<Capsule>,
    pub pads: Vec<crate::local::Pad>,
    pub lots: Arc<Lots>,
    pub board: Option<Arc<Board>>,
    pub heights: Arc<[f32]>,
    permits: Vec<Answer>,
    zones: Vec<(P, f32)>,
    saw: (f32, usize),
}
impl Survey {
    pub fn update(&mut self, g: &Sim, r: &Rules, lots: &Arc<Lots>, terrain: &Arc<[f32]>) {
        self.board.clone_from(&g.board);
        self.pads.clear();
        self.pads.extend(crate::local::pads(&g.s, r));
        self.heights.clone_from(terrain);
        self.lots.clone_from(lots);
        self.permits.clear();
        self.permits.extend((0..r.buildings.len()).map(|k| g.permit(r, Building::at(k))));
        self.zones.clear();
        self.zones.extend(
            g.s.sites
                .iter()
                .filter(|b| b.seat == g.s.acting && b.ready())
                .map(|b| (b.p, r.preset.zone(g.s.seats[g.s.acting].tech.design(r, b.k).zone))),
        );
        let (radius, limit, _, _) = g.s.seats[g.s.acting].tech.design(r, MILL).saw;
        self.saw = (math::square(radius), limit)
    }
}
impl Placement for Survey {
    fn permit(&self, _: &Rules, k: Building) -> Answer {
        self.permits.get(k.index()).copied().unwrap_or(Err("无法建造"))
    }
    fn owns(&self, p: P, _: &Rules) -> bool {
        self.zones.iter().any(|&(q, d)| p.dist2(q) <= d)
    }
    fn board(&self) -> Option<&Board> {
        self.board.as_deref()
    }
    fn blocked(&self, i: usize) -> bool {
        self.lots.cells.get(i) != Some(&0)
    }
    fn live(&self) -> impl Iterator<Item = (P, bool)> {
        self.actors.iter().map(|u| (u.pos, u.ally))
    }
    fn wood_at(&self, p: P, _: &Rules) -> bool {
        self.saw.1 > 0 && self.lots.trees.iter().any(|&q| p.dist2(q) <= self.saw.0)
    }
    fn wet(&self, p: P) -> bool {
        crate::world::wet(self.board(), &self.heights, p)
    }
}
