//! Trial selection, starting modifiers and replay isolation.
use super::*;
#[test]
fn pure_starts_keep_trial_and_replay_does_not_read_tomorrows_archive() {
    let (r, mut g) = setup();
    let id = g.s.acting;
    let (_, mut item_source) = setup();
    let mut a = Archive::default();
    a.profile.vault.push(memory(&r, &mut item_source));
    a.profile.shards = 1000;
    a.profile.trial = 4;
    for node in 0..5 {
        a.apply(&r, Request::Buy { node }, None).unwrap()
    }
    assert_eq!(a.profile.shards, 800);
    a.apply(&r, Request::Pick { slot: Some(0) }, None).unwrap();
    assert!(a.apply(&r, Request::Trial { tier: 5 }, None).is_err());
    a.apply(&r, Request::Trial { tier: 3 }, None).unwrap();
    a.apply(&r, Request::Pure { on: true }, None).unwrap();
    let only = a.selection();
    assert_eq!(only.tree, [0; 5]);
    assert_eq!(only.trial, 3);
    assert!(only.gear.is_none());
    a.apply(&r, Request::Pure { on: false }, None).unwrap();
    let gold = g.s.seats[id].gold;
    let wood = g.s.seats[id].wood;
    let count = g.s.units.len();
    let cmd = a.panel(&r, true)["command"].as_str().unwrap().to_owned();
    g.command(&r, &cmd).unwrap();
    let before = g.save();
    assert!(g.command(&r, &cmd).is_err());
    assert!(before == g.save());
    assert_eq!(g.s.units.len(), count + 1);
    assert_eq!((g.s.seats[id].gold, g.s.seats[id].wood), (gold + 50, wood + 30));
    assert_eq!(g.s.seats[id].kit.at(0).unwrap().lv, 3);
    assert!(g.s.seats[id].hero.is_none());
    let mut after = Sim::default();
    assert!(after.restore(&r, &before));
    assert_eq!(after.s.seats[id].kit.trial_level, 3);
    a.apply(&r, Request::Drop { slot: 0 }, None).unwrap();
    run(&mut g, &r, 120);
    run(&mut after, &r, 120);
    assert!(g.save() == after.save());
    let tape = g.recording().unwrap();
    let mut replay = Sim::default();
    replay.replay(&r, &tape, |_| {}).unwrap();
    assert_eq!(replay.s.seats[id].kit.at(0).unwrap().lv, 3);
    assert_eq!(replay.s.journey.tier, 3);
    assert_eq!(replay.s.seats[id].gold, g.s.seats[id].gold);
}

#[test]
fn every_trial_level_sets_the_real_sight_arrivals_item_caps_and_interval() {
    let (r, mut g) = setup();
    let mut enemies = 0;
    let mut king_hp = 0.;
    g.s.waves[0].next = ticks(r.climate.night.dusk);
    let normal_sight = g.s.sight(&r);
    for trial in 0..=10 {
        g.start(&r, 147, 1., false);
        let id = g.s.acting;
        g.inherit(&r, Start { trial, ..Default::default() }).unwrap();
        g.s.waves[0].next = 1;
        let dark = if trial > 0 { 0.85 } else { 1. };
        assert!((g.s.sight(&r) - normal_sight * dark).abs() < 0.0001);
        let [n, ..] = g.reinforcements(&r, 5, 100, 1.);
        if trial == 0 {
            enemies = n;
        }
        assert_eq!(n, if trial >= 5 { crate::math::round(enemies as f32 * 1.5) as u32 } else { enemies });
        let early = g.s.journey.runner_share(&r, 1);
        assert_eq!(early > 0., trial >= 3);
        if trial >= 3 {
            assert!((early - r.wave.runners.base - r.wave.runners.per_wave - 0.1).abs() < 0.00001)
        }
        g.step(&r);
        assert_eq!(g.s.waves[0].next - 1, ticks(r.gap as f32 * if trial >= 7 { 0.8 } else { 1. }));
        g.s.spawn(&r, g.s.raider(), KING, P(-12., 0.), false);
        let hp = g.s.units.last().unwrap().max;
        if trial == 0 {
            king_hp = hp;
        }
        assert!(
            (hp - king_hp * (1. + trial as f32 * 0.15) * if trial >= 9 { 1.5 } else { 1. }).abs() < 0.02,
            "king at {trial}"
        );
        let width = g.s.width();
        let kit = &mut g.s.seats[id].kit;
        kit.loot_roll(&r, 5, (P(1., 2.), width), 0, 10, None);
        let lv = if trial == 0 { 10 } else { 12 };
        assert_eq!(kit.drops.last().unwrap().gear.lv, lv);
        assert!(kit.valid(&r));
        kit.loot_roll(&r, 5, (P(1., 2.), width), 0, 1, None);
        assert_eq!(kit.drops.last().unwrap().gear.lv, (3 + trial).min(lv));
    }
}
