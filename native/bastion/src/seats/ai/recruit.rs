//! A standing reserve, then a counter mix derived from actual sightings.
use super::*;
use crate::research::{self, ALCHEMY, ARMOR, BARB, BEACON, FORT, PIERCE, SHIELD, WEAPON};
pub(super) fn advise(v: &View, p: &mut Proposals) {
    let n = v.count(Building::BARRACKS);
    if n == 0 {
        p.plot(99, Building::BARRACKS);
        return;
    }
    if n < 3 && v.men.len() > 10 * n && v.owner.gold > 260 {
        p.plot(65, Building::BARRACKS)
    }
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
    let need = v.men.len() < 6 || v.hurt;
    let mut research_requested = false;
    if v.men.len() >= 6 && !v.hurt {
        let want = if v.wave() && !v.owner.tech.active(BEACON) {
            BEACON
        } else if v.pvp() && v.owner.tech.levels[WEAPON] < 2 {
            WEAPON
        } else if fortified && !v.owner.tech.active(PIERCE) {
            PIERCE
        } else if v.number(UnitKind::MORTAR) >= 2 && !v.owner.tech.active(ALCHEMY) {
            ALCHEMY
        } else if v.number(UnitKind::GUARD) >= 3 && !v.owner.tech.active(SHIELD) {
            SHIELD
        } else if !v.owner.tech.active(BARB) {
            BARB
        } else {
            WEAPON
        };
        research_requested = study(v, p, want, fortified, shooters > 1);
    }
    if v.pop.0 >= v.pop.1 {
        return;
    }
    let count = v.men.len();
    for b in &v.sites {
        if b.k != Building::BARRACKS || !b.ready() || !b.queue.is_empty() || v.owner.tech.busy(b.id) {
            continue;
        }
        let k = mix(v, heavy, crowd, shooters, fortified);
        let scarce = v.owner.wood < v.r.units[k].wood
            && v.income[1] < 12
            && v.owner.gold >= v.r.units[UnitKind::RANGER].gold * 2;
        let k = if scarce
            || v.r.units[k].pop + v.pop.0 > v.pop.1
            || !v.r.units[k].needs.iter().all(|&k| v.ready(k).is_some())
        {
            UnitKind::RANGER
        } else {
            k
        };
        let score = if need {
            93
        } else if count < 13 && v.pvp() {
            82
        } else if count < 10 {
            74
        } else if research_requested {
            40
        } else if v.pvp() {
            63
        } else {
            52
        };
        if count < if v.pvp() { 90 } else { 46 } {
            p.offer(score, Order::Train { k, site: b.id });
        }
    }
}
fn mix(v: &View, heavy: usize, crowd: usize, shooters: usize, fortified: bool) -> UnitKind {
    let n = v.men.len();
    let level = v.pace.level;
    let count = |k| v.number(k);
    if n < 3 || level == 1 && !n.is_multiple_of(3) {
        return UnitKind::RANGER;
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
fn study(v: &View, p: &mut Proposals, want: usize, fortified: bool, ranged: bool) -> bool {
    let tech = &v.owner.tech;
    let limit = v.r.studies.max;
    let tower = research::Knowledge::project(Building::TOWER).unwrap();
    let mill = research::Knowledge::project(MILL).unwrap();
    let order =
        if v.wave() && !v.pvp() { [FORT, tower, mill, WEAPON, ARMOR] } else { [WEAPON, ARMOR, mill, FORT, tower] };
    let mut options = Vec::from(order);
    options.sort_by_key(|&i| tech.levels[i]);
    options.insert(0, want);
    for key in options {
        if (key <= FORT && tech.levels[key] >= limit && v.men.len() < 24) || tech.jobs.iter().any(|j| j.topic == key) {
            continue;
        }
        let data = &v.r.studies.subjects[key];
        if data.keep && tech.level(CC) == 0 || tech.price(v.r, key).is_none() {
            continue;
        }
        let Some(b) = v.sites.iter().find(|b| b.ready() && b.k == data.place && !tech.busy(b.id) && b.queue.is_empty())
        else {
            continue;
        };
        let pick = tech.choice(v.r, key).then_some(match key {
            WEAPON => u8::from(!fortified),
            ARMOR => u8::from(!ranged),
            _ => u8::from(v.wave()),
        });
        let score = if v.men.len() >= 9 && key == WEAPON && tech.levels[key] < 2 && v.pace.level >= 3 {
            86
        } else if v.men.len() >= 10 && tech.levels[key] < limit && v.pace.level >= 3 {
            76
        } else {
            47
        };
        p.offer(score, Order::Study { key, pick, site: Some(b.id) });
        return data.place == Building::BARRACKS;
    }
    false
}
