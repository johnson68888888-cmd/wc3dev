//! The first two grades maintain existing buildings without choosing a city's layout.
use super::*;
pub(super) fn advise(v: &View, p: &mut Proposals) {
    let d = v.owner.ai.control.as_ref().unwrap();
    let profile = &v.r.deputy;
    if d.level == 1 {
        let below = if matches!(d.phase, 1 | 2) { 1. } else { profile.repair_below };
        if let Some(b) = v
            .sites
            .iter()
            .filter(|b| {
                b.ready() && b.repair.is_none() && !v.owner.ai.held(b.id) && b.hp < b.max_hp(v.r, &v.owner.tech) * below
            })
            .min_by_key(|b| (b.k != CC, !b.defensive(v.r), b.id))
        {
            p.offer(120, Order::Repair { site: b.id, all: false })
        }
    }
    if d.phase >= 2 {
        return;
    }
    for &(t, plan) in &d.ruins {
        if v.t < t + profile.rebuild_delay * HZ {
            continue;
        }
        let k = plan.k;
        if d.phase == 1
            && !matches!(
                k,
                Building::WOOD
                    | Building::STONE
                    | Building::GATE
                    | Building::TOWER
                    | Building::CATAPULT
                    | Building::BALLISTA
            )
        {
            continue;
        }
        if plan.executable(v.g, v.r) {
            p.offer(104, plan.order());
            break;
        }
    }
    if d.phase == 0
        && d.level < 3
        && v.pop.1 - v.pop.0 < profile.pop_slack
        && v.sites.iter().any(|b| !b.queue.is_empty())
        && !v.sites.iter().any(|b| b.k == Building::HOUSE && !b.ready())
    {
        if d.level == 1 {
            if let Some(at) = cottage(v) {
                p.offer(95, Order::Build { k: Building::HOUSE, p: at, vertical: false })
            }
        } else {
            p.plot(95, Building::HOUSE)
        }
    }
}
fn cottage(v: &View) -> Option<P> {
    let p = &v.r.deputy;
    let center = v.ready(Building::HOUSE).map_or(v.home, |b| b.p);
    let size = v.r.buildings[Building::HOUSE].dims(false);
    let mut tries = 0;
    for reach in (p.house_step..=p.house_reach).step_by(p.house_step as usize) {
        for i in (-reach..reach).step_by(p.house_step as usize) {
            for (dx, dz) in [(i, -reach), (reach, i), (-i, reach), (-reach, -i)] {
                if tries == p.house_tries {
                    return None;
                }
                tries += 1;
                let snap = |v: f32, n: i32| math::floor(v) + (n % 2) as f32 * 0.5;
                let q = P(snap(center.0 + dx as f32, size.0), snap(center.1 + dz as f32, size.1));
                if !v.owner.ai.reserved(v.r, q, size) && v.g.placement(v.r, Building::HOUSE, q, false).is_ok() {
                    return Some(q);
                }
            }
        }
    }
    None
}
