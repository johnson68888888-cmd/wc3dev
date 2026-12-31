//! No wall may shut a nest, cut the way to what the camp fetches or close a passage of the map, on any map and round
//! any nest that can have one.
use super::super::line::keeps_ways;
use super::*;
use crate::orders::Order;
use crate::space::breach::CLOSED;
use crate::tactics::Intent;

/// Inside the court or the yard before it.
fn enclosed(l: &Line, p: P, r: &Rules) -> bool {
    let c = l.court.unwrap().p;
    let reach = l.wing as f32 + 1.;
    let front = l.at(0, 0);
    let (ahead, aside) = if l.vertical {
        ((p.0 - front.0) * l.out as f32, p.1 - front.1)
    } else {
        ((p.1 - front.1) * l.out as f32, p.0 - front.0)
    };
    let w = &r.outworks.wall;
    (p.0 - c.0).abs().max((p.1 - c.1).abs()) < reach
        || l.yard && ahead > 0. && ahead < w.apron as f32 && aside.abs() < w.bastion as f32
}
/// Walks from cell to cell until it arrives.
fn stroll(g: &mut Sim, seat: SeatId, mut p: P, goal: P) -> bool {
    for _ in 0..2000 {
        if p.dist2(goal) < 2.6 {
            return true;
        }
        let q = g.field.walk(seat, p, Some(goal));
        if q == p || !g.field.pass(q, seat) {
            return false;
        }
        p = q
    }
    false
}
fn door(g: &Sim, r: &Rules, b: &Site, goal: P) -> P {
    let p = b.p.along(b.p.aim(goal), r.buildings[b.k].width as f32 * 0.5 + 1.5);
    g.field.opening_if(p, |q| g.field.dist[q.cell()] != u16::MAX).unwrap()
}
fn wall_in(r: &Rules, key: usize, n: usize) -> Option<()> {
    let mut g = land(r, key);
    let (id, me) = (g.s.raider(), g.s.acting);
    let homes: Vec<Site> = g.s.sites.iter().filter(|b| b.seat == id && nest(b.k)).cloned().collect();
    let c = colony(&mut g).clone();
    let l = g.as_seat(id, |g| g.choose_court(r, &c, &homes[n]))?;
    let yard = settle(&mut g, r, B::BONE);
    let yard = g.s.sites.iter().find(|b| b.id == yard).unwrap().clone();
    let city = g.s.base(me).unwrap().p;
    let start = door(&g, r, g.s.base(me).unwrap(), homes[0].p);
    let mut before = vec![0; g.field.cells.len()];
    g.field.route(start.cell(), me, &mut before);
    let march = g.field.dist.clone();
    enclose(&mut g, r, &l);
    let name = format!("{} nest {n}", r.maps[key].id);
    for i in (0..march.len()).filter(|&i| march[i] != u16::MAX && g.field.cells[i] == 0) {
        assert!(g.field.dist[i] != u16::MAX, "{name} cuts the horde off at {:?}", P::center(i));
    }
    let mut after = vec![0; before.len()];
    g.field.route(start.cell(), me, &mut after);
    for i in (0..before.len()).filter(|&i| before[i] < CLOSED && g.field.cells[i] == 0) {
        let inside = enclosed(&l, P::center(i), r);
        assert_eq!(after[i] < CLOSED, !inside, "{name} {:?}", P::center(i));
        assert!(after[i] != u16::MAX, "{name}: nobody could ever break in");
    }
    for b in &homes {
        let p = door(&g, r, b, city);
        assert!(stroll(&mut g, id, p, start), "{name} shuts nest {}", b.id);
        assert!(stroll(&mut g, id, start, p));
    }
    let from = door(&g, r, &yard, city);
    let sites = r.maps[key].layer.sites.iter().map(|s| s.p());
    let goals: Vec<_> = sites.filter_map(|p| g.field.opening_if(p, |q| march[q.cell()] != u16::MAX)).take(6).collect();
    for goal in goals {
        assert!(stroll(&mut g, id, from, goal) && stroll(&mut g, id, goal, from), "{name} cuts the way to {goal:?}")
    }
    Some(())
}
#[test]
fn a_whole_court_leaves_every_way_open_on_every_map() {
    let (r, _) = setup();
    let total: usize = std::thread::scope(|s| {
        let runs: Vec<_> = (0..r.maps.len())
            .map(|key| {
                let r = &r;
                s.spawn(move || (0..3).filter_map(|n| wall_in(r, key, n)).count())
            })
            .collect();
        runs.into_iter().map(|t| t.join().unwrap()).sum()
    });
    assert!(total > r.maps.len() * 2, "only {total} nests could have a court")
}
#[test]
fn a_wall_across_the_only_pass_is_refused() {
    let (r, _) = setup();
    let mut g = land(&r, 0);
    let p = g.s.base(g.s.acting).unwrap().p;
    let at = |x: i32, z: i32| p.offset(x as f32, z as f32).cell();
    let rows = |v: std::ops::RangeInclusive<i32>, z: i32| v.map(|x| at(x, z)).collect::<Vec<_>>();
    // A valley of nine cells between two cliffs.
    for z in -30..=30 {
        for x in -30i32..=30 {
            g.field.cells[at(x, z)] = if x.abs() > 4 { u32::MAX } else { 0 }
        }
    }
    let gate = rows(-1..=1, 0);
    let across: Vec<_> = rows(-4..=4, 0).into_iter().filter(|i| !gate.contains(i)).collect();
    assert!(!keeps_ways(&g.field, &across, &gate), "others can no longer pass");
    let short: Vec<_> = across.iter().copied().filter(|&i| i != at(-4, 0) && i != at(4, 0)).collect();
    assert!(keeps_ways(&g.field, &short, &gate));
    let ring = |r: i32| {
        (-r..=r).flat_map(move |x| (-r..=r).map(move |z| (x, z))).filter(move |(x, z)| x.abs().max(z.abs()) == r)
    };
    let closed: Vec<_> = ring(2).map(|(x, z)| at(x, z)).collect();
    assert!(!keeps_ways(&g.field, &closed, &[]), "the colony itself is shut in");
    let (gate, wall): (Vec<_>, Vec<_>) = closed.into_iter().partition(|&i| i == at(0, 2));
    assert!(keeps_ways(&g.field, &wall, &gate))
}
#[test]
fn only_the_horde_walks_through_the_maw_and_soldiers_break_in() {
    let (r, _) = setup();
    let mut g = land(&r, 1);
    let (id, me) = (g.s.raider(), g.s.acting);
    let l = line(&mut g);
    enclose(&mut g, &r, &l);
    let (inside, outside) = (l.at(-1, 0), l.at(1, 0));
    assert!(g.field.pass(l.p, id) && !g.field.pass(l.p, me));
    let step = g.field.walk(id, inside, Some(outside));
    assert!(step == l.p || step == outside, "straight through the maw");
    g.s.sites.iter_mut().find(|b| b.p == l.p).unwrap().left = 100;
    g.field.rebuild(&g.s, &r);
    assert!(g.field.pass(l.p, id), "a maw parts for the dead while it grows");
    alone(&mut g);
    let court = l.court.unwrap();
    let corner = court.p.offset(l.wing as f32, l.wing as f32);
    let first = g.s.next_id + 1;
    for k in 0..6 {
        g.s.spawn(&r, id, UnitKind::RUNNER, corner.offset(-(k as f32) * 0.3, 0.), false)
    }
    quiet(&mut g, &r, HZ * 12);
    let away =
        |g: &Sim| g.s.units.iter().filter(|u| u.id >= first && u.id < first + 6 && !enclosed(&l, u.pos, &r)).count();
    assert_eq!(away(&g), 6, "the dead leave the court for the city");
    alone(&mut g);
    let camp = l.at(if l.yard { 9 } else { 4 }, 0);
    let mut troops = vec![];
    for k in 0..12 {
        g.s.spawn(&r, me, UnitKind::GUARD, camp.offset((k % 4) as f32 * 0.6, (k / 4) as f32 * 0.6), false);
        let u = g.s.units.last_mut().unwrap();
        (u.max, u.hp) = (1e6, 1e6);
        troops.push(u.id)
    }
    let pieces = own(&g, B::RAMPART).len() + own(&g, B::MAW).len();
    g.near.rebuild(&g.s.units);
    g.submit(&r, me, Order::Move { units: troops.clone(), p: l.at(-2, 0), kind: Intent::Assault, queued: false })
        .unwrap();
    for _ in 0..240 {
        quiet(&mut g, &r, HZ / 2);
        if g.s.units.iter().any(|u| troops.contains(&u.id) && enclosed(&l, u.pos, &r)) {
            break;
        }
    }
    assert!(own(&g, B::RAMPART).len() + own(&g, B::MAW).len() < pieces, "nobody struck the wall");
    assert!(g.s.units.iter().any(|u| troops.contains(&u.id) && enclosed(&l, u.pos, &r)), "nobody got in");
}
/// The wild dead march with the last wave. A maw that stayed shut for them left them before it, and the match never ended.
#[test]
fn a_maw_lets_the_wild_dead_through_and_stays_shut_for_a_town() {
    let (r, _) = setup();
    let mut g = land(&r, 1);
    let (id, me, wild, l) = (g.s.raider(), g.s.acting, g.s.guards(), line(&mut g));
    enclose(&mut g, &r, &l);
    assert!([id, me, wild].windows(2).all(|w| w[0] != w[1]));
    assert_eq!([id, wild, me].map(|seat| g.field.pass(l.p, seat)), [true, true, false]);
    let (inside, outside) = (l.at(-1, 0), l.at(1, 0));
    assert_ne!(g.field.walk(wild, outside, Some(inside)), outside);
    assert!(stroll(&mut g, wild, outside, inside.offset(l.at(-1, 0).0 - l.p.0, l.at(-1, 0).1 - l.p.1)));
    assert!(!g.field.pass(l.p, me));
}
