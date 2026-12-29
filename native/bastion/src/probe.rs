//! Read-only interaction proxy. The same geometry and cost checks run again in the authoritative command.
use crate::math;
use crate::{
    game::Sim,
    model::*,
    research::{Answer, DOCK, GATE, STONE, WOOD},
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
    pub own: bool,
    pub visible: bool,
    pub prev: P,
    /// Life left, 0 to 1, and the whole of it.
    pub share: f32,
    pub max: f32,
    /// Struck within the last four seconds.
    pub fresh: bool,
    /// The deputy holds the reins.
    pub auto: bool,
    pub friend: bool,
    pub ring: f32,
    /// Height the ground does not account for: a leap, a lifted slab.
    pub lift: f32,
}
impl Sim {
    pub fn capsule(&self, r: &Rules, u: &Body, ground: f32, visible: bool) -> Capsule {
        let base = ground + self.support(r, u);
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
            own: u.seat == self.s.acting,
            visible,
            base,
            tall: self.unit_height(r, u),
            radius: (r.units[u.k].body * 1.12).max(0.33),
            prev: u.prev,
            share: u.hp / u.max,
            max: u.max,
            fresh: u.hit > 0 && self.s.step - u.hit < 4 * HZ,
            auto: false,
            friend: self.s.friendly(u.seat),
            ring: self.ring(r, u),
            lift: base - ground,
        }
    }
    /// A ring sits close round the feet, whatever size the fighter has grown to.
    fn ring(&self, r: &Rules, u: &Body) -> f32 {
        let d = &r.units[u.k];
        if crate::war::lord(u.k) {
            return d.body * 1.3;
        }
        let size = u.scale * if d.factor > 0. { d.factor } else { 1. };
        if self.s.friendly(u.seat) { (0.5 * size).max(d.body * 1.3) } else { (d.body * 1.7 * size).max(0.42) }
    }
    /// Fighters the deputy commands wear a broken ring until the player gives them an order.
    pub fn mark_deputies(&self, actors: &mut [Capsule]) {
        use crate::seats::Domain;
        let deputy = &self.s.seats[self.s.acting].ai.deputy;
        let (army, hero) = (deputy.enabled(Domain::Army), deputy.enabled(Domain::Hero));
        if !army && !hero {
            return;
        }
        let own = self.manual();
        for u in actors.iter_mut().filter(|u| u.own) {
            u.auto = if is_hero(u.k) { hero } else { army } && !own.contains(&u.id)
        }
    }
}
/// The body a pointer rests on most squarely. `pad` is half the smallest target per metre of distance, so a far
/// fighter stays as easy to hit as a near one. A friend wins a tie.
pub fn pick_actor(units: impl Iterator<Item = Capsule>, eye: Vec3, ray: Vec3, pad: f32, foes: bool) -> i64 {
    let mut best = 1.;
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
        let base = u.base;
        let tall = u.tall;
        let t = ((u.pos.0 - eye.x) * ray.x + (u.pos.1 - eye.z) * ray.z) / horizontal;
        let h = (eye.y + t * ray.y).clamp(base + 0.12, base + tall * 0.92);
        let v = Vec3::new(u.pos.0, h, u.pos.1) - eye;
        let depth = v.dot(ray);
        if depth <= 0. {
            continue;
        }
        let half = u.radius.max(pad * depth);
        let score = (v - ray * depth).length_squared() / (half * half);
        if score < best || score == best && u.ally && pick < 0 {
            best = score;
            pick = if u.ally { u.id as i64 } else { -(u.id as i64) }
        }
    }
    pick
}

/// Longest dragged wall in cells, and longest dragged row of anything else.
const LINE: usize = 200;
const ROW: i32 = 20;
/// One footprint of a placement: its centre and whether it lies along the other axis.
pub type Plot = (P, bool);
/// Footprints between the press and the pointer: walls step cell by cell, anything else stands side by side.
pub fn plots(r: &Rules, k: Building, p: P, q: P, vertical: bool) -> Vec<Plot> {
    let (dx, dz) = (math::round(q.0 - p.0) as i32, math::round(q.1 - p.1) as i32);
    if k == GATE || k == CC || (dx, dz) == (0, 0) {
        return vec![(p, vertical)];
    }
    let (ax, az) = (dx.abs(), dz.abs());
    if !matches!(k, WOOD | STONE) {
        let along = ax >= az;
        let size = r.buildings[k].dims(vertical);
        let (len, side) = if along { (dx, size.0) } else { (dz, size.1) };
        let step = (len.signum() * side) as f32;
        return (0..(len.abs() / side + 1).min(ROW))
            .map(|i| i as f32 * step)
            .map(|d| (if along { p.offset(d, 0.) } else { p.offset(0., d) }, vertical))
            .collect();
    }
    let mut line = vec![(p, false)];
    let (mut ix, mut iz) = (0, 0);
    while (ix < ax || iz < az) && line.len() < LINE {
        let across = iz >= az || ix < ax && (2 * ix + 1) * az < (2 * iz + 1) * ax;
        if across {
            ix += 1
        } else {
            iz += 1
        }
        line.push((p.offset((ix * dx.signum()) as f32, (iz * dz.signum()) as f32), !across));
    }
    line[0].1 = line[1].1;
    line
}
/// What the pointer promises before the press: each footprint with its verdict, and the first reason against one.
#[derive(Default)]
pub struct Verdict {
    pub plots: Vec<(P, bool, bool)>,
    pub reason: &'static str,
}

pub trait Placement {
    fn funds(&self) -> (i32, i32);
    /// Reach of each finished building that claims land.
    fn zones(&self, r: &Rules) -> Vec<(P, f32)>;
    /// The free trees a sawmill here would take: how many and the wood in them.
    fn grove(&self, p: P, r: &Rules) -> (usize, i32);
    /// The cost adds up along the line, as it will when the order runs.
    fn judge(&self, r: &Rules, k: Building, p: P, q: P, vertical: bool) -> Verdict {
        let mut out = Verdict::default();
        if k.index() >= r.buildings.len() {
            return out;
        }
        let d = &r.buildings[k];
        let (mut gold, mut wood) = self.funds();
        for (p, vertical) in plots(r, k, p, q, vertical) {
            let mut verdict = self.test_site(r, k, p, vertical);
            if verdict.is_ok() && (gold < d.gold || wood < d.wood) {
                verdict = Err(if gold < d.gold { "金币不足" } else { "木材不足" })
            }
            if verdict.is_ok() {
                gold -= d.gold;
                wood -= d.wood;
            }
            if let Err(why) = verdict
                && out.reason.is_empty()
            {
                out.reason = why
            }
            out.plots.push((p, verdict.is_ok(), vertical))
        }
        out
    }
    /// The player's own land, one byte a cell of the map.
    fn realm(&self, r: &Rules) -> Vec<u8> {
        let n = self.board().map_or(ARENA, |b| b.n) as i32;
        let mut out = vec![0; (n * n) as usize];
        let half = n as f32 * 0.5;
        for (p, reach) in self.zones(r) {
            let from = |v: f32| (math::floor(v + half - reach) as i32).clamp(0, n);
            let to = |v: f32| (math::ceil(v + half + reach) as i32).clamp(0, n);
            for z in from(p.1)..to(p.1) {
                for x in from(p.0)..to(p.0) {
                    if p.dist2(P(x as f32 + 0.5 - half, z as f32 + 0.5 - half)) <= reach * reach {
                        out[(z * n + x) as usize] = 255
                    }
                }
            }
        }
        out
    }
    fn permit(&self, r: &Rules, k: Building) -> Answer;
    fn owns(&self, p: P, r: &Rules) -> bool;
    fn board(&self) -> Option<&Board>;
    fn blocked(&self, i: usize) -> bool;
    /// Whether nothing but a tree stands on a cell.
    fn wooded(&self, i: usize) -> bool;
    fn live(&self) -> impl Iterator<Item = (P, bool)>;
    fn wood_at(&self, p: P, r: &Rules) -> bool;
    fn wet(&self, p: P) -> bool;
    fn test_site(&self, r: &Rules, k: Building, p: P, vertical: bool) -> Answer {
        if k == CC || k.index() >= r.buildings.len() || r.colony.plot(k).is_some() || r.unsealed.seal.is_lair(k) {
            return Err("无法建造");
        }
        self.permit(r, k)?;
        self.ground_test(r, k, p, vertical, false)
    }
    fn ground_test(&self, r: &Rules, k: Building, p: P, vertical: bool, plan: bool) -> Answer {
        let d = &r.buildings[k];
        let size = d.dims(vertical);
        let (w, h) = (size.0 as f32 * 0.5, size.1 as f32 * 0.5);
        if !p.in_grid(self.board().map_or(ARENA, |b| b.n)) || math::fract(p.0 - w) != 0. || math::fract(p.1 - h) != 0. {
            return Err("请选择地块");
        }
        if !plan && !self.owns(p, r) {
            return Err("不在领地内");
        }
        if footprint(p, size).any(|i| self.blocked(i) && !(r.wide(k) && self.wooded(i))) {
            return Err("被占用");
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
            return Err("有单位挡着");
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
    fn funds(&self) -> (i32, i32) {
        let s = &self.s.seats[self.s.acting];
        (s.gold, s.wood)
    }
    fn zones(&self, r: &Rules) -> Vec<(P, f32)> {
        let own = self.s.sites.iter().filter(|b| b.seat == self.s.acting && b.ready());
        own.map(|b| (b.p, r.preset.zone(self.s.seats[self.s.acting].tech.design(r, b.k).zone))).collect()
    }
    fn grove(&self, p: P, r: &Rules) -> (usize, i32) {
        let trees = self.claims(p, r);
        (trees.len(), trees.iter().map(|&i| self.s.trees[i].stock as i32).sum())
    }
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
    fn wooded(&self, i: usize) -> bool {
        self.field.trees[i].is_some()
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
    trees: Vec<(P, i32)>,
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
        self.cells
            .extend(g.field.cells.iter().zip(&g.field.trees).map(|(v, t)| u8::from(*v != 0) + u8::from(t.is_some())));
        self.trees.clear();
        self.felled.clear();
        for (i, t) in g.s.trees.iter().enumerate() {
            if t.stock == 0 {
                self.felled.push(i as i32);
            } else if !g.s.sites.iter().any(|b| b.trees.contains(&i)) {
                self.trees.push((t.p, t.stock as i32))
            }
        }
    }
}
#[derive(Default)]
pub struct Survey {
    pub(crate) sketch: crate::seats::deputy::Sketch,
    pub actors: Vec<Capsule>,
    pub pads: Vec<crate::local::Pad>,
    pub lots: Arc<Lots>,
    pub board: Option<Arc<Board>>,
    pub heights: Arc<[f32]>,
    permits: Vec<Answer>,
    zones: Vec<(P, f32)>,
    saw: (f32, usize, f32, i32),
    funds: (i32, i32),
    keep: P,
}
impl Survey {
    /// Way a tower of the arcane court would face at `p`.
    pub fn facing(&self, p: P) -> f32 {
        crate::deeds::arcane::faced(self.keep, p)
    }
    pub fn update(&mut self, g: &Sim, r: &Rules, lots: &Arc<Lots>, terrain: &Arc<[f32]>) {
        self.sketch.update(&g.s);
        self.board.clone_from(&g.board);
        self.pads.clear();
        self.pads.extend(crate::local::pads(g, r));
        self.heights.clone_from(terrain);
        self.lots.clone_from(lots);
        self.permits.clear();
        self.permits.extend((0..r.buildings.len()).map(|k| g.permit(r, Building::at(k))));
        self.zones = g.zones(r);
        self.saw = g.s.seats[g.s.acting].tech.design(r, MILL).saw;
        self.keep = g.s.keep_of(g.s.acting);
        self.funds = (g.s.seats[g.s.acting].gold, g.s.seats[g.s.acting].wood)
    }
}
impl Placement for Survey {
    fn funds(&self) -> (i32, i32) {
        self.funds
    }
    fn zones(&self, _: &Rules) -> Vec<(P, f32)> {
        self.zones.clone()
    }
    fn grove(&self, p: P, _: &Rules) -> (usize, i32) {
        let reach = math::square(self.saw.0);
        let mut near: Vec<_> =
            self.lots.trees.iter().map(|&(q, n)| (p.dist2(q), n)).filter(|&(d, _)| d <= reach).collect();
        near.sort_by(|a, b| a.0.total_cmp(&b.0));
        near.truncate(self.saw.1);
        (near.len(), near.iter().map(|v| v.1).sum())
    }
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
    fn wooded(&self, i: usize) -> bool {
        self.lots.cells.get(i) == Some(&2)
    }
    fn live(&self) -> impl Iterator<Item = (P, bool)> {
        self.actors.iter().map(|u| (u.pos, u.ally))
    }
    fn wood_at(&self, p: P, _: &Rules) -> bool {
        self.saw.1 > 0 && self.lots.trees.iter().any(|&(q, _)| p.dist2(q) <= math::square(self.saw.0))
    }
    fn wet(&self, p: P) -> bool {
        crate::world::wet(self.board(), &self.heights, p)
    }
}
