//! Keep a living champion with the army. Spend points, equipment and potions through normal orders.
use super::budget::Success;
use super::*;
use crate::{
    gear::Action,
    hero::{DAWN, FLARE, NOVA, PIERCE, STOMP},
};
pub(super) fn advise(v: &View, p: &mut Proposals) {
    let h = &v.owner.leader;
    if v.goals().is_none() && v.count(Building::HERO_ALTAR) == 0 {
        p.plot(102, Building::HERO_ALTAR);
        return;
    }
    if h.id == 0 {
        summon(v, p);
        return;
    }
    let Some(u) = v.champion else { return };
    learn(v, p, u);
    supplies(v, p, u);
    if h.busy() {
        return;
    }
    if v.owner.ai.control.as_ref().map_or(u.hp < u.max * 0.35, |d| d.retreat) {
        if v.t >= v.plan.hero_due && u.pos.dist2(v.home) > 36. {
            p.with(
                145,
                Order::Move { units: vec![u.id], p: v.home.offset(0., 4.), kind: Intent::Move, queued: false },
                Success::Recall,
            )
        }
        return;
    }
    if h.storm <= v.t && u.stun <= v.t {
        cast(v, p, u)
    }
    if v.plan.hero_due > v.t || v.goals().is_none() && u.hp < u.max * 0.55 {
        return;
    }
    if let Some(point) = destination(v, u)
        && point.dist2(u.pos) > 36.
        && v.g.s.inside(point)
    {
        p.with(71, Order::Move { units: vec![u.id], p: point, kind: Intent::Assault, queued: false }, Success::Recall)
    }
}
fn summon(v: &View, p: &mut Proposals) {
    if v.goals().is_some() && !v.full() && v.owner.hero.is_none() {
        return;
    }
    if v.count(Building::HERO_ALTAR) == 0 {
        if v.full() {
            p.plot(102, Building::HERO_ALTAR);
        }
        return;
    }
    if v.owner.hero.is_none() && v.owner.ai.control.as_ref().is_some_and(|d| !d.choose) {
        return;
    }
    if let Some(b) = v.ready(Building::HERO_ALTAR)
        && b.queue.is_empty()
    {
        let choice = if let Some(style) = v.goals() {
            style.summon
        } else if v.pvp() && v.pace.level <= 2 {
            UnitKind::IRON_GUARD
        } else {
            HERO
        };
        p.offer(128, Order::Train { k: v.owner.hero.unwrap_or(choice), site: b.id })
    }
}
fn learn(v: &View, p: &mut Proposals, u: &Body) {
    let h = &v.owner.leader;
    let k = u.k.hero_slot();
    if h.points() > 0 {
        let order = if v.goals().is_some() {
            v.r.deputy.hero.plans[k].skills
        } else if u.k == HERO {
            [1, 0, 2, 3]
        } else {
            [0, 1, 3, 2]
        };
        for slot in order {
            if v.r.champion.spells[k * 5 + slot].learn_at.get(h.skills[slot] as usize).is_some_and(|&lv| lv <= h.level)
            {
                p.offer(117, Order::Learn { slot });
                break;
            }
        }
    }
    for (tier, d) in v.r.champion.kinds[k].talents.iter().enumerate() {
        if h.picks[tier].is_none() && d.at <= h.level {
            let pick = if v.goals().is_some() {
                v.r.deputy.hero.plans[k].talents[tier] as usize
            } else {
                usize::from(v.pvp() ^ tier.is_multiple_of(2))
            };
            p.offer(116, Order::Gift { tier, pick });
            break;
        }
    }
}
fn supplies(v: &View, p: &mut Proposals, u: &Body) {
    let kit = &v.owner.kit;
    let d = &v.r.stores;
    if (v.goals().is_none() || v.full()) && v.count(Building::SHOP) == 0 && v.men.len() >= 7 {
        p.plot(60, Building::SHOP)
    }
    let bottle = kit.belt.iter().position(|s| s.is_some_and(|b| d.items[b.item].heal > 0.));
    if let Some(slot) = bottle {
        let item = &d.items[kit.belt[slot].unwrap().item];
        let drink = if v.goals().is_some() { v.r.deputy.hero.drink } else { 0.6 };
        if u.hp < u.max * drink && kit.ready[item.group] <= v.t {
            p.offer(155, Order::Use { slot })
        }
    } else if v.g.s.trading(v.r)
        && let Some(k) = d.items.iter().position(|item| item.heal > 0.)
    {
        p.offer(70, Order::Buy { k })
    }
    let better = kit.slots.iter().enumerate().skip(kit.level.len()).find(|(_, g)| {
        g.as_ref().is_some_and(|new| {
            kit.slots[new.slot(d)]
                .as_ref()
                .is_none_or(|old| (new.q, new.lv, new.aff.len()) > (old.q, old.lv, old.aff.len()) && !old.keep)
        })
    });
    if let Some((slot, _)) = better {
        p.offer(95, Order::Gear { cmd: Action::Equip { slot } })
    } else if kit.drops.iter().any(|x| {
        v.g.s.visible(x.p)
            && x.p.dist2(u.pos) <= math::square(d.loot.area_r)
            && (kit.slots[x.gear.slot(d)].is_none() || kit.slots[kit.level.len()..].iter().any(Option::is_none))
    }) {
        p.offer(86, Order::Gear { cmd: Action::Sweep { min: 0 } })
    }
}
fn destination(v: &View, u: &Body) -> Option<P> {
    if v.goals().is_some() {
        let p = &v.r.deputy.hero;
        if let Some(q) = v.danger
            && q.dist2(v.home) <= math::square(p.threat_r)
        {
            return Some(q);
        }
        let s = &v.g.s;
        let w = s.phase();
        if v.wave() && (s.night(v.r) || w.remaining > 0 || w.next <= v.t + HZ * p.late) {
            let axis = v.front();
            let post = v.home.offset(axis.0 * p.post, axis.1 * p.post);
            return (u.pos.dist2(post) > math::square(p.arrived)).then_some(post);
        }
    }
    if let Some(q) = v.danger {
        return Some(q);
    }
    if matches!(v.plan.task, Task::Advance | Task::Assist | Task::Camp | Task::Capture | Task::Regroup)
        && v.t < v.plan.issued + HZ * 75
        && v.men.len() >= 5
    {
        let close = v.men.iter().filter(|m| m.pos.dist2(u.pos) <= 22. * 22.).count();
        return if close < 2 && u.pos.dist2(v.home) > 400. { Some(v.home) } else { Some(v.plan.point) };
    }
    resupply(v, u)
}
fn resupply(v: &View, u: &Body) -> Option<P> {
    if !v.returning()
        && let Some(x) = v
            .owner
            .kit
            .drops
            .iter()
            .filter(|x| {
                v.g.s.visible(x.p)
                    && !x.lock
                    && if v.goals().is_some() {
                        x.p.dist2(u.pos) <= math::square(v.r.deputy.hero.loot_r)
                    } else {
                        x.p.dist2(v.home) < 25. * 25.
                    }
            })
            .min_by(|a, b| a.p.dist2(u.pos).total_cmp(&b.p.dist2(u.pos)))
    {
        return Some(x.p);
    }
    if let Some(shop) = v.ready(Building::SHOP)
        && !v.g.s.trading(v.r)
        && v.owner.kit.belt.iter().all(Option::is_none)
    {
        return Some(shop.edge(v.r, v.home));
    }
    (u.pos.dist2(v.home) > 196.).then_some(v.home.offset(0., 5.))
}
fn cast(v: &View, p: &mut Proposals, u: &Body) {
    let h = &v.owner.leader;
    let start = u.k.hero_slot() * 5;
    for slot in [4, 1, 0, 2, 3] {
        if h.cooldown[slot] > v.t || h.skills[slot] == 0 {
            continue;
        }
        let key = start + slot;
        let sp = &v.r.champion.spells[key];
        if sp.passive || sp.mana > h.mana {
            continue;
        }
        let rank = sp.ranks[(h.skills[slot] - 1) as usize];
        let radius = if matches!(key, FLARE | NOVA) { rank.range } else { sp.auto.r };
        let (group, mut point) = nearby(v, u, radius);
        let mut need = sp.auto.n.max(1);
        if v.pace.level <= 2 {
            need += 2
        }
        if v.pace.level >= 4 && matches!(key, PIERCE | STOMP | DAWN | FLARE | NOVA) {
            need = need.div_ceil(2)
        }
        if group < need && !(u.hp < u.max * sp.auto.hurt && !sp.point) {
            if !sp.affects_buildings || v.pace.level < 3 {
                continue;
            }
            let Some(site) = v.plan.intel.iter().find(|b| b.seen == v.t && u.pos.dist2(b.p) <= radius * radius) else {
                continue;
            };
            point = Some(site.p);
        }
        if sp.point && point.is_none() {
            continue;
        }
        p.offer(123, Order::Cast { slot, p: point });
        return;
    }
}

fn nearby(v: &View, u: &Body, radius: f32) -> (usize, Option<P>) {
    let mut group = 0;
    let mut point = None;
    let mut best = f32::INFINITY;
    for b in &v.foes {
        let distance = u.pos.dist2(b.pos);
        if distance > radius * radius || b.asleep {
            continue;
        }
        group += 1;
        if distance < best {
            point = Some(b.pos);
            best = distance
        }
    }
    (group, point)
}
