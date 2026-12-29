//! Verify blueprint reservations, drag conflicts and rebuilding.
use super::*;
#[test]
fn blueprints_reserve_space_without_charge_and_execute_after_review() {
    let (r, mut g) = setup();
    let me = g.s.acting;
    let plan = json!({"op":"blueprint","draft":{"action":"add","p":[6,6],"k":"core:barracks"}});
    reject(&mut g, &r, plan.clone());
    send(&mut g, &r, json!({"op":"deputy","on":true,"level":2}));
    let start = g.s.seats[me].gold;
    for p in [[6., 0.], [6., 6.5], [1000., 0.]] {
        reject(&mut g, &r, json!({"op":"blueprint","draft":{"action":"add","p":p,"k":"core:barracks"}}));
    }
    send(&mut g, &r, plan.clone());
    reject(&mut g, &r, plan.clone());
    assert_eq!(g.s.seats[me].gold, start);
    assert_eq!(g.s.sites.len(), 1);
    send(&mut g, &r, json!({"op":"blueprint","draft":{"action":"remove","p":[6.1,6.2]}}));
    assert!(control(&g).plans.is_empty());
    send(&mut g, &r, plan);
    send(&mut g, &r, json!({"op":"blueprint","draft":{"action":"recommend"}}));
    assert!(mind(&g).reviewing() && control(&g).plans.len() >= 3);
    reject(&mut g, &r, json!({"op":"blueprint","draft":{"action":"recommend"}}));
    advance(&mut g, &r, HZ * 2);
    assert_eq!(g.s.sites.len(), 1);
    roundtrip(&g, &r);
    send(&mut g, &r, json!({"op":"blueprint","draft":{"action":"accept"}}));
    advance(&mut g, &r, 2 * HZ);
    assert!(g.s.sites.iter().any(|b| b.k == Building::BARRACKS && b.p == P(6., 6.)));
    assert!(!control(&g).plans.iter().any(|p| p.p == P(6., 6.)));
    roundtrip(&g, &r);
}
#[test]
fn a_drag_skips_the_gate_and_existing_plots_without_spending_or_leaking_hidden_terrain() {
    let (r, mut g) = setup();
    let seat = g.s.acting;
    send(&mut g, &r, json!({"op":"deputy","level":2,"on":false}));
    let start = (g.s.seats[seat].gold, g.s.seats[seat].wood);
    let line = json!({"op":"blueprint","draft":{"action":"add","k":"core:wall","p":[-7.5,-7.5],"q":[7.5,-7.5]}});
    send(&mut g, &r, line.clone());
    let plans = &control(&g).plans;
    assert!(!plans.is_empty() && plans.len() < 16 && plans.iter().all(|q| q.p.0.abs() >= 1.5));
    assert!(plans.windows(2).all(|pair| pair[0].p.0 < pair[1].p.0));
    reject(&mut g, &r, line);
    assert_eq!((g.s.seats[seat].gold, g.s.seats[seat].wood), start);
    advance(&mut g, &r, 2);
    roundtrip(&g, &r);
    let side = g.s.width() / r.region.vision.cell;
    let eyes = &mut g.s.seats[seat].eyes;
    eyes.n = side;
    eyes.mask = vec![0; side * side];
    let q = P(25.5, 25.5);
    let enemy = g.s.raider();
    g.s.spawn(&r, enemy, UnitKind::WALKER, q, true);
    send(&mut g, &r, json!({"op":"blueprint","draft":{"action":"add","k":"core:wall","p":q}}));
    assert!(!control(&g).plans.last().unwrap().executable(&g, &r));
}

#[test]
fn manual_rebuild_is_available_after_the_next_occupancy_refresh() {
    let (r, mut g) = setup();
    let me = g.s.acting;
    g.s.seats[me].gold = 1000;
    g.s.seats[me].wood = 500;
    let at = P(-6., 6.);
    g.build(&r, Building::BARRACKS, at, false).unwrap();
    let old = g.s.sites.last_mut().unwrap();
    let id = old.id;
    old.left = 0;
    old.hp = 0.;
    let tick = g.s.step;
    g.losses(&r);
    assert!(g.placement(&r, Building::BARRACKS, at, false).is_err());
    g.step(&r);
    g.build(&r, Building::BARRACKS, at, false).unwrap();
    assert_eq!(g.s.step, tick + 1);
    assert_eq!(g.s.sites.iter().filter(|b| b.p == at).count(), 1);
    assert_ne!(g.s.sites.last().unwrap().id, id);
}

#[test]
fn maintenance_rebuilds_the_same_plot_only_after_the_delay() {
    let (r, mut g) = setup();
    let me = g.s.acting;
    send(&mut g, &r, json!({"op":"deputy","level":1,"on":true}));
    advance(&mut g, &r, HZ * 5);
    assert_eq!(g.s.sites.len(), 1);
    g.s.seats[me].gold = 1000;
    g.s.seats[me].wood = 500;
    let p = P(-6., 6.);
    g.build(&r, Building::BARRACKS, p, false).unwrap();
    let id = g.s.sites[1].id;
    g.s.sites[1].hp = 0.;
    g.losses(&r);
    assert_eq!(control(&g).ruins.len(), 1);
    advance(&mut g, &r, HZ * r.deputy.rebuild_delay - 1);
    assert_eq!(g.s.sites.len(), 1);
    advance(&mut g, &r, 2 * HZ);
    assert!(g.s.sites.iter().any(|b| b.id != id && b.p == p && b.k == Building::BARRACKS));
    assert!(control(&g).ruins.is_empty());
    g.s.sites[1].hp = 0.;
    g.losses(&r);
    send(&mut g, &r, json!({"op":"deputy","on":false}));
    assert!(control(&g).ruins.is_empty());
}
