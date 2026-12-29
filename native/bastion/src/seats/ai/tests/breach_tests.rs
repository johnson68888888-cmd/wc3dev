//! Keep the escort fighting while the guns approach the keep.
use super::*;
fn decide(g: &Sim, r: &Rules, plan: &mut Plan) -> Vec<Bid> {
    let pace = Pace::for_level(3);
    let view = View::gather(g, r, &pace, plan).unwrap();
    let mut proposals = Proposals::default();
    proposals.domain = Domain::Army;
    army::advise(&view, &mut proposals);
    proposals.allocate(&view)
}
fn battle(r: &Rules, g: &mut Sim) -> (SeatId, SeatId, P, u32, Vec<u32>) {
    let m = games::groups(r, &[3, 3]);
    let us = m.seats[0].id;
    let foe = m.seats[1].id;
    let at = m.slot(foe).spawn;
    g.begin_mode(r, m, 3001, 1., false);
    let fortress = g.s.base(foe).unwrap().id;
    let mut guns = vec![];
    for i in 0..20 {
        let k = if i < 5 { UnitKind::MORTAR } else { UnitKind::SNIPER };
        g.s.spawn(r, us, k, at.offset(-19., i as f32 - 10.), false);
        if k == UnitKind::MORTAR {
            guns.push(g.s.units.last().unwrap().id)
        }
    }
    for i in 0..7 {
        g.s.spawn(r, foe, UnitKind::GUARD, at.offset(-6., i as f32), false);
    }
    g.s.step = 5000;
    (us, foe, at, fortress, guns)
}
fn reinforcements(g: &mut Sim, r: &Rules, us: SeatId, foe: SeatId, at: P) {
    for i in 0..60 {
        g.s.spawn(r, us, UnitKind::SNIPER, at.offset(-24. - (i / 30) as f32, (i % 30) as f32 - 15.), false);
    }
    let mut left = 2;
    g.s.units.retain(|u| {
        if u.seat != foe {
            return true;
        }
        if left == 0 {
            return false;
        }
        left -= 1;
        true
    });
}
#[test]
fn a_contested_breach_gives_the_guns_and_the_escort_distinct_targets() {
    let (r, mut g) = setup();
    let (us, foe, at, fortress, guns) = battle(&r, &mut g);
    let mut plan = Plan { task: Task::Advance, point: at, rally: 4900, issued: 4900, ..Default::default() };
    // At first contact there are seven guards plus the original garrison. Even
    // with only two left after repeated breaches the escort must keep firing.
    for attempt in [3, 5] {
        if attempt == 5 {
            reinforcements(&mut g, &r, us, foe, at);
        }
        plan.missions[Task::Regroup as usize] = attempt;
        let orders = decide(&g, &r, &mut plan);
        assert!(orders.iter().any(|b| matches!(&b.cmd, Order::Attack {id, units, ..}
            if *id == fortress && units == &guns)));
        assert!(orders.iter().any(|b| matches!(&b.cmd, Order::Move {units, kind: Intent::Assault, ..}
            if units.len() >= 10 && !units.iter().any(|u| guns.contains(u)))));
    }
    // The next assault adds part of the marksmen to the volley. Keep the
    // rest of the escort fighting enemy troops even if repairs continue.
    plan.missions[Task::Regroup as usize] += 1;
    let orders = decide(&g, &r, &mut plan);
    let salvo = orders
        .iter()
        .find_map(|b| match &b.cmd {
            Order::Attack { units, id, .. } if *id == fortress => Some(units),
            _ => None,
        })
        .unwrap();
    assert!(guns.iter().all(|id| salvo.contains(id)) && salvo.len() > guns.len());
    assert!(orders.iter().any(|b| matches!(&b.cmd,Order::Move {units, kind:Intent::Assault,..}
        if units.len() > salvo.len() && units.iter().all(|id| !salvo.contains(id)))));
    // A short opening before the next march order is enough for a battery already in reach.
    plan.army_due = g.s.step + HZ;
    let orders = decide(&g, &r, &mut plan);
    assert!(orders.iter().any(|b| matches!(&b.cmd, Order::Attack { id, units, .. }
        if *id == fortress && units.iter().any(|u| guns.contains(u)))));
    lose_sight(&mut g, &r, &mut plan, us, at, &guns);
}
fn lose_sight(g: &mut Sim, r: &Rules, plan: &mut Plan, us: SeatId, at: P, guns: &[u32]) {
    let fortress = g.s.base(g.s.mode.seats[1].id).unwrap().id;
    // Lose sight of the keep. A battery can approach its last known position
    // under escort, but the target id must no longer appear in any attack order.
    g.s.step += HZ;
    g.s.seats[us].eyes.n = 8;
    g.s.seats[us].eyes.mask = vec![92; 64];
    let orders = decide(g, r, plan);
    assert!(orders.iter().all(|b| !matches!(&b.cmd, Order::Attack { .. })));
    assert!(orders.iter().any(|b| matches!(&b.cmd,Order::Move {units,kind:Intent::Move,p,..}
        if units==guns && p.dist2(at)<math::square(r.units[UnitKind::MORTAR].range))));
    // A late attack sends a scouting party down the same approach. Losing
    // sight must not leak a target handle to them or the rest of the army.
    let war = &r.siege.muster;
    g.s.step = HZ * war.flank_after.max(war.breach_after);
    plan.issued = g.s.step;
    plan.rally = g.s.step;
    let orders = decide(g, r, plan);
    assert!(orders.iter().all(|b| !matches!(&b.cmd, Order::Attack { .. })));
    assert!(orders.iter().any(|b| matches!(&b.cmd,Order::Move{units,kind:Intent::Move,p,..}
        if guns.iter().all(|id|units.contains(id)) && units.len()>=guns.len()+war.escort
        && p.dist2(at)<math::square(r.units[UnitKind::MORTAR].range))));
    g.s.step += 1;
    g.s.seats[us].eyes.mask.fill(255);
    let orders = decide(g, r, plan);
    assert!(orders.iter().any(|b| matches!(&b.cmd,Order::Attack{units,id,..}
        if *id==fortress && guns.iter().all(|id|units.contains(id)) && units.len()>guns.len())));
    // A full column eventually commits beyond the screen. It still has to
    // reacquire the target after losing sight, even with most of the column in range.
    g.s.step = HZ * war.attack.after;
    plan.issued = g.s.step;
    plan.rally = g.s.step;
    let orders = decide(g, r, plan);
    assert!(orders.iter().any(|b| matches!(&b.cmd, Order::Attack{units,id,..}
        if *id==fortress && units.len() >= 70 && guns.iter().all(|id|units.contains(id)))));
    g.s.step += 1;
    g.s.seats[us].eyes.mask.fill(92);
    let orders = decide(g, r, plan);
    assert!(orders.iter().all(|b| !matches!(b.cmd, Order::Attack { .. })));
    assert!(orders.iter().any(|b| matches!(&b.cmd, Order::Move{units,kind:Intent::Move,p,..}
        if guns.iter().all(|id|units.contains(id)) && p.dist2(at)<math::square(r.units[UnitKind::SNIPER].range))));
}
