//! Exercise unlocks on a real campaign with all five holds and five world lords.
use super::*;
use crate::math;
const CAMP: Building = Building::LODGE;
const PACT: Building = Building::LORD_ALTAR;

fn realm() -> (crate::tests::Book, Sim) {
    let (mut r, mut g) = setup();
    r.buildings[CC].pop = 400;
    g.expedition(&r, 5, r.maps[5].home, 1., false, 0).unwrap();
    g.s.seats[g.s.acting].gold = 1_000_000;
    g.s.seats[g.s.acting].wood = 1_000_000;
    assert!(g.s.contract_building(&r, CAMP).is_err());
    assert!(g.s.contract_building(&r, PACT).is_err());
    g.s.units.retain(|u| u.camp > 0 || u.seat == g.s.acting);
    for u in &mut g.s.units {
        if u.camp > 0 {
            u.hp = 0.
        }
    }
    g.losses(&r);
    g.near.rebuild(&g.s.units);
    assert!(g.s.contract_building(&r, PACT).is_ok());
    (r, g)
}
fn conquer(g: &mut Sim, r: &Rules) {
    let center = g.s.centre();
    for d in &r.maps[5].layer.sites {
        if !r.buildings[CAMP].train.iter().any(|&k| r.units[k].origin == d.skin) {
            continue;
        }
        let at = g.approach(r, d.p()).unwrap();
        assert!(at.dist2(d.p()) <= math::square(d.reach), "{}", d.skin);
        g.s.units[0].pos = at;
        g.near.rebuild(&g.s.units);
        for _ in 0..ticks(r.frontier.take_t) + r.frontier.every {
            g.begin_tick();
            g.site_step(r)
        }
    }
    g.s.units[0].pos = center;
    g.near.rebuild(&g.s.units);
    assert!(g.s.seats[g.s.acting].streak.empty());
    assert!(g.s.seats[g.s.acting].frontier.lodge)
}
fn construct(g: &mut Sim, r: &Rules, k: Building) -> usize {
    let d = &r.buildings[k];
    let mut p = None;
    for z in -12..=12 {
        for x in -12..=12 {
            let q = g.s.centre().offset(x as f32, z as f32);
            let q = P(math::floor(q.0) + d.width as f32 % 2. * 0.5, math::floor(q.1) + d.depth as f32 % 2. * 0.5);
            if g.placement(r, k, q, false).is_ok() {
                p = Some(q);
                break;
            }
        }
        if p.is_some() {
            break;
        }
    }
    send(g, r, json!({"op":"build","k":k,"p":p.unwrap()}));
    let i = g.s.sites.len() - 1;
    g.s.sites[i].left = 0;
    i
}
fn finish(g: &mut Sim, r: &Rules, k: UnitKind, i: usize) {
    g.s.sites[i].trained = ticks(r.units[k].seconds) - 1;
    g.begin_tick();
    g.production(r);
    let u = g.s.units.last().unwrap();
    assert!(u.seat == g.s.acting && u.k == k && !u.hero(), "{}", r.units[k].role);
    assert!(g.field.free(u.pos))
}
#[test]
fn foreign_rosters_train_without_becoming_enemies() {
    let (r, mut g) = realm();
    conquer(&mut g, &r);
    for (b, n) in [(CAMP, 21), (PACT, 16)] {
        let i = construct(&mut g, &r, b);
        let view = g.s.recruitment(&r, g.ui.site);
        assert_eq!(view["list"].as_array().unwrap().len(), n, "{view}");
        for &k in &r.buildings[b].train {
            let order = json!({"op":"train","k":k});
            let before = (g.s.seats[g.s.acting].gold, g.s.seats[g.s.acting].wood);
            send(&mut g, &r, order.clone());
            send(&mut g, &r, json!({"op":"cancel"}));
            assert_eq!(before, (g.s.seats[g.s.acting].gold, g.s.seats[g.s.acting].wood));
            send(&mut g, &r, order.clone());
            if b == PACT {
                assert!(g.command(&r, &order.to_string()).is_err())
            }
            finish(&mut g, &r, k, i);
            assert_eq!(g.s.contract_order(&r, k).is_err(), b == PACT);
            if r.units[k].cap == 2 {
                send(&mut g, &r, order.clone());
                assert!(g.s.contract_order(&r, k).is_err());
                send(&mut g, &r, json!({"op":"cancel"}))
            }
        }
    }
    assert!(g.s.contract_building(&r, PACT).is_err());
    let k = g.s.units.last().unwrap().k;
    g.s.units.last_mut().unwrap().hp = 0.;
    g.losses(&r);
    assert!(g.s.contract_order(&r, k).is_ok());
    let save = g.save();
    assert!(g.restore(&r, &save));
    assert_eq!(g.s.recruitment(&r, g.ui.site)["capped"].as_array().unwrap().len(), 15)
}
#[test]
fn lost_hall_blocks_new_orders_but_honors_a_paid_contract() {
    let (r, mut g) = realm();
    conquer(&mut g, &r);
    let i = construct(&mut g, &r, CAMP);
    let k = r.buildings[CAMP].train[0];
    let order = json!({"op":"train","k":k});
    send(&mut g, &r, order.clone());
    let d = r.maps[5].layer.sites.iter().find(|d| d.skin == r.units[k].origin).unwrap();
    g.s.spawn(&r, g.s.raider(), UnitKind::WALKER, d.p(), true);
    g.near.rebuild(&g.s.units);
    for _ in 0..ticks(r.frontier.lose_t) + r.frontier.every {
        g.s.step += 1;
        g.site_step(&r)
    }
    assert!(g.command(&r, &order.to_string()).is_err());
    assert!(g.s.contract_building(&r, CAMP).is_ok());
    finish(&mut g, &r, k, i)
}
