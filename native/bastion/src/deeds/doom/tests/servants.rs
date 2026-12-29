//! The widow, her coffins and her summoned guards.
use super::*;
fn enter(k: &str, play: &str) -> (crate::tests::Book, Sim, u32) {
    let (r, mut g) = setup();
    let k = UnitKind::named(k);
    let text = format!(r#"{{"mode":"lab","unit":{},"play":"{play}","slot":0}}"#, k.index());
    let Launch::Lab(show) = serde_json::from_str(&text).unwrap() else { panic!() };
    g.exhibit(&r, show).unwrap();
    let id = g.s.units.iter().find(|u| u.k == k).unwrap().id;
    (r, g, id)
}
#[test]
fn every_servant_strikes_with_his_blow_and_his_skill() {
    for (k, play, sign) in [
        ("core:blood-guard", "attack", Sign::Lunge),
        ("core:blood-guard", "cast", Sign::Moon),
        ("core:blood-warlock", "attack", Sign::Bolt),
        ("core:blood-warlock", "cast", Sign::Starfall),
        ("core:blood-headsman", "attack", Sign::Mow),
        ("core:blood-headsman", "cast", Sign::Harvest),
    ] {
        let (r, mut g, id) = enter(k, play);
        let mut seen = BTreeSet::new();
        let mut high = 0f32;
        for _ in 0..ticks(7.) {
            g.step(&r);
            seen.extend(g.s.doom.omens.iter().map(|o| o.kind));
            let u = g.s.units.iter().find(|u| u.id == id).unwrap();
            high = high.max(g.s.servant_lift(&r, u).map_or(0., |l| l.0))
        }
        assert_eq!(seen, BTreeSet::from([sign]), "{k} {play}");
        assert!(g.s.war.strikes[war::VIGIL] > 0, "{k} {play} struck nobody");
        assert_eq!(high > 2., sign == Sign::Harvest, "{k} {play} leapt {high}")
    }
}
/// The widow in the laboratory with her three coffins just called.
fn called() -> (crate::tests::Book, Sim) {
    let (r, mut g) = setup();
    let form = &r.war.forms[war::VIGIL];
    let slot = form.clips.iter().position(|c| c.key == Stunt::Summon).unwrap() + 1 - war::BASIC;
    let text = format!(r#"{{"mode":"lab","unit":{},"play":"cast","slot":{slot}}}"#, UnitKind::WHITE_NIGHT.index());
    let Launch::Lab(show) = serde_json::from_str(&text).unwrap() else { panic!() };
    g.exhibit(&r, show).unwrap();
    for _ in 0..ticks(9.) {
        if !g.s.doom.coffins.is_empty() {
            return (r, g);
        }
        g.step(&r)
    }
    panic!("no coffins")
}
fn living(g: &Sim, r: &Rules) -> Vec<usize> {
    let of = |u: &&Body| u.alive();
    let mut all: Vec<_> = g.s.units.iter().filter(of).filter_map(|u| Some(r.doom.servitor(u.k)?.0)).collect();
    all.sort_unstable();
    all
}
#[test]
fn three_step_out_of_the_coffins_and_go_when_their_time_is_up() {
    let (r, mut g) = called();
    assert_eq!(g.s.doom.coffins.len(), 3);
    assert!(living(&g, &r).is_empty());
    // She does not call again while this is watched.
    let lady = g.s.war.actors[0].id;
    let last = g.s.doom.coffins[0].at + ticks(summon::LASTS);
    for _ in 0..ticks(1.5) {
        g.step(&r)
    }
    assert_eq!(living(&g, &r), [retinue::WARLOCK, retinue::HEADSMAN, retinue::GUARD]);
    let text = serde_json::to_string(&g.s.doom).unwrap();
    let back: Doom = serde_json::from_str(&text).unwrap();
    assert_eq!(back.servants.len(), 3);
    assert!(g.s.doom.servants.iter().all(|s| s.by == lady));
    g.lab = None;
    g.s.war.actors[0].ready = u32::MAX;
    while g.s.step <= last + 1 {
        g.step(&r)
    }
    assert!(living(&g, &r).is_empty());
    assert!(g.s.doom.coffins.is_empty())
}
#[test]
fn a_broken_coffin_lets_nobody_out() {
    let (r, mut g) = called();
    let stood = g.s.doom.coffins[0].at + ticks(summon::STAND) + 1;
    while g.s.step < stood {
        g.step(&r)
    }
    let id = g.s.doom.coffins[retinue::HEADSMAN].id;
    let u = g.s.units.iter_mut().find(|u| u.id == id).unwrap();
    u.hp = 0.;
    for _ in 0..ticks(1.) {
        g.step(&r)
    }
    assert_eq!(living(&g, &r), [retinue::WARLOCK, retinue::GUARD]);
    assert_eq!(g.s.doom.coffins.len(), 2);
    assert!(g.s.doom.omens.iter().any(|o| o.kind == Sign::Splinters))
}
#[test]
fn servants_fall_with_their_lady_and_stay_with_what_she_becomes() {
    let (r, mut g) = called();
    for _ in 0..ticks(1.5) {
        g.step(&r)
    }
    g.lab = None;
    let mut a = g.s.war.actors[0];
    g.waken(&r, &mut a);
    g.s.war.actors[0] = a;
    for _ in 0..3 {
        g.step(&r)
    }
    assert!(g.s.doom.coffins.is_empty(), "her coffins break as she wakes");
    assert_eq!(living(&g, &r).len(), 3);
    let id = a.id;
    g.s.units.iter_mut().find(|u| u.id == id).unwrap().hp = 0.;
    for _ in 0..3 {
        g.step(&r)
    }
    assert!(living(&g, &r).is_empty())
}
