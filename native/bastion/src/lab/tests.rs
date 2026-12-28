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
