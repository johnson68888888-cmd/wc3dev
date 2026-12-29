//! Read-only interaction proxy. The same geometry and cost checks run again in the authoritative command.
pub use crate::local::picking::{Capsule, pick_actor};
use crate::math;
use crate::{
    game::Sim,
    model::*,
    research::{Answer, DOCK},
    space::footprint,
    world::{ARENA, Board},
};
use std::sync::Arc;

pub use crate::local::plots::*;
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
