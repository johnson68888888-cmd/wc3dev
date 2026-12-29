//! Choose the research site, specialization and relative budget before spending anything.
use super::*;
use crate::research::{self, ALCHEMY, ARMOR, BARB, BEACON, FORT, PIERCE, SHIELD, WEAPON};

fn preferred(v: &View, fortified: bool) -> usize {
    let push = v.pvp() && v.pace.level >= 3;
    if push && v.owner.tech.levels[WEAPON] < v.r.studies.max {
        WEAPON
    } else if v.wave() && !v.owner.tech.active(BEACON) {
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
    }
}
fn subjects(v: &View, want: usize, housing: usize, siege: bool, max_weapon: u32) -> Vec<usize> {
    let tech = &v.owner.tech;
    let limit = v.r.studies.max;
    let tower = research::Knowledge::project(Building::TOWER).unwrap();
    let mill = research::Knowledge::project(MILL).unwrap();
    let order =
        if v.wave() && !v.pvp() { [FORT, tower, mill, WEAPON, ARMOR] } else { [WEAPON, ARMOR, mill, FORT, tower] };
    let mut options = Vec::from(order);
    options.sort_by_key(|&i| tech.levels[i]);
    options.insert(0, want);
    if v.pvp() && v.pace.level >= 3 && v.men.len() >= 12 {
        if tech.levels[WEAPON] < limit {
            options.insert(0, WEAPON)
        } else if tech.levels[ARMOR] < limit {
            options.insert(0, ARMOR)
        } else if v.men.len() >= 24 && tech.levels[WEAPON] < max_weapon && (siege || v.owner.gold > 500) {
            options.insert(0, WEAPON)
        }
    }
    // A crowded town can field a larger column by improving existing homes.

    if v.pvp() && v.pace.level >= 3 && v.men.len() >= 12 && v.offensives() as usize >= 2 + v.doctrine() {
        options.insert(0, housing);
    }

    options
}
fn priority(v: &View, key: usize, housing: usize, siege: bool, max_weapon: u32) -> u16 {
    let tech = &v.owner.tech;
    let limit = v.r.studies.max;
    if key == housing {
        88
    } else if siege && key == WEAPON && tech.levels[key] < max_weapon {
        91
    } else if v.pvp()
        && v.pace.level >= 3
        && v.men.len() >= 14
        && (key == WEAPON || key == ARMOR)
        && tech.levels[key] < limit
    {
        90
    } else if v.men.len() >= 9 && key == WEAPON && tech.levels[key] < 2 && v.pace.level >= 3 {
        86
    } else if v.pvp() && key == WEAPON && v.pace.level >= 3 && v.men.len() >= 24 && v.owner.gold > 500 {
        83
    } else if v.men.len() >= 10 && tech.levels[key] < limit && v.pace.level >= 3 {
        76
    } else {
        47
    }
}

fn affordable(v: &View, key: usize) -> bool {
    let income_ticks = v.r.siege.muster.reserve_ticks;
    v.owner.tech.price(v.r, key).is_some_and(|(gold, wood, _)| {
        gold <= v.owner.gold + v.income[0] * income_ticks && wood <= v.owner.wood + v.income[1] * income_ticks
    })
}

pub(super) fn study(v: &View, p: &mut Proposals, enemy: &Opposition) -> bool {
    let tech = &v.owner.tech;
    let limit = v.r.studies.max;
    // With no progress against a fortified base, save for a stronger volley between assaults.
    let siege = v.pvp()
        && (v.doctrine() == 2 || v.offensives() >= 4)
        && v.pace.level >= 3
        && v.offensives() >= 1
        && v.men.len() >= 20;
    let max_weapon = refinement_limit(v);
    let housing = research::Knowledge::project(Building::HOUSE).unwrap();
    let options = subjects(v, preferred(v, enemy.fortified), housing, siege, max_weapon);
    for key in options {
        if (key <= FORT
            && tech.levels[key] >= limit
            && (v.men.len() < 24 || v.pvp() && (key == FORT || tech.levels[key] >= max_weapon)))
            || tech.jobs.iter().any(|j| j.topic == key)
        {
            continue;
        }
        // Reserve for an expensive refinement only when it is within a few income
        // payments. In particular, don't stop training for minutes on a bare plain.
        if v.pvp() && key <= FORT && tech.levels[key] >= limit && !affordable(v, key) {
            continue;
        }
        let data = &v.r.studies.subjects[key];
        if data.keep && tech.level(CC) == 0 || tech.price(v.r, key).is_none() {
            continue;
        }
        let Some(b) = v.sites.iter().find(|b| {
            b.ready() && b.k == data.place && !v.owner.ai.held(b.id) && !tech.busy(b.id) && b.queue.is_empty()
        }) else {
            continue;
        };
        let pick = tech.choice(v.r, key).then_some(match key {
            WEAPON => u8::from(!enemy.fortified),
            ARMOR => u8::from(enemy.shooters <= 1),
            _ => u8::from(v.wave()),
        });
        let score = priority(v, key, housing, siege, max_weapon);
        p.offer(score, Order::Study { key, pick, site: Some(b.id) });
        return data.place == Building::BARRACKS;
    }
    false
}
fn refinement_limit(v: &View) -> u32 {
    let surplus = v.pvp() && v.owner.gold >= 2500 && v.men.len() > 35;
    if surplus {
        18
    } else if v.prolonged() {
        14
    } else {
        10
    }
}
