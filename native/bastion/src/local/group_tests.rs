//! Building selection and group order tests.
use super::*;
use crate::orders::Order;

fn select(g: &mut Sim, r: &Rules, ids: &[u32]) {
    for (i, id) in ids.iter().enumerate() {
        send(g, r, json!({"op":"pick","id":id,"add":i>0}))
    }
}
fn schools() -> (crate::tests::Book, Sim, [u32; 2]) {
    let (r, mut g) = setup();
    for x in [6, -6] {
        send(&mut g, &r, json!({"op":"build","k":"core:barracks","p":[x,1]}))
    }
    run(&mut g, &r, 240);
    let ids = [g.s.sites[1].id, g.s.sites[2].id];
    (r, g, ids)
}
#[test]
fn shared_training_refunds_and_replay_use_explicit_successes() {
    let (r, mut g, ids) = schools();
    let keep = g.s.sites[0].id;
    select(&mut g, &r, &[keep, ids[1], ids[0]]);
    let train = json!({"op":"train","k":"core:ranger-unit"});
    let base = g.history.orders.len();
    send(&mut g, &r, train.clone());
    assert_eq!(g.history.orders.len(), base + 2);
    assert!(g.s.sites[0].queue.is_empty());
    for (i, a) in g.history.orders[base..].iter().enumerate() {
        assert!(matches!(a.input,Order::Train{site,..} if site==ids[i]))
    }
    send(&mut g, &r, json!({"op":"cancel","slot":0}));
    assert!(g.s.sites[1].queue.is_empty());
    assert_eq!(g.s.sites[2].queue.len(), 1);
    send(&mut g, &r, json!({"op":"undo"}));
    assert_eq!(g.s.sites.len(), 3);
    assert!(g.s.sites.iter().all(|b| b.queue.is_empty()));
    send(&mut g, &r, train);
    run(&mut g, &r, 220);
    assert_eq!(g.s.soldier_count(), 6);
    let mut back = Sim::default();
    back.start(&r, 3, 1., false);
    for cmd in &g.history.orders {
        while back.s.step + 1 < cmd.step {
            back.step(&r)
        }
        back.playback(&r, &mut [cmd.clone()]).unwrap();
    }
    while back.s.step < g.s.step {
        back.step(&r)
    }
    assert_eq!(crate::digest::full(&g.s), crate::digest::full(&back.s));
    select(&mut g, &r, &[ids[0], keep, ids[1]]);
    send(&mut g, &r, json!({"op":"undo"}));
    assert_eq!(g.s.sites.len(), 1);
    assert_eq!(g.s.sites[0].id, keep);
    assert!(g.ui.wards.is_empty());
}
#[test]
fn a_full_first_barracks_does_not_block_its_neighbour() {
    let (r, mut g, ids) = schools();
    select(&mut g, &r, &[ids[1], ids[0]]);
    g.s.sites[1].queue = vec![UnitKind::RANGER; r.build.queue];
    g.s.units.clear();
    let message = |g: &Sim| serde_json::from_str::<serde_json::Value>(&g.summary(&r)).unwrap();
    let before = g.history.orders.len();
    let train = json!({"op":"train","k":"core:ranger-unit"});
    assert_eq!(message(&g)["console"]["workshops"]["ready"], 2);
    send(&mut g, &r, train.clone());
    assert_eq!(g.s.sites[2].queue.len(), 1);
    assert_eq!(g.history.orders.len(), before + 1);
    g.s.seats[g.s.acting].gold = 0;
    let result = g.command(&r, &train.to_string());
    assert_eq!(result, Err("训练队列已满"));
    assert_eq!(g.history.orders.len(), before + 1);
}
#[test]
fn the_flag_and_the_recruit_follow_a_friendly_unit_then_revert_to_the_click() {
    let (r, mut g, ids) = schools();
    select(&mut g, &r, &ids);
    let id = g.s.units[0].id;
    let banner = json!({"op":"rally","p":[4,3],"unit":id});
    send(&mut g, &r, banner.clone());
    let save = g.save();
    g.load(&r, &save).unwrap();
    let next = P(-5., 7.);
    g.s.units[0].pos = next;
    let shown: serde_json::Value = serde_json::from_str(&g.summary(&r)).unwrap();
    for i in [1, 2] {
        assert_eq!(shown["sites"][i]["rally"], json!(next));
        assert_eq!(shown["sites"][i]["follow"], id);
        g.s.sites[i].trained = u32::MAX - 1;
    }
    send(&mut g, &r, json!({"op":"train","k":"core:ranger-unit"}));
    g.production(&r);
    for u in g.s.units.iter().rev().take(2) {
        assert_eq!(u.goal, Some(next))
    }
    g.s.units[0].hp = 0.;
    assert!(g.command(&r, &banner.to_string()).is_err());
    let shown: serde_json::Value = serde_json::from_str(&g.summary(&r)).unwrap();
    assert!(shown["sites"][1]["follow"].is_null());
    assert_eq!(shown["sites"][1]["rally"], json!(P(4., 3.)));
    g.s.units[0].hp = 1.;
    g.s.units[0].seat = g.s.raider();
    assert!(g.command(&r, &banner.to_string()).is_err());
    send(&mut g, &r, json!({"op":"move","p":[4,5]}));
    assert!(g.s.sites[1..].iter().all(|b| b.rally_unit.is_none()));
}
fn add(g: &mut Sim, r: &Rules, k: Building, p: P, hp: f32) -> u32 {
    let id = g.s.next();
    let seat = g.s.acting;
    let max = g.s.seats[seat].tech.max_hp(r, k);
    g.s.sites.push(Site { id, seat, k, p, hp: hp * max, ..Site::default() });
    id
}
#[test]
fn selected_walls_share_a_quote_across_a_gate_and_repair_worst_first() {
    let (r, mut g) = setup();
    let mut wall = |x, hp| add(&mut g, &r, Building::STONE, P(x, 8.5), hp);
    let a = wall(3.5, 0.6);
    let b = wall(7.5, 0.2);
    let c = wall(2.5, 0.9);
    let gate = add(&mut g, &r, Building::GATE, P(5.5, 8.5), 1.);
    add(&mut g, &r, Building::WOOD, P(8.5, 9.5), 0.3);
    g.field.rebuild(&g.s, &r);
    select(&mut g, &r, &[gate, a, c]);
    assert_eq!(g.repair_list(&r, &[a], false), [b, a, c]);
    assert_eq!(g.repair_list(&r, &[a, gate, c], false), [b, a, c]);
    let view: serde_json::Value = serde_json::from_str(&g.summary(&r)).unwrap();
    assert_eq!(view["console"]["selectedBill"][0], 3);
    let (gold, wood) = g.repair_quote(&r, b).unwrap();
    g.s.seats[g.s.acting].gold = gold;
    g.s.seats[g.s.acting].wood = wood;
    send(&mut g, &r, json!({"op":"repair"}));
    assert!(g.s.sites[2].repair.is_some());
    assert!(g.s.sites[1].repair.is_none());
    assert_eq!(g.history.orders.len(), 1);
}
#[test]
fn city_repairs_do_not_keep_the_deputy_out_after_work_finishes() {
    let (r, mut g) = setup();
    let a = add(&mut g, &r, Building::WOOD, P(6.5, 8.5), 0.7);
    let b = add(&mut g, &r, Building::WOOD, P(7.5, 8.5), 0.7);
    let seat = g.s.acting;
    g.field.rebuild(&g.s, &r);
    send(&mut g, &r, json!({"op":"deputy","level":3,"on":true,"delay":"never"}));
    send(&mut g, &r, json!({"op":"control","sites":[a],"ai":false}));
    g.s.sites[0].hp = 1.;
    g.s.seats[seat].gold = 5;
    g.s.seats[seat].wood = 5;
    send(&mut g, &r, json!({"op":"mend_all"}));
    assert!(g.s.seats[seat].ai.held(b));
    assert!(g.s.sites[0].repair.is_none());
    let saved = g.save();
    g.load(&r, &saved).unwrap();
    for _ in 0..HZ * 12 {
        g.s.step += 1;
        g.production(&r);
        g.return_idle(&r)
    }
    assert!(!g.s.seats[seat].ai.held(b));
    assert!(g.s.seats[seat].ai.held(a));
}
#[test]
fn multi_upgrade_cannot_turn_a_newly_raised_stone_wall_into_a_gate() {
    let (r, mut g) = setup();
    let mut walls = vec![];
    for x in [4.5, 5.5, 6.5, 9.5] {
        walls.push(add(&mut g, &r, Building::WOOD, P(x, 8.5), 1.))
    }
    add(&mut g, &r, Building::BARRACKS, P(-6., 1.), 1.);
    g.field.rebuild(&g.s, &r);
    select(&mut g, &r, &walls);
    send(&mut g, &r, json!({"op":"upgrade"}));
    assert_eq!(g.history.orders.len(), 2);
    assert_eq!(g.s.sites.iter().filter(|b| b.k == Building::STONE).count(), 4);
    assert!(g.s.sites.iter().all(|b| b.k != Building::GATE));
}

#[test]
fn a_corner_flame_uses_the_well_and_the_fuel_after_ignition() {
    let (r, mut g) = setup();
    let k = Building::BARRACKS;
    let pos = P(6., 1.);
    let id = add(&mut g, &r, k, pos, 0.35);
    let cell = crate::space::footprint(pos, r.buildings[k].dims(false)).next().unwrap();
    assert_ne!(cell, pos.cell());
    let i = g.site_index(id).unwrap();
    let tick = ticks(r.climate.fire.tick);
    g.s.step = tick - 1;
    g.s.sites[i].heat = r.build.ignite_heat * 0.4;
    g.s.sites[i].left = HZ + 1;
    g.s.sites[i].duration = 2 * HZ;
    let state = |g: &Sim| serde_json::from_str::<serde_json::Value>(&g.summary(&r)).unwrap()["sites"][i].clone();
    let v = state(&g);
    assert_eq!(v["heat"], json!(0.4f32));
    assert!((v["buildLeft"].as_f64().unwrap() - 1.1).abs() < 0.001);
    g.s.sites[i].left = 0;
    g.s.land.flame.insert(cell, crate::climate::Flame { fuel: 4, safe: false, tree: false });
    assert_eq!(state(&g)["burning"], true);
    let with_well = g.save();
    let expected = g.fire_left(&r, &g.s.sites[i]);
    assert!(expected > tick * 4);
    for _ in 0..expected - 1 {
        g.s.step += 1;
        g.fire_step(&r)
    }
    assert!(g.s.land.flame.contains_key(&cell));
    g.s.step += 1;
    g.fire_step(&r);
    assert!(g.s.land.flame.is_empty());
    g.load(&r, &with_well).unwrap();
    add(&mut g, &r, Building::WELL, P(6., 5.), 1.);
    assert_eq!(g.fire_left(&r, &g.s.sites[i]), 1);
    g.s.step += 1;
    g.fire_step(&r);
    assert!(g.s.land.flame.is_empty());
}
#[test]
fn a_landmark_reports_unbroken_packs_unclaimed_sites_and_the_correct_share() {
    let (r, mut g) = setup();
    let rows =
        |g: &Sim| serde_json::from_str::<serde_json::Value>(&g.summary(&r)).unwrap()["console"]["realms"].clone();
    for (key, expected) in [(0, 3.), (6, 1.5)] {
        g.expedition(&r, key, r.maps[key].home, 1., false, 0).unwrap();
        let layer = &r.maps[key].layer;
        let d = &layer.domains[0];
        let v = &rows(&g)[0];
        assert_eq!(v[0], true);
        assert_eq!(v[1], false);
        assert_eq!(v[5].as_f64(), Some(expected));
        assert_eq!(v[3].as_u64().unwrap() as usize, d.camps.iter().filter(|&&j| g.s.camps[j].left > 0).count());
        assert_eq!(
            v[4].as_u64().unwrap() as usize,
            d.sites.iter().filter(|&&j| layer.sites[j].kind != crate::frontier::defs::Kind::Seat).count()
        );
        for &i in &d.camps {
            g.s.camps[i].left = 0
        }
        for &i in &d.sites {
            g.s.seats[g.s.acting].frontier.claims[i].own = true
        }
        g.domain_step(&r);
        assert_eq!(rows(&g)[0][1], true);
    }
}

#[test]
fn building_icons_focus_a_kind_filter_move_and_remove_selected_ids_only() {
    let (r, mut g, ids) = schools();
    let keep = g.s.sites[0].id;
    select(&mut g, &r, &[ids[0], ids[1], keep]);
    let gesture = |id: u32, mode: &str| json!({"op":"ward","id":id,"mode":mode});
    let before = g.history.orders.len();
    send(&mut g, &r, gesture(ids[0], "focus"));
    assert_eq!(g.ui.site, ids[0]);
    assert_eq!(g.ui.wards.len(), 3);
    send(&mut g, &r, gesture(ids[1], "only"));
    assert_eq!(g.ui.site, ids[1]);
    assert_eq!(g.ui.wards.len(), 2);
    assert!(g.command(&r, &gesture(keep, "one").to_string()).is_err());
    send(&mut g, &r, gesture(ids[1], "drop"));
    assert_eq!(g.ui.site, ids[0]);
    assert_eq!(g.ui.wards.len(), 1);
    select(&mut g, &r, &ids);
    send(&mut g, &r, gesture(ids[1], "one"));
    assert_eq!(g.ui.site, ids[1]);
    assert_eq!(g.ui.wards.len(), 1);
    assert_eq!(g.history.orders.len(), before);
}
