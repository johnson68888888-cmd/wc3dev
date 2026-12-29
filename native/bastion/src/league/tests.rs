//! Fail the league if its detectors can no longer see the faults they report.
use super::*;
use crate::tests::{abreast, setup};

#[test]
fn trapped_detachment_and_inactive_commander_are_detected() {
    let (r, mut g) = setup();
    let id = g.s.acting;
    let home = g.s.mode.slot(id).spawn;
    let mut w = Watch::new(&g);
    w.observe(&mut g, &r);
    assert!(w.faults().is_empty());
    for u in g.s.units.iter_mut().filter(|u| u.seat == id) {
        u.goal = Some(home.offset(38., 0.));
    }
    g.field.cells.fill(u32::MAX);
    g.field.revision += 1;
    for i in 1..=123 {
        g.s.step = i * HZ;
        w.observe(&mut g, &r);
    }
    let faults = w.faults();
    for kind in ["scheduling", "idle", "stuck", "group", "exit"] {
        assert!(faults.iter().any(|s| s.ends_with(kind)), "{faults:?} missing {kind}");
    }
}

#[test]
fn detect_replacement_loops_and_track_damage_between_repairsteps() {
    let (r, mut g) = setup();
    let mut w = Watch::new(&g);
    let id = g.s.acting;
    let hp = g.s.base(id).unwrap().hp;
    for i in 1..=4 {
        g.s.step = i;
        let b = g.s.sites.iter_mut().find(|b| b.k == CC).unwrap();
        b.id += 1;
        b.hp = if i == 2 { hp - 13. } else { hp };
        g.field.revision += 1;
        w.observe(&mut g, &r);
    }
    assert!(w.faults().iter().any(|k| k.ends_with("rebuild")));
    assert_eq!(w.seats[id.index()].lost, 13.);
}

// The automated deputy buys basic towers. Check the other extreme with the real nine-wave
// construction orders and research, omitting the only recruit (the hero). No free sites or funds.
#[test]
fn normal_defense_with_only_the_starting_guards_and_player_built_towers() {
    let (r, _) = setup();
    let unfinished = abreast(&(0..12).collect::<Vec<u32>>(), |&rotation| {
        let seed = 20261227 + rotation * 104729;
        let mut g = Sim { data: "out/data".into(), ..Default::default() };
        let f = Fixture { group: "orders71", seed, rotation: rotation as usize, key: 0 };
        let mode = f.layout(&r).unwrap().assemble(&r).unwrap();
        g.begin_trip(&r, mode, r.maps[0].trip(0, true, 0), 1., seed).unwrap();
        let id = g.s.acting;
        let opening = g.s.units.iter().filter(|u| u.seat == id).count();
        let mut watch = Watch::new(&g);
        let mut tape = f.opening(&mut g, &r).unwrap();
        assert_eq!(tape.orders.len(), 71);
        assert!(
            tape.orders
                .iter()
                .all(|(_, cmd)| { matches!(cmd, Order::Hold { .. } | Order::Build { .. } | Order::Study { .. }) })
        );
        while g.s.step < LIMIT && g.s.end == 0 {
            tape.issue(&mut g, &r).unwrap();
            g.step(&r);
            watch.observe(&mut g, &r);
            g.s.events.rows.clear();
        }
        let city = &watch.seats[id.index()];
        let deaths = g.s.result(g.s.mode.slot(id))["deaths"].as_u64().unwrap();
        assert!(city.troops <= opening && deaths <= opening as u64);
        assert_eq!(opening, r.preset.start_rangers);
        assert!(g.history.orders.iter().any(|o| matches!(o.input, Order::Build { k: Building::BALLISTA, .. })));
        if g.s.end == 0 {
            eprintln!("battery timeout seed={seed} {}", watch.trace(&g, &r))
        }
        let summary = json!({"seed":seed,"won":g.s.end==1,"step":g.s.step,"wave":g.s.phase().number,
            "initial":opening,"deaths":deaths,"damage":city.damage,"maxHpLoss":city.lost,
            "accepted":g.history.orders.len(),"rejected":tape.refused});
        println!("BATTERY {summary}");
        (g.s.end == 0).then_some(seed)
    });
    let unfinished = unfinished.into_iter().flatten().collect::<Vec<_>>();
    assert!(unfinished.is_empty(), "tower timeouts {unfinished:?}");
}

#[test]
fn volley_observer_counts_launches_once_without_changing_the_match() {
    let (r, mut g) = setup();
    let f = Fixture { group: "brawl", seed: 20261227, rotation: 0, key: 0 };
    g.begin_mode(&r, f.layout(&r).unwrap().assemble(&r).unwrap(), f.seed, 1., false);
    let us = g.s.acting;
    let foe = crate::seats::members(g.s.teams.foes(us) & g.s.teams.bases).next().unwrap();
    let fort = g.s.base(foe).unwrap();
    let (dst, id) = (fort.p, fort.id);
    let src = dst.offset(-r.units[UnitKind::MORTAR].range, 0.);
    g.s.spawn(&r, us, UnitKind::MORTAR, src, false);
    g.near.rebuild(&g.s.units);
    let shooter = g.s.units.last().unwrap().id;
    let mut w = Watch::new(&g);
    let shell = Missile {
        seat: us,
        src,
        dst,
        shooter,
        high: 0.,
        arc: 0.,
        due: HZ + 2,
        fired: HZ,
        damage: 1.,
        attack: DamageKind::SIEGE,
        id,
        splash: 0.,
        kind: Projectile::Mortar,
        critical: false,
    };
    g.s.shots.extend([shell, Missile { kind: Projectile::Snipe, id: shooter, ..shell }]);
    for step in [HZ, HZ + 1] {
        g.s.step = step;
        let before = crate::digest::full(&g.s);
        w.observe(&mut g, &r);
        assert_eq!(before, crate::digest::full(&g.s));
    }
    let snapshot = w.trace(&g, &r);
    let shots = &snapshot["towns"][us.index()]["volleys"];
    assert_eq!(shots["mortar"]["keep"], 1);
    assert_eq!(shots["mortar"]["firing_line"], 1);
    assert_eq!(shots["sniper"]["troops"], 1);
    assert_eq!(shots["peak_battery"], 1);
}

#[test]
fn a_full_coalition_and_a_full_skirmish_match_their_recorded_boundaries() {
    let (r, _) = setup();
    let matches = [
        ("coop", 20261227, include_str!("../../tests/coalition.csv")),
        ("brawl", 11, include_str!("../../tests/skirmish.csv")),
    ];
    abreast(&matches, |&(group, seed, expected)| {
        let f = Fixture { group, seed, rotation: 0, key: 0 };
        let lobby = f.layout(&r).unwrap();
        let mut g = Sim { data: "out/data".into(), ..Default::default() };
        let mode = lobby.assemble(&r).unwrap();
        let trip = r.maps[f.key].trip(f.key, lobby.fog, lobby.sky);
        g.begin_trip(&r, mode, trip, lobby.level, f.seed).unwrap();
        while g.s.step < LIMIT && g.s.end == 0 {
            g.step(&r);
            g.s.events.rows.clear();
        }
        let actual = crate::Report::from_game(&g, None);
        assert!(actual.winner.is_some() && actual.end != 0, "{group} timed out");
        assert_eq!(actual.orders, 0);
        assert_eq!(actual.checks, actual.step.div_ceil(100) as usize);
        actual.compare(expected).unwrap_or_else(|why| panic!("{group} {why}"));
    });
}

// Change just the controller and decision level. Check both the offered prices
// and the command processor, including a rejected attempt with an empty purse.
#[test]
fn commanders_get_the_same_start_and_pay_the_same_bills() {
    let (r, _) = setup();
    let mut reference = None;
    for level in 0..=5 {
        let f = Fixture { group: if level == 0 { "towers" } else { "normal" }, seed: 20261227, rotation: 0, key: 0 };
        let mut lobby = f.layout(&r).unwrap();
        lobby.towns[0].level = level.max(1);
        let mut g = Sim { data: "out/data".into(), ..Default::default() };
        g.begin_trip(&r, lobby.assemble(&r).unwrap(), r.maps[0].trip(0, true, 0), lobby.level, f.seed).unwrap();
        let id = g.s.acting;
        let seat = &g.s.seats[id];
        let u = g.s.units.iter().find(|u| u.seat == id).unwrap();
        let data = json!([
            seat.gold,
            seat.wood,
            g.s.base(id).unwrap().hp,
            g.stats(&r, u),
            g.revenue(&r),
            g.population(&r),
            g.training_cost(&r, u.k),
            seat.eyes.mask
        ]);
        if let Some(old) = reference.as_ref() {
            assert_eq!(old, &data, "level {level}")
        } else {
            reference = Some(data)
        }
        let k = Building::BARRACKS;
        let p = P(-59., -70.);
        let apply = |g: &mut Sim| {
            let cmd = Order::Build { k, p, vertical: false };
            if level == 0 { g.submit(&r, id, cmd) } else { g.ai_order(&r, cmd, Domain::Recruit) }
        };
        let price = &r.buildings[k];
        let balance = (seat.gold - price.gold, seat.wood - price.wood);
        g.placement(&r, k, p, false).unwrap();
        g.s.seats[id].gold = 0;
        assert!(apply(&mut g).is_err());
        g.s.seats[id].gold = balance.0 + price.gold;
        apply(&mut g).unwrap();
        assert_eq!((g.s.seats[id].gold, g.s.seats[id].wood), balance);
        assert_eq!(g.history.orders.len(), usize::from(level == 0));
    }
}

#[test]
fn graded_openings_keep_the_player_seat_and_the_wave_limit() {
    let (r, _) = setup();
    for (group, tier, grade) in
        [("normal4", 1, 4), ("hard4", 2, 4), ("nightmare4", 3, 4), ("hell4", 4, 4), ("hell3", 4, 3)]
    {
        let f = Fixture { group, seed: 20261227, rotation: 0, key: 0 };
        let lobby = f.layout(&r).unwrap();
        assert!(lobby.towns[0].human);
        assert_eq!(lobby.level, r.levels[tier].v);
        let mut g = Sim { data: "out/data".into(), ..Default::default() };
        let trip = r.maps[f.key].trip(f.key, lobby.fog, lobby.sky);
        g.begin_trip(&r, lobby.assemble(&r).unwrap(), trip, lobby.level, f.seed).unwrap();
        let mut input = f.opening(&mut g, &r).unwrap();
        let me = g.s.acting;
        let ai = &g.s.seats[me].ai;
        assert_eq!(ai.level(), grade);
        assert!(ai.deputy.enabled(Domain::Hero));
        assert_eq!(ai.deputy.enabled(Domain::Army), grade == 4);
        assert_eq!(g.s.wave_limit(&r), if tier == 4 { r.unsealed.hell.waves } else { r.waves });
        let mut book = campaign::Campaign::new(&g.s, &r);
        while g.s.step < r.first * HZ && g.s.seats[me].leader.id == 0 {
            input.issue(&mut g, &r).unwrap();
            g.step(&r);
            book.observe(&g.s, &r);
            g.s.events.rows.clear();
        }
        let before = crate::digest::full(&g.s);
        let report = book.summary(&g, &r, input.refused);
        assert_eq!(before, crate::digest::full(&g.s));
        assert_eq!(report["hero"], r.keys.units[HERO.index()]);
        assert_eq!(report["refused"], 0);
        assert_eq!(report["accepted"], if grade == 4 { 1 } else { 4 });
        assert!(report["trained"].as_u64().unwrap() >= 1);
    }
}

#[test]
fn manual_moves_cannot_pause_or_reorder_a_tape() {
    let (r, mut g) = setup();
    let f = Fixture { group: "orders72", seed: 2026, rotation: 0, key: 0 };
    let mut input = f.opening(&mut g, &r).unwrap();
    assert_eq!(input.orders.len(), 72);
    assert!(input.add_moves(r#"[[0,{"op":"move","units":[2],"p":[0,0]}]]"#).is_err());
    assert!(input.add_moves(r#"[[30000,{"op":"pause","paused":true}]]"#).is_err());
    input.add_moves(r#"[[30000,{"op":"move","units":[2],"p":[0,0],"kind":"assault"}]]"#).unwrap();
    assert_eq!(input.orders.len(), 73);
    assert!(matches!(input.orders.back(), Some((30000, Order::Move { .. }))));
    let f = Fixture { group: "nightmare72", ..f };
    assert_eq!(f.layout(&r).unwrap().level, r.levels[3].v);
    assert!(f.scripted());
    let mut patrol = f.opening(&mut g, &r).unwrap();
    patrol.orders.clear();
    patrol.add_moves(r#"[[0,{"op":"move","units":[],"p":[1,1]}]]"#).unwrap();
    patrol.issue(&mut g, &r).unwrap();
    assert_eq!(patrol.refused, 0);
    assert!(matches!(&g.history.orders.last().unwrap().input, Order::Move { units, .. }
        if units.len() == r.preset.start_rangers));
}

#[test]
fn wounds_count_soldier_damage_and_the_acid_contact_without_writing_the_match() {
    let (r, mut g) = setup();
    let me = g.s.acting;
    let mut log = campaign::Campaign::new(&g.s, &r);
    let s = &mut g.s;
    s.step = 1;
    s.spawn(&r, s.raider(), SPITTER, P(0., 0.), false);
    let target = s.units.last_mut().unwrap();
    target.credit = Some(me);
    target.cause = crate::seats::Cause::Soldier;
    target.damage(s.step, 1., &mut s.events);
    s.action(Act::Acid, P::default(), P::default(), 1., 1.);
    let victim = s.units.iter_mut().find(|u| u.seat == me).unwrap();
    victim.damage(s.step, victim.hp, &mut s.events);
    let before = crate::digest::full(s);
    log.observe(s, &r);
    assert_eq!(before, crate::digest::full(s));
    let data = log.summary(&g, &r, 0);
    assert_eq!(data["contact"]["damage"], json!([0., 1., 0., 0.]));
    assert_eq!(data["contact"]["likelyKillers"]["core:spitter"], 1);
    assert_eq!(data["nights"][0]["newFoes"]["core:spitter"], 1);
    assert_eq!(data["peak"], g.s.units.iter().filter(|u| u.alive()).count());
}
