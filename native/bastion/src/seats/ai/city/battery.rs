//! Cover threatened gate shoulders first. Keep plants on quieter ground and preserve the city roads.
use super::*;
use crate::{
    deeds::{arcane::Tower, sky::Mech},
    seats::deputy::Plot,
};

pub(super) fn place(v: &View, k: Building, turn: u32, emplace: bool) -> Option<Plot> {
    let d = &v.r.siege.defenses.battery;
    let front = v.front_side();
    let mut checks = v.r.siege.front.candidates;
    let mut legal = |at: P| {
        let size = v.r.buildings[k].dims(false);
        let p = aligned(at, size);
        let plot = Plot { k, p, vertical: false };
        if checks == 0 || !clearing(v, plot, size) {
            return None;
        }
        checks -= 1;
        plot.executable(v.g, v.r).then_some(plot)
    };
    if emplace {
        let sides = priorities(v, k, front);
        for j in 0..d.searches as usize {
            let face = View::SIDES[sides[j / 2 % 4]];
            let step = turn as usize + j / 8;
            let rank = d.ranks[step % d.ranks.len()];
            let lane = d.fire_lanes[(step / d.ranks.len() + step) % d.fire_lanes.len()];
            let flank = if j % 2 == 0 { -lane } else { lane };
            let at = v.home.offset(face.0 * rank + face.1 * flank, face.1 * rank + face.0 * flank);
            if let Some(plot) = legal(at) {
                return Some(plot);
            }
        }
    }
    let mut fallback = None;
    for i in 0..d.looks {
        let n = turn * d.looks + i;
        let r = d.rings[n as usize % d.rings.len()];
        let (sin, cos) = math::sin_cos(n as f32 * d.sweep);
        let at = v.home.offset(cos * r, sin * r);
        if v.side(at) == front {
            continue;
        }
        if let Some(plot) = legal(at) {
            if supports(v, k, plot.p) {
                return Some(plot);
            }
            fallback.get_or_insert(plot);
        }
    }
    fallback
}
// Wide sites can clear trees, but never take the last timber from a working mill.
fn clearing(v: &View, plot: Plot, size: (i32, i32)) -> bool {
    let p = plot.p;
    available(v, p, size, false)
        && v.zones.iter().any(|(q, rr)| q.dist2(p) <= *rr)
        && !footprint(p, size).any(|c| v.g.field.cells[c] != 0 && v.g.field.trees[c].is_none())
        && !cuts_supply(v, plot)
}
fn priorities(v: &View, k: Building, front: usize) -> [usize; 4] {
    let d = &v.r.siege.defenses.battery;
    let mut scores = [0; 4];
    scores[front] = d.priority;
    if let Some(p) = v.danger {
        scores[v.side(p)] += d.pressure;
    }
    for b in &v.sites {
        let score = &mut scores[v.side(b.p)];
        if b.k == Building::GATE {
            *score += d.door;
        }
        if v.r.buildings[b.k].range > 0. {
            *score -= if b.k == k { d.chill } else { 1 };
        }
    }
    let mut sides = [0, 1, 2, 3];
    sides.sort_by_key(|&i| std::cmp::Reverse(scores[i]));
    sides
}
fn supports(v: &View, k: Building, p: P) -> bool {
    let y = &v.r.sky.yard;
    if y.work(k).is_some_and(|w| w.id == Mech::P04) {
        let n = v.r.siege.defenses.rush;
        let nearby = v
            .sites
            .iter()
            .filter(|b| p.dist2(b.p) <= math::square(y.overload.r) && y.work(b.k).is_some_and(|w| w.id.gun()));
        return nearby.take(n).count() == n;
    }
    if let Some(t) = v.r.arcane.tower(k)
        && t.id == Tower::Spring
    {
        let line = &v.r.siege.defenses.spires.line;
        return v.sites.iter().any(|b| line.contains(&b.k) && b.p.dist2(p) <= math::square(t.ground));
    }
    true
}

fn cuts_supply(v: &View, plot: Plot) -> bool {
    let size = v.r.buildings[plot.k].dims(false);
    v.sites.iter().filter(|b| b.k == MILL && !b.trees.is_empty()).any(|b| {
        b.trees.iter().any(|&i| v.g.s.trees[i].stock > 0)
            && b.trees.iter().all(|&i| {
                let t = &v.g.s.trees[i];
                t.stock == 0
                    || ((t.p.0 - plot.p.0).abs() < size.0 as f32 * 0.5
                        && (t.p.1 - plot.p.1).abs() < size.1 as f32 * 0.5)
            })
    })
}
