//! Motion, squad identity and queued targets share the ordinary command path and the campaign save codec.
use super::*;
use glam::Vec3;
fn field() -> (crate::tests::Book, Sim) {
    let (r, mut g) = setup();
    g.s.units.clear();
    g.s.waves[0].next = 99999;
    g.s.seats[g.s.acting].gold = 30000;
    g.s.seats[g.s.acting].wood = 30000;
    g.s.spawn(&r, g.s.acting, UnitKind::RANGER, P(1., 7.), false);
    send(&mut g, &r, json!({"op":"all"}));
    (r, g)
}
#[test]
fn numeric_groups_support_assignment_addition_and_stable_ids() {
    let (r, mut g) = field();
    let first = g.s.units[0].id;
    send(&mut g, &r, json!({"op":"squad","store":true,"number":9}));
    g.s.spawn(&r, g.s.acting, UnitKind::GUARD, P(3., 7.), false);
    let second = g.s.units[1].id;
    send(&mut g, &r, json!({"op":"pick","id":second}));
    send(&mut g, &r, json!({"op":"squad","store":true,"number":1}));
    send(&mut g, &r, json!({"op":"squad","store":false,"number":9,"add":true}));
    assert_eq!(g.s.units.iter().filter(|u| g.marked(u)).count(), 2);
    send(&mut g, &r, json!({"op":"squad","store":true,"number":5}));
    send(&mut g, &r, json!({"op":"squad","store":false,"number":9}));
    assert!(g.marked(&g.s.units[0]) && !g.marked(&g.s.units[1]));
    assert_eq!(first, g.s.units[0].id);
    g.s.units[0].hp = 0.;
    g.losses(&r);
    send(&mut g, &r, json!({"op":"home"}));
    let save = g.save();
    for n in [0, 9, 10] {
        assert!(g.command(&r, &json!({"op":"squad","number":n,"store":false}).to_string()).is_err());
        assert_eq!(g.save(), save)
    }
    assert!(g.restore(&r, &save));
    send(&mut g, &r, json!({"op":"squad","number":5,"store":false}));
    assert!(g.s.units.iter().any(|u| g.marked(u) && u.id == second));
}
#[test]
fn attack_a_specific_unit_then_resume_and_restore() {
    let (r, mut g) = field();
    for x in [4., 10.] {
        g.s.spawn(&r, g.s.raider(), UnitKind::WALKER, P(x, 7.), false);
        let u = g.s.units.last_mut().unwrap();
        u.hp = 1.;
        u.stun = 300;
    }
    let id = g.s.units[2].id;
    send(&mut g, &r, json!({"op":"attack","id":id}));
    send(&mut g, &r, json!({"op":"move","p":[0,14],"queued":true}));
    g.step(&r);
    assert_eq!(g.s.shots[0].id, id);
    let start = g.save();
    run(&mut g, &r, 100);
    assert!(g.s.units[0].pos.dist2(P(0., 14.)) < 0.15);
    let end = g.save();
    assert!(g.restore(&r, &start));
    run(&mut g, &r, 100);
    assert_eq!(end, g.save());
}
#[test]
fn attack_move_engages_while_plain_movement_passes() {
    let (r, mut g) = field();
    g.s.spawn(&r, g.s.raider(), UnitKind::WALKER, P(10., 10.), false);
    g.s.units[1].stun = 600;
    let save = g.save();
    for intent in ["move", "assault", "patrol"] {
        assert!(g.restore(&r, &save));
        send(&mut g, &r, json!({"op":"move","kind":intent,"p":[26,7]}));
        run(&mut g, &r, 12);
        if intent == "move" {
            assert_eq!(g.s.units[0].swing, 0);
            assert!(g.s.units[0].pos.0 > 2.)
        } else {
            assert!(g.s.units[0].swing > 0);
            assert_eq!(g.s.units[0].pos.0, 1.);
            g.s.units[1].hp = 0.;
            run(&mut g, &r, 16);
            assert!(g.s.units[0].pos.0 > 2.)
        }
    }
}
#[test]
fn patrol_returns_then_halt_clears_future_attacks() {
    let (r, mut g) = field();
    send(&mut g, &r, json!({"op":"move","kind":"patrol","p":[7,7]}));
    let mut max = 1f32;
    let mut back = 10f32;
    for _ in 0..120 {
        g.step(&r);
        let x = g.s.units[0].pos.0;
        max = max.max(x);
        if max > 6.75 {
            back = back.min(x)
        }
    }
    assert!(max > 6.75 && back < 1.25, "{max}, {back}");
    send(&mut g, &r, json!({"op":"hold"}));
    let pos = g.s.units[0].pos;
    run(&mut g, &r, 70);
    assert_eq!(pos, g.s.units[0].pos);
    assert!(g.s.units[0].hold && !g.s.tactics.active(g.s.units[0].id));
}
#[test]
fn queued_path_respects_the_limit_and_keeps_melee_in_front() {
    let (r, mut g) = field();
    g.s.spawn(&r, g.s.acting, UnitKind::GUARD, P(-1., 7.), false);
    send(&mut g, &r, json!({"op":"all"}));
    send(&mut g, &r, json!({"op":"move","p":[0,20]}));
    for _ in 0..r.soldier.queue_cap {
        send(&mut g, &r, json!({"op":"move","p":[0,20],"queued":true}));
    }
    let snapshot = g.save();
    assert!(g.command(&r, r#"{"op":"move","p":[0,20],"queued":true}"#).is_err());
    assert_eq!(snapshot, g.save());
    run(&mut g, &r, 170);
    assert!((g.s.units[1].pos.1 - 20.).abs() < 0.4);
    assert!((g.s.units[0].pos.1 - 20. + r.soldier.formation).abs() < 0.4);
}
#[test]
fn click_and_focus_cannot_leak_unseen_foes() {
    let (r, mut g) = field();
    g.expedition(&r, 0, r.maps[0].home, 1., true, 0).unwrap();
    let enemy = g.s.units.iter().find(|u| u.seat != g.s.acting && !g.s.visible(u.pos)).unwrap();
    let (id, p) = (enemy.id, enemy.pos);
    let height = g.height(p);
    let eye = Vec3::new(p.0, height + 12., p.1);
    let ray = Vec3::new(0., -1., 0.);
    assert_eq!(g.pick_actor(&r, eye, ray, 0., true), 0);
    send(&mut g, &r, json!({"op":"all"}));
    assert!(g.command(&r, &json!({"op":"pick","id":id}).to_string()).is_err());
    assert!(g.command(&r, &json!({"op":"attack","id":id}).to_string()).is_err());
    g.s.units[0].pos = p;
    g.vision(&r);
    assert!(g.pick_actor(&r, eye, ray, 0., true) < 0);
    g.command(&r, &json!({"op":"pick","id":id}).to_string()).unwrap();
    let panel: serde_json::Value = serde_json::from_str(&g.summary(&r)).unwrap();
    assert_eq!(panel["orders"]["inspect"]["id"], id);
    assert_eq!(panel["count"], 0)
}
#[test]
fn formation_routes_share_one_field_around_a_wall() {
    let (r, mut g) = field();
    g.s.units.clear();
    for i in 0..36 {
        g.s.spawn(&r, g.s.acting, UnitKind::RANGER, P(-12. + (i % 6) as f32, 10. + (i / 6) as f32), false)
    }
    g.rampart(&r, Building::WOOD, P(0.5, 3.5), P(0.5, 20.5), false).unwrap();
    send(&mut g, &r, json!({"op":"all"}));
    send(&mut g, &r, json!({"op":"move","p":[17,12]}));
    run(&mut g, &r, 420);
    assert!(g.field.routes.len() <= 1);
    let reached = g.s.units.iter().filter(|u| u.pos.0 > 7.).count();
    assert_eq!(reached, 36, "actors on far side")
}
#[test]
fn far_wings_take_slots_outside_the_direct_chase_radius() {
    let (r, mut g) = field();
    g.s.units.clear();
    for i in 0..484 {
        g.s.spawn(&r, g.s.acting, UnitKind::RANGER, P(-50. + (i % 22) as f32 * 1.3, 12. + (i / 22) as f32 * 1.3), false)
    }
    send(&mut g, &r, json!({"op":"all"}));
    send(&mut g, &r, json!({"op":"move","p":[44,26]}));
    run(&mut g, &r, 690);
    assert!(g.field.routes.len() <= 1);
    let n = g.s.units.iter().filter(|u| u.pos.0 < 20. && u.pos.0 > 13.).count();
    assert!(n > 40, "long tail {n}");
    let stalled = g.s.units.iter().filter(|u| u.goal.is_some()).count();
    assert_eq!(stalled, 0);
}
#[test]
fn restored_orders_do_not_bypass_a_fogged_or_stale_target() {
    let (r, mut g) = field();
    g.s.spawn(&r, g.s.raider(), UnitKind::WALKER, P(-4., 12.), false);
    let id = g.s.units[1].id;
    send(&mut g, &r, json!({"op":"attack","id":id}));
    let saved = g.save();
    let mut value: serde_json::Value = serde_json::from_str(&saved).unwrap();
    let key = g.s.units[0].id.to_string();
    value["state"]["tactics"]["plans"][&key]["current"]["slot"] = json!([500, 200]);
    assert!(!g.restore(&r, &value.to_string()));
    assert_eq!(g.save(), saved);
    g.s.units.pop();
    g.step(&r);
    assert!(!g.s.tactics.active(g.s.units[0].id));
}
#[test]
fn recruits_use_the_side_lane_if_the_normal_exit_looks_through_a_wall() {
    let (r, mut g) = field();
    let seat = g.s.acting;
    let door = P(1.5, 7.5);
    let ahead = r.build.rally_ahead;
    let goal = door.offset(0., ahead);
    assert_eq!(g.field.exit(seat, door, 0., ahead), Some(goal));
    g.rampart(&r, Building::WOOD, P(-5.5, 8.5), P(6.5, 8.5), false).unwrap();
    assert!(g.field.free(goal));
    let alternate = g.field.exit(seat, door, 0., ahead).unwrap();
    assert_ne!(alternate, goal);
    assert_eq!(alternate.1, door.1);
    g.s.units[0].pos = door;
    g.s.units[0].goal = Some(alternate);
    run(&mut g, &r, 100);
    assert!(g.s.units[0].goal.is_none() && g.s.units[0].pos.dist2(alternate) < 1.);
}
