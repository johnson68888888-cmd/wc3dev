use super::*;
use crate::tests::setup;
use serde_json::{Value, json};
fn send(g: &mut Sim, r: &Rules, input: Value) {
    g.command(r, &input.to_string()).unwrap()
}
fn state(g: &Sim) -> String {
    g.keys.using(|| serde_json::to_string(&g.s).unwrap())
}
fn reject(g: &mut Sim, r: &Rules, input: Value) {
    g.settle();
    let before = state(g);
    let count = g.history.orders.len();
    assert!(g.command(r, &input.to_string()).is_err(), "{input}");
    assert_eq!(count, g.history.orders.len());
    assert!(state(g) == before, "rejected {input} mutated the simulation")
}
fn advance(g: &mut Sim, r: &Rules, n: u32) {
    for _ in 0..n {
        g.step(r)
    }
}
fn mind(g: &Sim) -> &Mind {
    &g.s.seats[g.s.acting].ai
}
fn control(g: &Sim) -> &Control {
    mind(g).control.as_deref().unwrap()
}
fn roundtrip(g: &Sim, r: &Rules) {
    let mut other = Sim::default();
    other.load(r, &g.save()).unwrap();
    assert!(state(g) == state(&other));
    let text = g.recording().unwrap();
    other.replay(r, &text, |_| {}).unwrap();
    assert!(state(g) == state(&other));
}

#[test]
fn options_are_atomic_and_pilot_survives_a_leave_from_full_control() {
    let (r, mut g) = setup();
    for (k, v) in [("delay", 7), ("reserve", 3000), ("keep", 99), ("level", 0), ("level", 5)] {
        reject(&mut g, &r, json!({"op":"deputy",k:v,"style":"army"}))
    }
    for (i, style) in r.deputy.styles.iter().enumerate() {
        send(&mut g, &r, json!({"op":"deputy","style":style.id,"level":i+1,"on":true,"reserve":250,"keep":1}));
        assert_eq!(mind(&g).level(), (i + 1) as i8);
        assert_eq!(mind(&g).goals(&r).unwrap().summon, style.summon);
        assert_eq!(mind(&g).money(&r), (if i == 2 { 250 } else { 100 }, 50));
    }
    send(&mut g, &r, json!({"op":"hero_pilot","on":true,"choose":false}));
    send(&mut g, &r, json!({"op":"deputy","level":4}));
    assert!(mind(&g).deputy.enabled(Domain::Hero) && !control(&g).choose);
    reject(&mut g, &r, json!({"op":"hero_pilot","on":false}));
    send(&mut g, &r, json!({"op":"deputy","on":false}));
    assert!(mind(&g).deputy.enabled(Domain::Hero));
    assert_eq!(mind(&g).level(), 0);
    advance(&mut g, &r, HZ * 5);
    assert_eq!(g.s.sites.len(), 1, "pilot alone cannot found an altar");
    send(&mut g, &r, json!({"op":"hero_pilot","on":false}));
    send(&mut g, &r, json!({"op":"deputy","level":4,"on":true}));
    send(&mut g, &r, json!({"op":"deputy","level":2}));
    assert!(!mind(&g).deputy.enabled(Domain::Hero));
    advance(&mut g, &r, 2);
    roundtrip(&g, &r);
}

#[test]
fn soldiers_and_sites_can_be_held_and_returned_individually() {
    let (r, mut g) = setup();
    let a = g.s.units[0].id;
    let b = g.s.units[1].id;
    let cc = g.s.sites[0].id;
    reject(&mut g, &r, json!({"op":"control","units":[a],"ai":false}));
    send(&mut g, &r, json!({"op":"deputy","level":4,"delay":"never"}));
    for ids in [vec![a, a], vec![a, cc], vec![a, g.s.next_id + 10]] {
        reject(&mut g, &r, json!({"op":"control","units":ids,"ai":false}));
    }
    send(&mut g, &r, json!({"op":"control","units":[a,b],"sites":[cc],"ai":false}));
    send(&mut g, &r, json!({"op":"control","units":[b],"ai":true}));
    assert!(mind(&g).held(a) && mind(&g).held(cc) && !mind(&g).held(b));
    advance(&mut g, &r, 16 * HZ);
    assert!(mind(&g).held(a) && mind(&g).held(cc) && !g.s.units[0].hold);
    send(&mut g, &r, json!({"op":"control","sites":[cc],"ai":true}));
    assert!(mind(&g).held(a) && !mind(&g).held(cc));
    send(&mut g, &r, json!({"op":"hold","units":[b]}));
    assert!(mind(&g).held(b));
    advance(&mut g, &r, 2);
    roundtrip(&g, &r);
    send(&mut g, &r, json!({"op":"control","all":true,"ai":true}));
    assert!(g.manual().is_empty());
}
#[test]
fn idle_return_waits_for_stand_down_and_only_counts_idle_time() {
    let (r, mut g) = setup();
    let a = g.s.units[0].id;
    let b = g.s.units[1].id;
    send(&mut g, &r, json!({"op":"deputy","level":4}));
    send(&mut g, &r, json!({"op":"stop","units":[a]}));
    send(&mut g, &r, json!({"op":"hold","units":[b]}));
    advance(&mut g, &r, 15 * HZ - 1);
    assert!(mind(&g).held(a) && mind(&g).held(b));
    advance(&mut g, &r, 2);
    assert!(!mind(&g).held(a) && mind(&g).held(b));
    send(&mut g, &r, json!({"op":"stop","units":[b]}));
    advance(&mut g, &r, HZ);
    assert!(mind(&g).held(b));
    send(&mut g, &r, json!({"op":"deputy","delay":0}));
    advance(&mut g, &r, 1);
    assert!(!mind(&g).held(b));
}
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
fn both_ministers_respect_the_toggle_and_cast_on_just_one_patient() {
    let (r, mut g) = setup();
    let ivory: UnitKind = r.keys.using(|| serde_json::from_value(json!("core:hire-ivory-priestess")).unwrap());
    let me = g.s.acting;
    let at = P(15., 15.);
    for k in [UnitKind::PRIEST, ivory] {
        g.start(&r, 3, 1., false);
        g.s.units.clear();
        for kind in [k, UnitKind::GUARD, UnitKind::GUARD, UnitKind::GUARD] {
            g.s.spawn(&r, me, kind, at, false)
        }
        g.s.spawn(&r, g.s.raider(), UnitKind::WALKER, at, true);
        for (i, p) in [(1, 0.6), (2, 0.25), (3, 0.25), (4, 0.1)] {
            let u = &mut g.s.units[i];
            u.hp = u.max * p
        }
        g.near.rebuild(&g.s.units);
        let id = g.s.units[0].id;
        let patient = g.s.units[2].hp;
        let regen = g.stats(&r, &g.s.units[2]).regen * DT;
        let set = |on| json!({"op":"priest_heal","on":on,"units":[id]});
        send(&mut g, &r, set(false));
        g.s.step = HZ;
        g.weapons(&r);
        assert_eq!(g.s.units[2].hp, patient + regen);
        assert!(g.s.units[0].heal_ready.is_none());
        send(&mut g, &r, set(true));
        g.weapons(&r);
        assert_eq!(g.s.units[2].hp, patient + regen + 25. + regen);
        assert_eq!(g.s.units[3].hp, patient + regen + regen);
        assert_eq!(g.s.units[0].heal_ready, Some(3 * HZ));
        g.s.step = 2 * HZ;
        g.weapons(&r);
        assert_eq!(g.s.units[3].hp, patient + regen + regen + regen);
        g.s.step = 3 * HZ;
        g.weapons(&r);
        assert_eq!(g.s.units[3].hp, patient + regen + regen + regen + 25. + regen);
    }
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
#[test]
fn single_hero_has_longer_grace_and_receives_half_the_heal() {
    let (r, mut g) = setup();
    let me = g.s.acting;
    let pos = P(-15., 15.);
    g.s.units.clear();
    g.s.spawn(&r, me, UnitKind::PRIEST, pos, false);
    g.s.spawn(&r, me, HERO, pos, false);
    g.hero_spawned(&r, HERO);
    g.near.rebuild(&g.s.units);
    let hero = g.s.units[1].id;
    g.s.step = HZ;
    g.s.units[1].hp = 50.;
    let regen = g.stats(&r, &g.s.units[1]).regen * DT;
    g.weapons(&r);
    assert_eq!(g.s.units[1].hp, 50. + 12.5 + regen);
    send(&mut g, &r, json!({"op":"hero_pilot","on":true}));
    send(&mut g, &r, json!({"op":"control","units":[hero],"ai":false}));
    assert!(mind(&g).held(hero));
    assert!(!g.deputy_accepts(&Order::Learn { slot: 0 }));
    g.s.step += 30 * HZ - 1;
    g.return_idle(&r);
    assert!(mind(&g).held(hero));
    g.s.step += 1;
    g.return_idle(&r);
    assert!(!mind(&g).held(hero));
    assert!(g.deputy_accepts(&Order::Learn { slot: 0 }));
}
#[test]
fn deputy_policy_rejects_bad_reservations_or_unusable_plans() {
    let (mut r, _) = setup();
    assert!(r.deputy.valid());
    r.deputy.keeps[0].wood = -1;
    assert!(!r.deputy.valid());
    r.deputy.keeps[0].wood = 0;
    r.deputy.hero.plans[0].skills = [0; 4];
    assert!(!r.deputy.valid());
}

#[test]
fn achievements_count_live_full_steps_only_and_allow_exactly_half() {
    let (r, mut g) = setup();
    send(&mut g, &r, json!({"op":"deputy","on":true,"level":4}));
    advance(&mut g, &r, HZ);
    send(&mut g, &r, json!({"op":"pause","paused":true}));
    advance(&mut g, &r, HZ);
    assert_eq!(control(&g).full_steps, HZ);
    send(&mut g, &r, json!({"op":"pause","paused":false}));
    send(&mut g, &r, json!({"op":"deputy","on":false}));
    send(&mut g, &r, json!({"op":"hero_pilot","on":true}));
    advance(&mut g, &r, HZ - 1);
    assert!(control(&g).delegated(g.s.step));
    roundtrip(&g, &r);
    advance(&mut g, &r, 1);
    assert!(!control(&g).delegated(g.s.step));
}

#[test]
fn maintenance_only_adds_housing_for_a_live_training_queue() {
    let (r, mut g) = setup();
    let me = g.s.acting;
    g.s.seats[me].gold = 1000;
    g.s.seats[me].wood = 500;
    g.build(&r, Building::BARRACKS, P(-6., 6.), false).unwrap();
    let id = g.s.sites[1].id;
    g.s.sites[1].left = 0;
    let (used, cap) = g.population(&r);
    let k = UnitKind::RANGER;
    assert_eq!(r.units[k].pop, 1);
    for i in used..cap - 1 {
        g.s.spawn(&r, me, k, P(6., i as f32), false);
    }
    send(&mut g, &r, json!({"op":"deputy","level":1,"on":true}));
    let homes = |g: &Sim| g.s.sites.iter().filter(|b| b.seat == me && b.k == Building::HOUSE).count();
    advance(&mut g, &r, 2 * HZ);
    assert_eq!(homes(&g), 0);
    g.submit(&r, me, Order::Train { k, site: id }).unwrap();
    advance(&mut g, &r, 3 * HZ);
    assert_eq!(homes(&g), 1);
    assert!(!g.s.sites.last().unwrap().ready());
}
