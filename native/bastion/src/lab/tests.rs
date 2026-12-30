//! Whoever is asked for one move shows it once, whatever leads him.
use super::*;
use crate::tests::setup;

/// Every unit of the test map's list with the slots of its moves, below 0 for the ordinary blow.
fn listed(r: &Rules) -> Vec<(String, usize, i64)> {
    let book: serde_json::Value = serde_json::from_str(include_str!("../../client/lab/catalog.json")).unwrap();
    let mut out = vec![];
    for g in book.as_array().unwrap().iter().flat_map(|p| p["groups"].as_array().unwrap()) {
        for d in g["items"].as_array().unwrap() {
            let Some(k) = d.get("unit") else { continue };
            let k: UnitKind = r.keys.using(|| serde_json::from_value(k.clone())).unwrap();
            let k = k.index();
            // The bone witch strikes nobody herself.
            if UnitKind::at(k) != r.legion.crowd.witch.unit {
                out.push((d["name"].to_string(), k, -1))
            }
            for m in d["moves"].as_array().into_iter().flatten().filter(|m| m.get("missing").is_none()) {
                let slot = m["slot"].as_i64().unwrap_or(0);
                let hero = is_hero(UnitKind::at(k));
                if hero && slot < 5 && r.champion.spells[UnitKind::at(k).hero_slot() * 5 + slot as usize].passive {
                    continue;
                }
                out.push((format!("{} {}", d["name"], m["name"]), k, slot))
            }
        }
    }
    out.dedup();
    out
}
/// How often it began within `seconds`.
fn shown(r: &Rules, g: &mut Sim, k: usize, slot: i64, seconds: f32) -> u32 {
    let play = if slot < 0 { Play::Attack } else { Play::Cast };
    let show = Exhibit { unit: Some(k), play, slot: slot.max(0) as usize, once: true, ..Exhibit::default() };
    g.exhibit(r, show).unwrap();
    let (mut n, mut was) = (0, false);
    let id = g.lab.as_ref().unwrap().subject;
    for _ in 0..ticks(seconds) {
        g.step(r);
        let leader = &g.s.seats[g.s.acting].leader;
        let hero = is_hero(UnitKind::at(k)) && slot >= 0;
        let now = if hero { slot > 4 || leader.cooldown[slot as usize] > 0 } else { g.at_it(id) };
        n += u32::from(now && !was);
        was = now
    }
    n
}
#[test]
fn every_move_is_shown_once() {
    let (r, mut g) = setup();
    let mut wrong = vec![];
    for (name, k, slot) in listed(&r) {
        let n = shown(&r, &mut g, k, slot, 11.);
        if n != 1 {
            wrong.push(format!("{name} [{slot}]: {n}"))
        }
    }
    assert!(wrong.is_empty(), "{}", wrong.join("\n"));
}
/// Whoever fell stays down until the move is asked for again.
#[test]
fn the_fallen_stay_down() {
    let (r, mut g) = setup();
    let show = Exhibit { unit: Some(UnitKind::WALKER.index()), play: Play::Die, once: true, ..Exhibit::default() };
    g.exhibit(&r, show).unwrap();
    let id = g.lab.as_ref().unwrap().subject;
    for _ in 0..ticks(12.) {
        g.step(&r)
    }
    assert!(!g.s.units.iter().any(|u| u.alive()));
    assert_eq!(g.lab.as_ref().unwrap().subject, id);
}
/// Everybody on the list can be shown falling, a first form too.
#[test]
fn everybody_falls_when_asked() {
    let (r, mut g) = setup();
    let mut standing = vec![];
    for (name, k, _) in listed(&r).into_iter().filter(|m| m.2 < 0) {
        let show = Exhibit { unit: Some(k), play: Play::Die, once: true, ..Exhibit::default() };
        g.exhibit(&r, show).unwrap();
        let id = g.lab.as_ref().unwrap().subject;
        for _ in 0..ticks(4.) {
            g.step(&r)
        }
        if g.s.units.iter().any(|u| u.id == id && u.alive()) {
            standing.push(name)
        }
    }
    assert!(standing.is_empty(), "{}", standing.join("\n"));
}
/// Whether anybody who stands there as a target is hurt, struck down or gone within `seconds`.
fn harms(r: &Rules, g: &mut Sim, k: usize, slot: i64, seconds: f32) -> bool {
    let play = if slot < 0 { Play::Attack } else { Play::Cast };
    let show = Exhibit { unit: Some(k), play, slot: slot.max(0) as usize, once: true, ..Exhibit::default() };
    g.exhibit(r, show).unwrap();
    let marks: Vec<u32> = g.lab.as_ref().unwrap().dummies.iter().map(|d| d.0).collect();
    (0..ticks(seconds)).any(|_| {
        g.step(r);
        let whole = |id: &u32| g.s.units.iter().any(|u| u.id == *id && u.alive() && u.hp >= u.max);
        !marks.iter().all(whole)
    })
}
/// Moves that hurt nobody by themselves: awakenings, shields, songs, chores, calls and gathering strength.
const GENTLE: [&str; 25] = [
    "诞生",
    "武器觉醒",
    "盾墙",
    "不屈",
    "疾风步",
    "瘟疫咆哮",
    "唤起近卫",
    "猎嚎",
    "施工",
    "装卸",
    "负重移动",
    "张望",
    "潜行",
    "号令",
    "回防",
    "饥渊",
    "觉醒",
    "深海御幕",
    "回生潮",
    "沉肩扛线",
    "晨祷",
    "星律截断",
    "万象归阵",
    "秘法修女",
    "圣歌",
];
#[test]
fn every_blow_reaches_its_targets() {
    let (r, mut g) = setup();
    let mut idle = vec![];
    for (name, k, slot) in listed(&r) {
        if GENTLE.iter().any(|m| name.ends_with(&format!("\"{m}\""))) {
            continue;
        }
        if !harms(&r, &mut g, k, slot, 11.) {
            idle.push(name)
        }
    }
    assert!(idle.is_empty(), "{}", idle.join("\n"));
}
/// Every choice of the test map that could keep a move from coming: where the targets stand, who they are, whether they
/// strike back and whether the move comes again.
#[test]
fn every_move_comes_whatever_is_chosen() {
    let (r, _) = setup();
    let all = listed(&r);
    let mut picks = vec![];
    for stance in ["", "near", "edge"] {
        for foe in [None, Some(UnitKind::FATTY.index()), Some(KING.index())] {
            for live in [false, true] {
                for night in [false, true] {
                    picks.push((stance, foe, live, night))
                }
            }
        }
    }
    let wrong: Vec<String> = std::thread::scope(|s| {
        let jobs: Vec<_> = (0..6)
            .map(|n| {
                let (r, all, picks) = (&r, &all, &picks);
                let show_all = move || {
                    let mut g = Sim::default();
                    g.start(r, 3, 1., false);
                    let mut wrong = vec![];
                    for (stance, foe, live, night) in picks.iter().skip(n).step_by(6) {
                        for (name, k, slot) in all {
                            let show = Exhibit { foe: *foe, live: *live, night: *night, ..asked(*k, *slot) };
                            let gap = stood(r, &mut g, stance, show.clone());
                            let show = Exhibit { gap, ..show };
                            if !comes(r, &mut g, show, 6.) {
                                wrong.push(format!("{name} [{slot}] {stance} {foe:?} live {live} night {night}"))
                            }
                        }
                    }
                    wrong
                };
                s.spawn(show_all)
            })
            .collect();
        jobs.into_iter().flat_map(|j| j.join().unwrap()).collect()
    });
    assert!(wrong.is_empty(), "{} moves never came\n{}", wrong.len(), wrong.join("\n"));
}
/// The gap the client asks for (exhibits.gd).
fn stood(r: &Rules, g: &mut Sim, stance: &str, show: Exhibit) -> Option<f32> {
    match stance {
        "near" => Some(0.05),
        "edge" => {
            g.exhibit(r, show).unwrap();
            let n = g.lab_note(r);
            Some((n["reach"].as_f64().unwrap() - n["body"].as_f64().unwrap() - 0.05).max(0.) as f32)
        }
        _ => None,
    }
}
fn asked(k: usize, slot: i64) -> Exhibit {
    let play = if slot < 0 { Play::Attack } else { Play::Cast };
    Exhibit { unit: Some(k), play, slot: slot.max(0) as usize, once: true, ..Exhibit::default() }
}
/// Whether it begins within `seconds`.
fn comes(r: &Rules, g: &mut Sim, show: Exhibit, seconds: f32) -> bool {
    g.exhibit(r, show.clone()).unwrap();
    let id = g.lab.as_ref().unwrap().subject;
    let hero = is_hero(UnitKind::at(show.unit.unwrap())) && show.play == Play::Cast;
    (0..ticks(seconds)).any(|_| {
        g.step(r);
        let leader = &g.s.seats[g.s.acting].leader;
        if hero { show.slot > 4 || leader.cooldown[show.slot] > 0 } else { g.at_it(id) }
    })
}
/// A click is answered at once.
#[test]
fn every_move_begins_within_a_second() {
    let (r, mut g) = setup();
    let mut late = vec![];
    for (name, k, slot) in listed(&r) {
        if !comes(&r, &mut g, asked(k, slot), 1.) {
            late.push(format!("{name} [{slot}]"))
        }
    }
    assert!(late.is_empty(), "{}", late.join("\n"));
}
/// A calamity that is asked to walk covers ground at its own pace and strikes at nobody.
#[test]
fn calamities_walk_when_asked() {
    let (r, mut g) = setup();
    let mut wrong = vec![];
    for (form, k) in UnitKind::LORDS.into_iter().enumerate() {
        let show = Exhibit { unit: Some(k.index()), play: Play::Walk, ..Exhibit::default() };
        g.exhibit(&r, show).unwrap();
        let id = g.lab.as_ref().unwrap().subject;
        let (mut way, mut struck) = (0., false);
        for _ in 0..ticks(5.) {
            let before = g.s.war.actors.iter().find(|a| a.id == id).map(|a| a.last);
            g.step(&r);
            let a = g.s.war.actors.iter().find(|a| a.id == id).unwrap();
            way += before.map_or(0., |p| crate::math::sqrt(p.dist2(a.last)));
            struck |= a.clip >= war::ULT;
        }
        if struck || way < r.war.forms[form].speed * 2.5 {
            wrong.push(format!("{form}: {way} m, struck {struck}"))
        }
    }
    assert!(wrong.is_empty(), "{}", wrong.join("\n"));
}

/// The swing timer of a foot soldier cannot stand in for a lord's actual windup.
#[test]
fn each_lord_plays_its_own_basic_clip_on_a_single_click() {
    let (r, mut g) = setup();
    let mut missed = vec![];
    for k in UnitKind::LORDS {
        g.exhibit(&r, Exhibit { slot: 1, ..asked(k.index(), -1) }).unwrap();
        let mut started = std::collections::BTreeSet::new();
        for _ in 0..ticks(8.) {
            g.step(&r);
            let a = &g.s.war.actors[0];
            if a.clip == war::BASIC {
                started.insert(a.start);
            }
        }
        if started.len() != 1 {
            missed.push((k.index(), started.len()));
        }
    }
    assert!(missed.is_empty(), "{missed:?}");
}

/// Each immediate fighter needs the part of the clip before contact too, including wild
/// variants that do not share a rule row with the hired version of the same model.
#[test]
fn no_stand_opens_on_impact() {
    let (r, mut g) = setup();
    let mut missing = vec![];
    for (name, k, slot) in listed(&r) {
        if slot >= 0 {
            continue;
        }
        g.exhibit(&r, asked(k, slot)).unwrap();
        let id = g.lab.as_ref().unwrap().subject;
        g.step(&r);
        let u = g.s.units.iter().find(|u| u.id == id).unwrap();
        if g.strike_pose(&r, u).is_some_and(|pose| pose.lands) {
            missing.push(name)
        }
    }
    assert!(missing.is_empty(), "instant hits {missing:?}");
}
