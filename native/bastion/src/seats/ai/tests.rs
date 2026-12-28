use super::*;
use crate::tests::setup;
use serde_json::json;

fn play(g: &mut Sim, r: &Rules, n: u32) {
    for _ in 0..n {
        g.step(r);
        g.s.events.rows.clear();
    }
}
fn delegate(g: &mut Sim, r: &Rules, domain: &str, enable: bool) {
    g.command(r, &json!({"op":"delegate","module":domain,"enabled":enable}).to_string()).unwrap()
}
#[test]
fn human_retains_units_for_thirty_seconds_even_when_enabling_later() {
    let (r, mut g) = setup();
    let me = g.s.acting;
    assert!(g.s.seats[me].ai.deputy.off());
    let id = g.s.units[0].id;
    g.command(&r, &json!({"op":"stop","units":[id]}).to_string()).unwrap();
    play(&mut g, &r, 8 * HZ);
    delegate(&mut g, &r, "army", true);
    play(&mut g, &r, 22 * HZ);
    assert!(!g.s.units[0].hold);
    assert!(g.s.units[1].hold);
    assert_eq!(g.s.sites.len(), 1);
    play(&mut g, &r, 3 * HZ);
    assert!(g.s.units[0].hold);
    delegate(&mut g, &r, "army", false);
    assert!(g.s.seats[me].ai.deputy.off());
    assert_eq!(g.history.orders.len(), 3);
}
#[test]
fn economy_alone_does_not_control_the_army_or_build_military_sites() {
    let (r, mut g) = setup();
    delegate(&mut g, &r, "economy", true);
    play(&mut g, &r, 60 * HZ);
    assert!(g.s.sites.iter().any(|b| b.k == Building::HOUSE));
    assert!(g.s.sites.iter().all(|b| matches!(b.k, CC | Building::HOUSE | MILL | WAREHOUSE)));
    assert!(g.s.units.iter().all(|u| !u.hold));
    let mut other = Sim::default();
    other.load(&r, &g.save()).unwrap();
    play(&mut other, &r, HZ * 15);
    play(&mut g, &r, HZ * 15);
    assert_eq!(crate::digest::full(&g.s), crate::digest::full(&other.s));
}
#[test]
fn support_keeps_a_home_reserve_and_cancels_when_attacked() {
    let (r, mut g) = setup();
    let mut m = super::games::groups(&r, &[3, 3, 3]);
    let friend = m.seats[0].id;
    let bot = m.seats[1].id;
    let enemy = m.seats[2].id;
    let home = m.slot(bot).spawn;
    m.seats[0].controller = Controller::Human;
    m.seats[1].team = m.slot(friend).team;
    m.validate().unwrap();
    g.begin_mode(&r, m, 57, 1., false);
    for i in 0..6 {
        g.s.spawn(&r, bot, UnitKind::RANGER, home.offset(i as f32, 6.), false);
    }
    let q = P(0., -18.);
    g.submit(&r, friend, Order::Signal { p: q, help: true }).unwrap();
    play(&mut g, &r, 2);
    let plan = g.s.seats[bot].ai.plan.as_ref().unwrap();
    assert_eq!(plan.task, Task::Assist);
    assert!(plan.point.dist2(q) < 0.01);
    assert!(g.s.units.iter().filter(|u| u.seat == bot && u.goal.is_none()).count() >= 3);
    // Present a live contact just before the next scheduled decision.
    play(&mut g, &r, 47);
    g.s.spawn(&r, enemy, UnitKind::RANGER, home.offset(0., -18.), false);
    let base = g.s.sites.iter_mut().find(|b| b.seat == bot && b.k == CC).unwrap();
    base.hit = g.s.step;
    base.hp -= 1.;
    g.submit(&r, friend, Order::Signal { p: q, help: false }).unwrap();
    play(&mut g, &r, 1);
    let seat = &g.s.seats[bot];
    assert!(seat.ping.is_some_and(|p| p.help && p.p.dist2(home) < 32. * 32.));
    assert_eq!(seat.ai.plan.as_ref().unwrap().task, Task::Guard);
    assert_eq!(g.history.orders.len(), 2);
}

#[test]
fn scouting_cannot_read_distant_economies_or_peek_at_enemy_bases() {
    let (r, mut g) = setup();
    let mut m = super::games::groups(&r, &[3, 3]);
    let b = g.board_for(&r, 5).unwrap();
    let home = r.maps[5].home;
    m.seats[0].spawn = home;
    m.seats[1].spawn =
        (0..b.n * b.n).map(|i| P::from_tile(i, b.n)).find(|&p| b.found(p) && p.dist2(home) > 100. * 100.).unwrap();
    let enemy = m.seats[1].id;
    g.enter_map(&r, m, 5, 1., true, 0).unwrap();
    let us = g.s.acting;
    let mut plan = Plan::default();
    let pace = Pace::for_level(3);
    play(&mut g, &r, 1);
    {
        let v = View::gather(&g, &r, &pace, &mut plan).unwrap();
        assert!(v.objective().is_none());
        assert!(v.foes.iter().all(|u| u.seat != enemy));
        assert!(v.g.s.seats[us].ai.plan.as_ref().unwrap().intel.is_empty());
    }
    let destination = g.s.base(enemy).unwrap().p;
    let scout = g.s.units.iter_mut().find(|u| u.seat == us).unwrap();
    let size = r.region.vision.cell;
    let bin = |p: P| (p.local(b.n) % b.n / size, p.local(b.n) / b.n / size);
    let blocks = crate::space::footprint(destination, r.buildings[CC].dims(false))
        .map(|i| bin(P::center(i)))
        .collect::<Vec<_>>();
    scout.pos = crate::space::footprint(destination, (9, 9))
        .map(P::center)
        .find(|&p| g.field.free(p) && blocks.contains(&bin(p)))
        .unwrap();
    g.s.step = r.region.vision.step;
    g.vision(&r);
    assert!(g.s.sees_site(&r, g.s.base(enemy).unwrap()));
    assert!(View::gather(&g, &r, &pace, &mut plan).unwrap().objective().is_some_and(|k| k.base));
}

#[test]
fn authorized_defenders_respect_the_human_lock_and_revoke() {
    let (r, mut g) = setup();
    let mut m = super::games::groups(&r, &[3, 3, 3]);
    let [us, friend, rival] = [m.seats[0].id, m.seats[1].id, m.seats[2].id];
    m.seats[0].controller = Controller::Human;
    m.seats[1].team = m.slot(us).team;
    let home = m.slot(friend).spawn;
    g.begin_mode(&r, m, 99, 1., false);
    let mut ids = vec![];
    for (i, u) in g.s.units.iter_mut().filter(|u| u.seat == us).take(2).enumerate() {
        u.pos = home.offset(-8., i as f32 + 3.);
        ids.push(u.id);
    }
    g.submit(&r, us, Order::Stop { units: vec![ids[0]] }).unwrap();
    g.submit(&r, us, Order::Authorize { seat: friend, enabled: true }).unwrap();
    g.s.spawn(&r, rival, UnitKind::GUARD, home.offset(0., -19.), false);
    play(&mut g, &r, 2);
    assert!(!g.s.tactics.active(ids[0]));
    assert!(g.s.tactics.active(ids[1]));
    g.submit(&r, us, Order::Authorize { seat: friend, enabled: false }).unwrap();
    assert!(g.as_seat(friend, |g| g.unit_indices(ids)).is_err());
    assert_eq!(g.history.orders.len(), 3);
}
#[test]
fn units_unloaded_by_the_player_keep_their_grace_period_after_restore() {
    let (r, mut g) = setup();
    let me = g.s.acting;
    let base = g.s.base(me).unwrap().id;
    let u = g.s.units.remove(0);
    let other = g.s.units.remove(0);
    g.s.sites.iter_mut().find(|b| b.id == base).unwrap().crew.extend([u, other]);
    g.submit(&r, me, Order::Unload { site: base, slot: None }).unwrap();
    delegate(&mut g, &r, "army", true);
    play(&mut g, &r, 8 * HZ);
    let mut restored = Sim::default();
    restored.load(&r, &g.save()).unwrap();
    for unit in [u.id, other.id] {
        let soldiers = |s: &State| s.units.iter().find(|b| b.id == unit).unwrap().hold;
        assert!(!soldiers(&restored.s));
    }
    play(&mut restored, &r, 22 * HZ);
    assert!(restored.s.units.iter().filter(|v| v.id == u.id || v.id == other.id).all(|v| !v.hold));
    play(&mut restored, &r, 3 * HZ);
    assert!(restored.s.units.iter().filter(|v| v.id == u.id || v.id == other.id).all(|v| v.hold));
}

#[test]
fn a_contested_breach_gives_the_guns_and_the_escort_distinct_targets() {
    let (r, mut g) = setup();
    let m = super::games::groups(&r, &[3, 3]);
    let us = m.seats[0].id;
    let foe = m.seats[1].id;
    let at = m.slot(foe).spawn;
    g.begin_mode(&r, m, 3001, 1., false);
    let fortress = g.s.base(foe).unwrap().id;
    let mut guns = vec![];
    for i in 0..20 {
        let k = if i < 5 { UnitKind::MORTAR } else { UnitKind::SNIPER };
        g.s.spawn(&r, us, k, at.offset(-19., i as f32 - 10.), false);
        if k == UnitKind::MORTAR {
            guns.push(g.s.units.last().unwrap().id)
        }
    }
    for i in 0..7 {
        g.s.spawn(&r, foe, UnitKind::GUARD, at.offset(-6., i as f32), false);
    }
    g.s.step = 5000;
    let mut plan = Plan { task: Task::Advance, point: at, rally: 4900, issued: 4900, ..Default::default() };
    let decide = |g: &Sim, plan: &mut Plan| {
        let pace = Pace::for_level(3);
        let view = View::gather(g, &r, &pace, plan).unwrap();
        let mut proposals = Proposals::default();
        proposals.domain = Domain::Army;
        army::advise(&view, &mut proposals);
        proposals.allocate(&view)
    };
    // At first contact there are seven guards plus the original garrison. Even
    // with only two left after repeated breaches the escort must keep firing.
    for attempt in [3, 5] {
        if attempt == 5 {
            for i in 0..60 {
                g.s.spawn(&r, us, UnitKind::SNIPER, at.offset(-24. - (i / 30) as f32, (i % 30) as f32 - 15.), false);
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
        plan.missions[Task::Regroup as usize] = attempt;
        let orders = decide(&g, &mut plan);
        assert!(orders.iter().any(|b| matches!(&b.cmd,Order::Attack {id,units,..} if *id==fortress && units==&guns)));
        assert!(orders.iter().any(|b| matches!(&b.cmd,Order::Move {units,kind:Intent::Assault,..} if units.len()>=10 && !units.iter().any(|u| guns.contains(u)))));
    }
    // The next assault adds part of the marksmen to the volley. Keep the
    // rest of the escort fighting enemy troops even if repairs continue.
    plan.missions[Task::Regroup as usize] += 1;
    let orders = decide(&g, &mut plan);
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
    let orders = decide(&g, &mut plan);
    assert!(orders.iter().any(|b| matches!(&b.cmd, Order::Attack { id, units, .. }
        if *id == fortress && units.iter().any(|u| guns.contains(u)))));
    // Lose sight of the keep. A battery can approach its last known position
    // under escort, but the target id must no longer appear in any attack order.
    g.s.step += HZ;
    g.s.seats[us].eyes.n = 8;
    g.s.seats[us].eyes.mask = vec![92; 64];
    let orders = decide(&g, &mut plan);
    assert!(orders.iter().all(|b| !matches!(&b.cmd, Order::Attack { .. })));
    assert!(orders.iter().any(|b| matches!(&b.cmd,Order::Move {units,kind:Intent::Move,p,..}
        if units==&guns && p.dist2(at)<math::square(r.units[UnitKind::MORTAR].range))));
}

#[test]
fn deputy_hero_trains_learns_equips_shops_and_retires_when_wounded() {
    let (r, mut g) = setup();
    let id = g.s.acting;
    let hero = HERO.hero_slot();
    delegate(&mut g, &r, "hero", true);
    play(&mut g, &r, 55 * HZ);
    let idx = g.s.champion_index().expect("trained hero");
    let us = &g.s.seats[id];
    assert_eq!(us.hero, Some(HERO));
    assert!(us.leader.skills[..4].iter().any(|&n| n > 0));
    assert!(g.s.sites.iter().any(|b| b.k == Building::HERO_ALTAR && b.ready()));
    g.practice_shop(&r);
    let shop = g.s.sites.iter().find(|b| b.k == Building::SHOP).unwrap().p;
    let here = shop.offset(0., 3.);
    g.s.units[idx].pos = here;
    let us = &mut g.s.seats[id];
    us.leader.p = here;
    us.leader.level = 8;
    let item = us.kit.workshop.roll_item(&r, hero, r.stores.sets[hero].pieces[0].base, 2, 1);
    us.kit.slots[6] = Some(item);
    assert!(g.s.trading(&r));
    let start = g.s.seats[id].gold;
    play(&mut g, &r, 8 * HZ);
    let us = &g.s.seats[id];
    assert!(us.leader.picks[0].is_some());
    assert!(us.kit.slots[..6].iter().any(Option::is_some));
    assert!(us.kit.belt.iter().any(Option::is_some));
    assert!(us.gold < start);
    let away = g.s.base(id).unwrap().p.offset(21., 12.);
    let u = &mut g.s.units[idx];
    u.hp = 10.;
    u.pos = away;
    g.s.seats[id].leader.p = away;
    play(&mut g, &r, 3 * HZ);
    let u = &g.s.units[idx];
    assert!(u.hp > 50.);
    assert!(u.goal.is_some_and(|p| p.dist2(g.s.mode.slot(id).spawn) < 100.));
    assert_eq!(g.history.orders.len(), 1);
}
