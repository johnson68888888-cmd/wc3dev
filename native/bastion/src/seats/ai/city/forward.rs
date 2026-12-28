//! Extend the supply line from completed, claimed plots towards a previously sighted enemy keep.
//! Use the same terrain, visibility and placement checks as a player. Never look up an unseen enemy.
use super::*;

pub(super) fn siege_line(v: &View) -> Option<Order> {
    let rule = &v.r.siege.front;
    if !v.pvp()
        || v.wave()
        || v.pace.level < 3
        || v.t < HZ * rule.after
        || v.men.len() < rule.force
        || v.owner.wood < rule.reserve
        || v.danger.is_some()
    {
        return None;
    }
    let target = v.objective().filter(|b| b.base)?.p;
    let distance = |p: P| p.dist2(target);
    if v.count(Building::CATAPULT) >= rule.batteries
        || v.ready(Building::BARRACKS).is_none()
        || v.sites.iter().any(|b| !b.ready() && matches!(b.k, Building::CATAPULT | Building::HOUSE))
    {
        return None;
    }
    let mut fronts = v.zones.iter().filter(|(_, zone)| *zone > math::square(rule.min_zone)).collect::<Vec<_>>();
    fronts.sort_by(|a, b| distance(a.0).total_cmp(&distance(b.0)));
    let &(front, _) = *fronts.first()?;
    // In the hinterland housing pays for the next battery. Close to the enemy only extend with artillery.
    let k = if distance(front) > math::square(rule.approach) && !v.count(Building::HOUSE).is_multiple_of(rule.interval)
    {
        Building::HOUSE
    } else {
        Building::CATAPULT
    };
    let def = &v.r.buildings[k];
    if v.owner.gold < def.gold || v.owner.wood < def.wood {
        return None;
    }
    let mut options = Vec::new();
    let snap = |x: f32, n: i32| if n % 2 == 0 { math::round(x) } else { math::floor(x) + 0.5 };
    for &(p, zone) in fronts.into_iter().take(rule.posts) {
        for q in 0..rule.samples {
            let angle = p.aim(target) + ((q + v.plan.turns) % rule.samples) as f32 * rule.sweep - rule.span;
            let at = p.along(angle, math::sqrt(zone).min(rule.advance) - rule.margin);
            let at = P(snap(at.0, def.width), snap(at.1, def.depth));
            if distance(at) > distance(front) + math::square(rule.search)
                || distance(at) < math::square(rule.spacing)
                || !vacant(v, at, def.dims(false))
            {
                continue;
            }
            options.push((distance(at), at));
        }
    }
    options.sort_by(|a, b| a.0.total_cmp(&b.0));
    let (_, p) = options.into_iter().take(rule.candidates).find(|&(_, p)| v.g.placement(v.r, k, p, false).is_ok())?;
    Some(Order::Build { k, p, vertical: false })
}

// The old inner blocks run out of contiguous space for barracks on a broken plateau.
// Walk from *completed* claimed plots, biasing fresh quarters towards the front and
// housing away from it. Visibility, the road apron and construction cost still apply.
pub(in super::super) fn extension(v: &View, k: Building) -> Option<P> {
    let war = &v.r.siege.muster;
    if !(matches!(k, Building::BARRACKS | Building::HOUSE)
        && v.goals().is_none()
        && v.mobilize()
        && v.t >= war.expand_after * HZ
        && v.danger.is_none()
        && !v.zones.is_empty()
        && v.count(Building::BARRACKS) >= war.depots)
    {
        return None;
    }
    let def = &v.r.buildings[k];
    let front = v.objective().filter(|b| b.base)?.p;
    let rule = &v.r.siege.front;
    let size = def.dims(false);
    let snap = |x: f32, n: i32| if n % 2 == 0 { math::round(x) } else { math::floor(x) + 0.5 };
    let mut picks = Vec::new();
    let from = if k == Building::BARRACKS { front } else { v.home };
    let mut sector = v
        .zones
        .iter()
        .filter(|(p, zone)| *zone > math::square(rule.min_zone) && p.dist2(v.home) <= math::square(war.outskirts))
        .collect::<Vec<_>>();
    sector.sort_by(|a, b| a.0.dist2(from).total_cmp(&b.0.dist2(from)));
    for &(anchor, range) in sector.into_iter().take(rule.posts) {
        let heading = if k == Building::BARRACKS { anchor.aim(front) } else { front.aim(anchor) };
        for i in 0..rule.samples {
            let a = heading + ((i + v.plan.turns) % rule.samples) as f32 * rule.sweep - rule.span;
            let at = anchor.along(a, math::sqrt(range).min(rule.advance) - rule.margin);
            let at = P(snap(at.0, size.0), snap(at.1, size.1));
            if at.dist2(front) < math::square(rule.approach)
                || at.dist2(v.home) > math::square(war.outskirts)
                || !vacant(v, at, size)
            {
                continue;
            }
            picks.push((at.dist2(from), at));
            if picks.len() >= rule.candidates {
                break;
            }
        }
        if picks.len() >= rule.candidates {
            break;
        }
    }
    picks.sort_by(|a, b| a.0.total_cmp(&b.0));
    picks.into_iter().find(|(_, p)| v.g.placement(v.r, k, *p, false).is_ok()).map(|(_, p)| p)
}
