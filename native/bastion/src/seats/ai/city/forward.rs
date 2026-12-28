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
