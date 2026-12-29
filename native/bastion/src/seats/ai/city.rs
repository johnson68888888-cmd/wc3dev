//! Reserve a cross of roads through each allied town. A one-cell apron around new sites
//! and the two open ends of a wall keep pre-existing paths connected.
use super::*;
mod battery;
mod forward;
pub(super) mod works;
use crate::{
    research::{TOWER, WOOD},
    space::footprint,
};
#[cfg(test)]
pub(super) use forward::extension;
pub(super) fn repair(v: &View, p: &mut Proposals, base: u16, other: u16) {
    let repair = if let Some(d) = &v.owner.ai.control {
        if matches!(d.phase, 1 | 2) { 1. } else { v.r.deputy.repair_below }
    } else {
        0.88
    };
    if let Some(b) = v
        .sites
        .iter()
        .filter(|b| {
            b.ready() && b.repair.is_none() && !v.owner.ai.held(b.id) && b.hp < b.max_hp(v.r, &v.owner.tech) * repair
        })
        .min_by_key(|b| (b.k != CC, !b.defensive(v.r), b.id))
    {
        p.offer(if b.k == CC { base } else { other }, Order::Repair { site: b.id, all: false });
    }
}
pub(super) fn advise(v: &View, p: &mut Proposals) {
    let n = v.count(TOWER);
    let goals = v.goals();
    repair(v, p, 160, 72);
    if v.draft(p) || v.owner.ai.control.as_ref().is_some_and(|d| d.graded && d.level < 3) {
        return;
    }
    works::advise(v, p);
    if let Some(cmd) = forward::siege_line(v) {
        p.offer(v.r.siege.front.priority, cmd);
    }
    if n < goals.map_or(if v.wave() { 9 } else { 4 }, |d| d.towers) {
        p.plot(
            if v.danger.is_some() && n < goals.map_or(3, |d| d.opening_towers) {
                126
            } else if n < goals.map_or(1, |d| d.keep_towers) {
                96
            } else if v.wave() && n < 4 {
                84
            } else {
                54
            },
            TOWER,
        );
    }
    if v.ready(Building::BARRACKS).is_some() && n > 0 {
        support(v, p, n);
    }
}
fn support(v: &View, p: &mut Proposals, n: usize) {
    let goals = v.goals();
    let artillery = v.count(Building::BALLISTA) + v.count(Building::CATAPULT);
    if artillery < if v.wave() { 7 } else { 2 } {
        let siege = if v.count(Building::CATAPULT) < v.count(Building::BALLISTA) {
            Building::CATAPULT
        } else {
            Building::BALLISTA
        };
        p.plot(if v.wave() && artillery < 2 && n >= 3 { 78 } else { 48 }, siege);
    }
    if v.count(Building::FROST) < 2 && artillery >= 2 {
        p.plot(46, Building::FROST)
    }
    if n >= 3 && v.count(Building::WELL) == 0 && v.hurt {
        p.plot(58, Building::WELL)
    }
    if n >= 2
        && v.count(WOOD) < goals.map_or(if v.wave() { 32 } else { 12 }, |d| d.walls)
        && v.owner.wood >= 45
        && let Some(cmd) = wall(v)
    {
        p.offer(if v.hurt { 74 } else { 58 }, cmd);
    }
}
fn facing(v: &View, k: Building) -> P {
    let f = v.front();
    if v.danger.is_some() && v.count(k) < 2 {
        return f;
    }
    match v.count(k) % 4 {
        1 => P(-f.1, f.0),
        2 => P(f.1, -f.0),
        3 => P(-f.0, -f.1),
        _ => f,
    }
}
fn road(v: &View, q: P, w: i32, h: i32) -> bool {
    v.roads.iter().any(|p| {
        let x = (q.0 - p.0).abs() - w as f32 * 0.5;
        let z = (q.1 - p.1).abs() - h as f32 * 0.5;
        x.max(z) < 22. && x.min(z) < 1.5
    })
}
fn vacant(v: &View, p: P, size: (i32, i32)) -> bool {
    available(v, p, size, true)
}
fn available(v: &View, p: P, size: (i32, i32), apron: bool) -> bool {
    if !v.g.s.inside(p) || !v.g.s.visible(p) || road(v, p, size.0, size.1) || v.owner.ai.reserved(v.r, p, size) {
        return false;
    }
    let pad = (size.0 + 2, size.1 + 2);
    if apron && footprint(p, pad).any(|c| !v.g.s.visible(P::center(c)) || v.g.field.cells[c] != 0) {
        return false;
    }
    if footprint(p, size).any(|c| v.plan.plots.iter().any(|&(_, plot)| plot == c)) {
        return false;
    }
    if let Some(board) = v.g.board.as_ref() {
        let height = board.sample(p);
        if footprint(p, size).any(|c| !board.buildable(c, height)) {
            return false;
        }
    }
    true
}
fn timber(v: &View, p: P) -> i32 {
    let (r, cap, _, _) = v.owner.tech.design(v.r, MILL).saw;
    let mut n = 0;
    let side = (r as i32) * 2 + 1;
    for c in footprint(p, (side, side)) {
        let Some(i) = v.g.field.trees[c] else { continue };
        let t = v.g.s.trees[i].p;
        if t.dist2(p) <= r * r && v.g.s.visible(t) && !v.sites.iter().any(|b| b.trees.contains(&i)) {
            n += 1;
            if n == cap as i32 {
                break;
            }
        }
    }
    n
}
fn district(v: &View, i: u32) -> Option<(f32, f32, bool)> {
    // The inner blocks use a four-metre grid for three-metre homes and mills.
    // Keep a one-metre path between blocks, then try fringe sites near existing buildings.
    let j = (i * 313 + v.plan.turns * 43) % 1681;
    let grid = i < 48 && v.pvp();
    let (x, z) = if grid {
        let slot = (i * 29 + v.plan.turns * 17) % 100;
        let axis = |a: u32| if a < 5 { -5. - 4. * a as f32 } else { 5. + 4. * (a - 5) as f32 };
        (axis(slot % 10), axis(slot / 10))
    } else if i < 48 {
        return None;
    } else if v.pvp() && i >= 160 {
        let b = v.sites[(j as usize) % v.sites.len()].p;
        let dx = ((i / 4) % 3) as f32 - 1.;
        let dz = ((i / 8) % 3) as f32 - 1.;
        (math::round(b.0 - v.home.0) + dx * 5., math::round(b.1 - v.home.1) + dz * 5.)
    } else {
        let j = if v.pvp() { j } else { ((i - 48) * 313 + v.plan.turns * 43) % 1681 };
        ((j % 41) as f32 - 20., (j / 41) as f32 - 20.)
    };
    Some((x, z, grid))
}
fn exposure(v: &View, k: Building, face: P, x: f32, z: f32, dist: f32) -> f32 {
    let d = &v.r.buildings[k];
    let front = (x * face.0 + z * face.1) / dist;
    if d.damage > 0. {
        -front * 8.
    } else if k == Building::SHOP {
        -z * 0.32
    } else {
        front * 3.
    }
}
pub(super) fn lot(v: &View, k: Building) -> Option<P> {
    let d = &v.r.buildings[k];
    let size = d.dims(false);
    let face = facing(v, k);
    let aim = distance(v, k);
    let offset = |w: i32| if w % 2 == 0 { -0.5 } else { 0. };
    let mut sites = [(0f32, P::default()); 18];
    let mut count = 0;
    let mut saws = 0;
    let radius = math::sqrt(v.r.preset.zone(v.owner.tech.design(v.r, CC).zone));
    for i in 0..208 {
        let Some((x, z, grid)) = district(v, i) else { continue };
        let dist = math::hypot(x, z);
        if dist > radius
            && (!v.pvp() || dist > 35. || !v.zones.iter().any(|(p, rr)| p.dist2(v.home.offset(x, z)) <= *rr))
            || dist < 5.
            || k == MILL && dist < 9.
        {
            continue;
        }
        let p = v.home.offset(x + offset(size.0), z + offset(size.1));
        if !vacant(v, p, size) {
            continue;
        }
        let mut rank = (dist - aim).abs() - if grid { 10. } else { 0. };
        if k == MILL {
            saws += 1;
            let n = timber(v, p);
            if n < 4 {
                if saws >= 12 {
                    break;
                }
                continue;
            }
            rank -= n as f32 * 1.5;
        } else {
            rank += exposure(v, k, face, x, z, dist);
        }
        sites[count] = (rank, p);
        count += 1;
        if count == sites.len() || saws >= 12 {
            break;
        }
    }
    best_plot(v, k, &mut sites[..count])
}
fn best_plot(v: &View, k: Building, sites: &mut [(f32, P)]) -> Option<P> {
    sites.sort_by(|a, b| a.0.total_cmp(&b.0));
    sites
        .iter()
        .take(3)
        .find(|(_, p)| v.g.placement(v.r, k, *p, false).is_ok())
        .map(|p| p.1)
        .or_else(|| forward::extension(v, k))
}
fn wall(v: &View) -> Option<Order> {
    let f = v.front();
    let size = if v.owner.wood >= 65 { 4 } else { 2 };
    for face in [f, P(-f.1, f.0), P(f.1, -f.0), P(-f.0, -f.1)] {
        for sign in [1., -1.] {
            let dir = P(face.1 * sign, face.0 * sign);
            for length in [12., 10., 15.] {
                let center = v.home.offset(face.0 * length, face.1 * length);
                let at = |i: i32| center.offset(dir.0 * i as f32, dir.1 * i as f32);
                let middle = at(3).offset(dir.0 * (size as f32 - 1.) * 0.5, dir.1 * (size as f32 - 1.) * 0.5);
                let dim = if dir.0 != 0. { (size, 1) } else { (1, size) };
                if !vacant(v, middle, dim) {
                    continue;
                }
                if v.g.placement(v.r, WOOD, at(3), false).is_ok() {
                    return Some(Order::Rampart { k: WOOD, p: at(3), q: at(2 + size), gaps: false });
                }
            }
        }
    }
    None
}

fn aligned(at: P, size: (i32, i32)) -> P {
    let snap = |x: f32, n: i32| if n % 2 == 0 { math::round(x) } else { math::floor(x) + 0.5 };
    P(snap(at.0, size.0), snap(at.1, size.1))
}
fn distance(v: &View, k: Building) -> f32 {
    match k {
        MILL => 18.,
        Building::SHOP => 6.,
        Building::BARRACKS | Building::HERO_ALTAR => 8.,
        _ if v.r.buildings[k].damage > 0. => 8.,
        _ => 14.,
    }
}
