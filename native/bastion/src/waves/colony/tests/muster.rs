//! The ten troops of the wider camp: paid for, trained, let out at their own door, gathered and replaced.
use super::camp::{colony, stand, wide};
use super::*;
/// Solid ground to the field.
const BLOCK: u32 = u32::MAX;

/// The works of the camp that take orders, in the order of the table, and what each trains.
pub(super) fn works(r: &Rules) -> Vec<(Building, UnitKind)> {
    r.colony.factories.iter().filter(|f| r.workshop(f.at).is_some()).map(|f| (f.at, f.product)).collect()
}
pub(super) fn named(r: &Rules, key: &str) -> Building {
    r.colony.plots.iter().map(|p| p.site).find(|&k| r.site_key(k).trim_start_matches("core:") == key).unwrap()
}
/// A finished building on ground of its own, `n` tells them apart.
pub(super) fn raise(g: &mut Sim, r: &Rules, k: Building) -> u32 {
    let seat = g.s.raider();
    let p = g
        .as_seat(seat, |g| {
            let land = g.prospect(r, 0).unwrap();
            land.homes.iter().find_map(|h| land.lot(h, k))
        })
        .map(|a| if let Action::Grow { p, .. } = a { p } else { unreachable!() })
        .expect("room beside a nest");
    let id = g.s.next();
    g.s.sites.push(Site { seat, id, k, p, hp: r.buildings[k].hp, ..Default::default() });
    g.field.rebuild(&g.s, r);
    id
}
/// The camp of a rich director with its meat and bone, no guards and no wave for a long while.
pub(super) fn camp(r: &Rules, d: f32) -> (Sim, SeatId) {
    let mut g = start(r, 0, d);
    let id = g.s.raider();
    colony(&mut g).goods = [5000; 3];
    g.s.units.retain(|u| u.seat != id);
    for w in &mut g.s.waves {
        w.next = HZ * 3000
    }
    for k in [B::FLESH, B::BONE] {
        stand(&mut g, r, k);
    }
    (g, id)
}
/// One step of the doors alone.
fn doors(g: &mut Sim, r: &Rules, t: u32) {
    let id = g.s.raider();
    g.s.step = t;
    let mut c = g.s.seats[id].colony.take().unwrap();
    g.hatch(r, id, &mut c);
    g.s.seats[id].colony = Some(c);
}
fn door(g: &Sim, r: &Rules, site: u32) -> P {
    let c = g.s.seats[g.s.raider()].colony.as_ref().unwrap();
    g.doorstep(r, c, g.s.sites.iter().find(|b| b.id == site).unwrap())
}

#[test]
fn each_works_lets_its_soldier_out_on_the_step_where_he_gathers_and_then_fights_with_his_own_moves() {
    let r = wide();
    for (k, product) in works(&r).into_iter().filter(|w| r.colony.camp(w.0).unwrap().expansion) {
        let name = &r.keys.units[product.index()];
        let (mut g, id) = camp(&r, 1.);
        let me = g.s.acting;
        colony(&mut g).objective = Some(g.s.base(me).unwrap().p);
        let home = raise(&mut g, &r, k);
        g.direct_horde(&r, id, Action::Train { home }).unwrap();
        let at = r.workshop(k).unwrap().seconds * HZ;
        let old = g.s.next_id;
        doors(&mut g, &r, at - 1);
        assert_eq!(g.s.next_id, old, "{name} is early");
        doors(&mut g, &r, at);
        let u = *g.s.units.last().unwrap();
        assert!(u.id > old && u.k == product && u.hold && u.pos == door(&g, &r, home), "{name}");
        assert_eq!(u.max, r.units[product].hp * r.colony.legion.health, "{name}");
        g.near.rebuild(&g.s.units);
        let place = |g: &Sim| g.s.units.iter().find(|b| b.id == u.id).unwrap().pos;
        for _ in 0..ticks(r.colony.troops.wait) - 1 {
            g.march(&r);
            g.s.step += 1;
        }
        assert!(place(&g).dist2(u.pos) < 0.01, "{name} leaves before the party");
        let last = g.s.step + 1;
        doors(&mut g, &r, last);
        assert!(!g.s.units.last().unwrap().hold);
        g.march(&r);
        assert!(place(&g) != u.pos, "{name} stays behind");
        g.s.spawn(&r, me, UnitKind::GUARD, place(&g).offset(1., 0.), false);
        let foe = g.s.units.last().unwrap().id;
        let hurt = (0..HZ * 8).any(|_| {
            g.step(&r);
            g.s.units.iter().find(|b| b.id == foe).is_none_or(|b| b.hp < b.max)
        });
        assert!(hurt && !r.workshop_troop(product), "{name} strikes nobody");
    }
}

#[test]
fn a_blocked_door_keeps_the_order_until_it_is_clear() {
    let r = wide();
    let (mut g, id) = camp(&r, 1.);
    let home = raise(&mut g, &r, named(&r, "S05"));
    g.direct_horde(&r, id, Action::Train { home }).unwrap();
    let step = door(&g, &r, home);
    let me = g.s.acting;
    let n = g.s.units.len();
    let at = colony(&mut g).hatch[0].at;
    let retry = ticks(r.muster.retry);
    g.field.cells[step.cell()] = BLOCK;
    doors(&mut g, &r, at);
    g.field.cells[step.cell()] = 0;
    // The way is clear, but somebody stands on the step.
    g.s.spawn(&r, me, UnitKind::GUARD, step.offset(0.3, 0.), false);
    doors(&mut g, &r, at + 1);
    assert_eq!(colony(&mut g).hatch[0].at, at + retry, "tried again too early");
    doors(&mut g, &r, at + retry);
    assert_eq!((g.s.units.len(), colony(&mut g).hatch.len()), (n + 1, 1));
    assert!(g.s.sites.iter().any(|b| b.id == home) && colony(&mut g).busy(home));
    g.s.units.pop();
    let mut other = start(&r, 0, 1.);
    other.load(&r, &g.save()).unwrap();
    doors(&mut g, &r, at + 2 * retry);
    assert!(colony(&mut g).hatch.is_empty() && g.s.units.last().unwrap().pos == step);
}

#[test]
fn a_walled_up_order_cannot_keep_the_last_wave_from_ending() {
    let r = wide();
    let (mut g, id) = camp(&r, 1.);
    let home = raise(&mut g, &r, named(&r, "S05"));
    g.direct_horde(&r, id, Action::Train { home }).unwrap();
    let at = colony(&mut g).hatch[0].at;
    g.s.waves[0].number = g.s.wave_limit(&r);
    let step = door(&g, &r, home);
    let n = g.s.units.len();
    g.field.cells[step.cell()] = BLOCK;
    doors(&mut g, &r, at - 1);
    assert_eq!(colony(&mut g).hatch.len(), 1);
    doors(&mut g, &r, at);
    assert!(colony(&mut g).hatch.is_empty() && g.s.units.len() == n);
}

#[test]
fn lost_works_lose_their_order_and_the_money() {
    let r = wide();
    let (mut g, id) = camp(&r, 1.);
    let home = raise(&mut g, &r, named(&r, "S05"));
    g.direct_horde(&r, id, Action::Train { home }).unwrap();
    let paid = colony(&mut g).goods;
    let b = g.s.sites.iter_mut().find(|b| b.id == home).unwrap();
    b.hp = 0.;
    g.step(&r);
    let c = colony(&mut g);
    assert!(c.hatch.is_empty() && c.goods == paid);
    let end = g.s.step + r.workshop(named(&r, "S05")).unwrap().seconds * HZ;
    doors(&mut g, &r, end);
    assert!(g.s.units.iter().all(|u| u.k != r.workshop(named(&r, "S05")).unwrap().product));
    assert!(g.as_seat(id, |g| g.next_works(&r)).is_none());
}

#[test]
fn a_party_of_the_nests_gathers_only_with_the_switch_on() {
    let (closed, _) = setup();
    let r = wide();
    for (r, stays) in [(&closed, false), (&r, true)] {
        let (mut g, id) = camp(r, 1.);
        let hive = g.s.sites.iter().find(|b| b.seat == id && b.k == B::HIVE).unwrap().p;
        let p = g.field.opening_if(hive.offset(9., 0.), |p| g.open_ground(p)).unwrap();
        g.s.spawn(r, id, UnitKind::WALKER, p, false);
        g.s.units.last_mut().unwrap().hold = true;
        g.near.rebuild(&g.s.units);
        for _ in 0..HZ * 3 {
            g.march(r);
            g.s.step += 1
        }
        assert_eq!(g.s.units.last().unwrap().pos == p, stays);
    }
}

#[test]
fn a_wide_and_slow_soldier_walks_through_a_camp_that_sleeps_across_his_way() {
    let r = wide();
    let (mut g, id) = camp(&r, 1.);
    let hive = g.s.sites.iter().find(|b| b.seat == id && b.k == B::HIVE).unwrap().p;
    let p = g.field.opening_if(hive.offset(9., 0.), |p| g.open_ground(p)).unwrap();
    g.s.units.clear();
    g.s.spawn(&r, id, r.workshop(named(&r, "B01")).unwrap().product, p, false);
    let next = (0..4).fold(p, |q, _| g.field.walk(id, q, None));
    let (yaw, across) = (p.aim(next), std::f32::consts::FRAC_PI_2);
    for row in 0..3 {
        for j in -8..=8 {
            let q = p.along(yaw, 2.5 + 0.6 * row as f32).along(yaw + across, 0.5 * j as f32);
            g.s.spawn(&r, id, UnitKind::WALKER, q, true);
            g.s.units.last_mut().unwrap().camp = 1;
        }
    }
    g.near.rebuild(&g.s.units);
    let far = |g: &Sim| g.field.dist[g.s.units[0].pos.cell()];
    let from = far(&g);
    for _ in 0..HZ * 10 {
        g.march(&r);
        g.s.step += 1;
    }
    assert!(far(&g) + 8 < from, "{} of {from}", far(&g));
}

#[test]
fn all_ten_kinds_come_out_of_one_match_that_goes_on_the_same_from_a_save() {
    let r = wide();
    let (mut g, id) = camp(&r, 2.2);
    for (k, _) in works(&r) {
        raise(&mut g, &r, k);
    }
    let mut seen = std::collections::BTreeSet::new();
    let mut other = start(&r, 0, 2.2);
    for t in 0..HZ * 330 {
        if t == HZ * 240 {
            other.load(&r, &g.save()).unwrap();
        }
        // Money never runs out, and nobody can take the city meanwhile.
        for g in [&mut g, &mut other].into_iter().take(1 + usize::from(t >= HZ * 240)) {
            colony(g).goods = r.colony.cap;
            let me = g.s.acting;
            g.s.sites.iter_mut().find(|b| b.seat == me && b.k == CC).unwrap().hp = r.buildings[CC].hp;
            g.step(&r);
            g.s.events.rows.clear();
        }
        seen.extend(g.s.units.iter().filter(|u| u.seat == id && r.colony.trains(u.k)).map(|u| u.k));
        assert_eq!(g.s.end, 0);
    }
    let missing: Vec<_> = works(&r).into_iter().filter(|w| !seen.contains(&w.1)).map(|w| r.site_key(w.0)).collect();
    assert!(missing.is_empty(), "{missing:?} of {}", seen.len());
    assert_eq!(digest::full(&g.s), digest::full(&other.s));
}
