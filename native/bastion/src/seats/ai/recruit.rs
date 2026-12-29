//! Raise the standing reserve and choose counters from the commander's own observations.
use super::*;
mod studies;
use studies::study;

struct Opposition {
    heavy: usize,
    crowd: usize,
    shooters: usize,
    fortified: bool,
}
impl Opposition {
    fn observe(v: &View) -> Self {
        let mut heavy = 0;
        let mut crowd = 0;
        let mut shooters = 0;
        for u in &v.foes {
            let d = &v.r.units[u.k];
            if d.armor >= 3. || u.max >= 400. {
                heavy += 1
            }
            if d.range >= 8. {
                shooters += 1
            }
            if !u.asleep {
                crowd += 1
            }
        }
        let fortified = v.plan.intel.iter().any(|b| b.armed || b.base);
        Self { heavy, crowd, shooters, fortified }
    }
}

pub(super) fn advise(v: &View, p: &mut Proposals) {
    if v.owner.ai.reviewing() {
        return;
    }
    let n = v.count(Building::BARRACKS);
    if n == 0 {
        p.plot(99, Building::BARRACKS);
        return;
    }
    let push = v.pvp() && v.pace.level >= 3;
    let push_on = v.large_muster();
    let goals = v.goals();
    let count = v.men.len();
    barracks(v, p, n, push, push_on);
    let enemy = Opposition::observe(v);
    let need = count < 6 || v.hurt && (!v.pvp() || count < 18);
    let research_requested = !need && study(v, p, &enemy);
    let size = if v.mobilize() {
        v.r.siege.muster.limit
    } else if push_on {
        180
    } else if v.prolonged() {
        130
    } else if v.pvp() {
        90
    } else {
        46
    };
    if v.pop.0 >= v.pop.1 || goals.is_none() && count >= size {
        return;
    }
    let score = urgency(v, need, push, research_requested);
    train(v, p, score, &enemy);
}
fn train(v: &View, p: &mut Proposals, score: u16, enemy: &Opposition) {
    let goals = v.goals();
    let k = trainable(v, if let Some(style) = goals { deputy_unit(v, style) } else { mix(v, enemy) });
    if let Some(style) = goals {
        let reserved = if v.owner.leader.id == 0 && (v.owner.ai.deputy.enabled(Domain::Hero) || v.owner.hero.is_none())
        {
            v.r.units[style.summon].pop
        } else {
            0
        };
        if v.pop.1 - v.pop.0 < v.r.units[k].pop + reserved
            || (if v.full() { v.pop.0 + v.r.units[k].pop > style.population } else { v.pop.0 >= style.soldiers as i32 })
        {
            return;
        }
    }
    for b in &v.sites {
        if b.k == Building::BARRACKS
            && b.ready()
            && b.queue.is_empty()
            && !v.owner.tech.busy(b.id)
            && !v.owner.ai.held(b.id)
        {
            p.offer(score, Order::Train { k, site: b.id });
            if goals.is_some() && !v.full() {
                break;
            }
        }
    }
}
fn barracks(v: &View, p: &mut Proposals, n: usize, push: bool, push_on: bool) {
    let goals = v.goals();
    let limit = if let Some(style) = goals {
        style.barracks
    } else if v.mobilize() {
        v.r.siege.muster.barracks
    } else if push_on {
        10
    } else if v.prolonged() {
        7
    } else if push {
        4
    } else {
        3
    };
    let count = v.men.len();
    if n < limit && count > n * if push { 6 } else { 10 } && v.owner.gold > 200 {
        p.plot(
            if v.relief() {
                v.r.siege.muster.barracks_priority
            } else if push {
                85
            } else {
                65
            },
            Building::BARRACKS,
        )
    }
}
fn deputy_unit(v: &View, style: &crate::seats::deputy::Goals) -> UnitKind {
    let d = &v.r.deputy;
    if v.full() {
        let own = |k| v.g.s.units.iter().filter(|u| u.alive() && u.seat == v.g.s.acting && u.k == k).count();
        let spare = (own(UnitKind::RANGER) + own(UnitKind::SNIPER) + own(UnitKind::PRIEST)).saturating_sub(d.shooters);
        for &(k, n) in &d.company {
            if own(k) * n < spare && trainable(v, k) == k && v.g.affordable(&v.r.units[k]).is_ok() {
                return k;
            }
        }
        if style.id == crate::seats::deputy::Style::Army
            && v.owner.tech.level(CC) >= 2
            && v.number(UnitKind::MORTAR) < style.keep_towers
        {
            return UnitKind::MORTAR;
        }
    }
    style.recruit
}
fn urgency(v: &View, need: bool, push: bool, research_requested: bool) -> u16 {
    let count = v.men.len();
    if need {
        93
    } else if (count < 13 || push && count < 32 && !research_requested) && v.pvp() {
        82
    } else if count < 10 {
        74
    } else if research_requested {
        40
    } else if v.pvp() {
        63
    } else {
        52
    }
}

fn trainable(v: &View, k: UnitKind) -> UnitKind {
    let scarce =
        v.owner.wood < v.r.units[k].wood && v.income[1] < 12 && v.owner.gold >= v.r.units[UnitKind::RANGER].gold * 2;
    if scarce || v.r.units[k].pop + v.pop.0 > v.pop.1 || !v.r.units[k].needs.iter().all(|&k| v.ready(k).is_some()) {
        UnitKind::RANGER
    } else {
        k
    }
}

fn mix(v: &View, enemy: &Opposition) -> UnitKind {
    let Opposition { heavy, crowd, shooters, fortified } = *enemy;
    let n = v.men.len();
    let level = v.pace.level;
    let count = |k| v.number(k);
    if n < 3 || level == 1 && !n.is_multiple_of(3) {
        return UnitKind::RANGER;
    }
    if v.pvp() && level >= 3 && n >= 6 {
        let (siege, marksmen) = battery_mix(v);
        if count(UnitKind::MORTAR) < (n + if fortified { 4 } else { 0 }) / siege {
            return UnitKind::MORTAR;
        }
        if v.ready(Building::TOWER).is_some() && count(UnitKind::SNIPER) < (n + 3) * marksmen / 100 {
            return UnitKind::SNIPER;
        }
    }
    if level >= 3
        && v.ready(Building::TOWER).is_some()
        && count(UnitKind::SNIPER) < (n + 3) / (if level >= 4 { 3 } else { 4 })
    {
        return UnitKind::SNIPER;
    }
    if count(UnitKind::GUARD) < (n + 2) / 6 {
        return UnitKind::GUARD;
    }
    if v.ready(Building::HERO_ALTAR).is_some() && count(UnitKind::PRIEST) < (n + 4) / 10 {
        return UnitKind::PRIEST;
    }
    let screen = if level >= 4 { 5 } else { 7 };
    if level >= 2 && count(UnitKind::MORTAR) < (n + if fortified { 4 } else { 0 }) / screen {
        return UnitKind::MORTAR;
    }
    if level >= 2 && count(UnitKind::SNIPER) < (n + if heavy + shooters > 2 { 5 } else { 0 }) / 5 {
        return UnitKind::SNIPER;
    }
    if crowd > 10 && count(UnitKind::FIREBEARER) < n / 9 {
        return UnitKind::FIREBEARER;
    }
    UnitKind::RANGER
}

fn battery_mix(v: &View) -> (usize, usize) {
    // Long sight and high first-volley damage support a breach. Keep a screen of
    // guards, and enough mortars to break fortifications without outrunning them.
    let mix = v.doctrine();
    // A siege train without its escort gets picked off between volleys.
    // In a drawn-out campaign replace losses on the rifle line first.
    if let Some(e) = v.campaign() {
        e.column[mix]
    } else if v.relief() {
        v.r.siege.muster.relief_mix[mix]
    } else if !v.wave() && v.t >= v.r.siege.muster.breach_after * HZ && v.goals().is_none() {
        v.r.siege.muster.column[mix]
    } else if mix == 1 && v.prolonged() {
        v.r.siege.guard_mix
    } else if v.offensives() >= 4 {
        v.r.siege.artillery[mix]
    } else {
        (if mix == 1 { 4 } else { 6 }, [55, 43, 50][mix])
    }
}
