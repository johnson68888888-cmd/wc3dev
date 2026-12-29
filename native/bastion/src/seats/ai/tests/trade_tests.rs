//! Barter and refinement must leave a working training budget.
use super::*;
#[test]
fn a_barter_reserves_its_payment_and_never_spends_undelivered_wood() {
    let (r, mut g) = setup();
    let (me, _) = siege_town(&r, &mut g);
    let mut plan = Plan::default();
    let home = g.s.base(me).unwrap().p;
    for i in 0..r.siege.shortage.min_houses {
        let id = g.s.next();
        g.s.sites.push(Site {
            id,
            k: Building::HOUSE,
            p: home.offset(4. * i as f32, -10.),
            seat: me,
            hp: 350.,
            ..Default::default()
        });
    }
    g.s.seats[me].wood = 0;
    let pace = Pace::for_level(3);
    let v = View::gather(&g, &r, &pace, &mut plan).unwrap();
    let (gain, cost) = Sim::barter_quote(&r, v.income[2]);
    let mut proposals = Proposals::default();
    economy::advise(&v, &mut proposals);
    let mut bids = proposals.allocate(&v);
    assert_eq!(bids.len(), 1);
    let bid = bids.remove(0);
    assert!(matches!(bid.cmd, Order::Barter { wood: true }));
    let before = v.owner.gold;
    g.ai_order(&r, bid.cmd, bid.domain).unwrap();
    assert_eq!((g.s.seats[me].gold, g.s.seats[me].wood), (before - cost, gain));
    g.s.seats[me].gold = cost;
    let mut asks = Proposals::default();
    asks.offer(120, Order::Barter { wood: true });
    asks.offer(
        80,
        Order::Train { k: UnitKind::RANGER, site: g.s.sites.iter().find(|b| b.k == Building::BARRACKS).unwrap().id },
    );
    let v = View::gather(&g, &r, &pace, &mut plan).unwrap();
    assert_eq!(asks.allocate(&v).len(), 1);
}

fn supplied(r: &Rules, g: &mut Sim) -> SeatId {
    let (me, _) = siege_town(r, g);
    let home = g.s.base(me).unwrap().p;
    for i in 0..12 {
        let id = g.s.next();
        g.s.sites.push(Site {
            id,
            seat: me,
            k: Building::HOUSE,
            p: home.offset(4. * i as f32 - 20., -12.),
            hp: 350.,
            ..Default::default()
        });
        g.s.spawn(r, me, UnitKind::RANGER, home.offset(6., i as f32 - 6.), false);
    }
    for i in 0..3 {
        let id = g.s.next();
        g.s.sites.push(Site {
            id,
            seat: me,
            k: Building::BARRACKS,
            p: home.offset(5.5 + i as f32 * 5., 13.5),
            hp: 800.,
            ..Default::default()
        });
    }
    me
}
#[test]
fn far_off_refinements_do_not_stop_recruitment_in_a_wood_shortage() {
    use crate::research::{ARMOR, FORT, Knowledge, WEAPON};
    let (r, mut g) = setup();
    let me = supplied(&r, &mut g);
    let mut plan = Plan::default();
    plan.missions[Task::Regroup as usize] = 9;
    g.s.seats[me].gold = 3000;
    g.s.seats[me].wood = 600;
    let tech = &mut g.s.seats[me].tech;
    tech.levels[WEAPON] = 12;
    tech.levels[ARMOR] = 3;
    tech.levels[FORT] = 3;
    tech.levels[Knowledge::project(Building::HOUSE).unwrap()] = 1;
    let (_, wood, _) = tech.price(&r, WEAPON).unwrap();
    let orders = |g: &Sim, plan: &mut Plan| {
        let pace = Pace::for_level(3);
        let v = View::gather(g, &r, &pace, plan).unwrap();
        let mut p = Proposals::default();
        recruit::advise(&v, &mut p);
        p.allocate(&v)
    };
    assert!(wood > g.s.seats[me].wood + g.revenue(&r)[1] * r.siege.muster.reserve_ticks);
    let bids = orders(&g, &mut plan);
    assert!(bids.iter().any(|b| matches!(b.cmd, Order::Train { .. })));
    g.s.seats[me].wood = wood;
    let bids = orders(&g, &mut plan);
    assert!(bids.iter().any(|b| matches!(b.cmd, Order::Study { key: WEAPON, .. })));
}
