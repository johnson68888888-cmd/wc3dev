//! Inventory, supplies and gear persistence tests.
use super::*;
use crate::math;
fn opening() -> (crate::tests::Book, Sim) {
    let (r, mut g) = setup();
    g.trial(&r, HERO);
    g.s.units.truncate(1);
    g.near.rebuild(&g.s.units);
    assert!(g.s.trading(&r));
    (r, g)
}
#[test]
fn belt_stack_move_shared_cd_and_read() {
    let (r, mut g) = opening();
    let potion = &r.stores.items[0];
    for _ in 0..=potion.stack {
        send(&mut g, &r, json!({"op":"buy","k":0}));
    }
    assert_eq!(g.s.seats[g.s.acting].kit.belt[0].unwrap().count, potion.stack);
    let before = g.save();
    assert!(g.command(&r, r#"{"op":"use","slot":0}"#).is_err());
    assert_eq!(g.save(), before);
    g.s.units[0].hp = 10.;
    send(&mut g, &r, json!({"op":"use","slot":0}));
    assert_eq!(g.s.units[0].hp, 10. + potion.heal);
    assert!(g.use_supply(&r, 1).is_err());
    let saved = g.save();
    send(&mut g, &r, json!({"op":"rearrange","slot":1,"to":0}));
    assert!(g.s.seats[g.s.acting].kit.belt[1].is_none());
    assert_eq!(g.s.seats[g.s.acting].kit.belt[0].unwrap().count, potion.stack);
    assert!(g.restore(&r, &saved));
    assert!(g.use_supply(&r, 1).is_err());
    run(&mut g, &r, ticks(potion.cd));
    send(&mut g, &r, json!({"op":"use","slot":1}));
}
#[test]
fn price_range_and_trade_capacity_are_atomic() {
    let (r, mut g) = opening();
    let price = r.stores.items[1].gold;
    let gold = g.s.seats[g.s.acting].gold;
    g.s.sites[1].left = 1;
    assert!(g.buy_supply(&r, 1).is_err());
    g.s.sites[1].left = 0;
    let edge = g.s.sites[1].p.offset(r.stores.radius + r.buildings[Building::SHOP].width as f32 * 0.5, 0.);
    g.s.seats[g.s.acting].leader.p = edge.offset(0.01, 0.);
    assert!(g.buy_supply(&r, 1).is_err());
    g.s.seats[g.s.acting].leader.p = edge;
    g.buy_supply(&r, 1).unwrap();
    assert_eq!(g.s.seats[g.s.acting].gold, gold - price);
    g.sell_supply(&r, 0).unwrap();
    assert_eq!(g.s.seats[g.s.acting].gold, gold - price + math::floor(price as f32 * r.stores.sell) as i32);
    g.buy_supply(&r, 2).unwrap();
    g.s.seats[g.s.acting].gold = g.revenue(&r)[2];
    let before = g.save();
    assert!(g.sell_supply(&r, 0).is_err());
    assert_eq!(before, g.save());
}
#[test]
fn recall_and_haste_use_actual_troops() {
    let (r, mut g) = opening();
    for k in [1, 2] {
        g.buy_supply(&r, k).unwrap()
    }
    let p = g.s.seats[g.s.acting].leader.p;
    let radius = r.stores.items[2].tp;
    g.s.spawn(&r, g.s.acting, UnitKind::RANGER, p.offset(0., radius), false);
    g.s.spawn(&r, g.s.acting, UnitKind::GUARD, p.offset(0., radius + 0.1), false);
    g.s.spawn(&r, g.s.raider(), UnitKind::WALKER, p.offset(1., 0.), false);
    let enemy = g.s.units[3].pos;
    let remote = g.s.units[2].pos;
    g.s.units[1].goal = Some(P(42., 42.));
    g.s.units[0].hp = 1.;
    g.s.units[1].hp = 1.;
    let original = g.stats(&r, &g.s.units[1]);
    g.use_supply(&r, 0).unwrap();
    assert!((g.stats(&r, &g.s.units[1]).rate - original.rate * r.stores.buff.haste_rate).abs() < f32::EPSILON);
    g.use_supply(&r, 1).unwrap();
    assert_eq!(g.s.seats[g.s.acting].leader.p, g.s.units[0].pos);
    assert_eq!(g.s.units[1].pos, g.s.units[1].prev);
    assert_eq!(g.s.units[1].goal, None);
    assert_eq!(g.s.units[0].hp, 1. + r.stores.items[2].tp_heal);
    assert!(g.s.units[1].hp > 1. && g.s.units[1].pos.dist2(p) < 100.);
    assert_eq!((g.s.units[2].pos, g.s.units[3].pos), (remote, enemy));
    let saved = g.save();
    assert!(g.restore(&r, &saved));
    assert_eq!(g.save(), saved);
    g.s.step = ticks(r.stores.items[1].haste);
    assert_eq!(g.stats(&r, &g.s.units[1]).rate, original.rate);
}
