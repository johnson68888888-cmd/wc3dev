//! Lair births, guards and spoils.
use super::*;
use crate::dispatch::Notice;

#[test]
fn a_free_cradle_then_four_paid_creatures_in_six_minutes() {
    let (r, _) = setup();
    let mut g = field(&r, 0, HELL);
    awaken(&mut g, &r);
    let t = g.s.step;
    let first = g.wanted(&r)[0];
    g.chapter_step(&r);
    assert_eq!(g.s.seal.lairs[first].due, t + 90 * HZ);
    let before = g.s.seal.fund;
    assert!(before.iter().all(|v| *v > 0.));
    for step in 1..=361 * HZ {
        g.s.step = t + step;
        g.chapter_step(&r);
        if step == 89 * HZ {
            assert_eq!(g.s.seal.lairs.iter().filter(|c| c.due > 0).count(), 2);
            round_trip(&mut g, &r);
        }
    }
    assert_eq!(g.s.war.actors.len(), 5);
    let mut times = g.s.seal.lairs.iter().map(|c| (c.born - t) / HZ).collect::<Vec<_>>();
    times.sort();
    assert_eq!(times[0], 90);
    assert!((360..=361).contains(&times[4]));
    // The fifth is paid for at 270s. Income continues while it grows.
    let expected = 560. * (4. * (361. + 1. / f64::from(HZ)) / 270. - 4.);
    assert!((g.s.seal.fund[0] - expected).abs() < 1e-5);
    assert_eq!(
        g.s.events
            .rows
            .iter()
            .filter(|e| matches!(e.event, Event::Dispatch(Notice::Calamity { born: true, .. })))
            .count(),
        5
    );
    round_trip(&mut g, &r);
}
#[test]
fn simultaneous_tidings_collapse_and_only_nightmare_forces_an_early_birth() {
    let (r, _) = setup();
    for (level, forced) in [(1., false), (crate::waves::NIGHTMARE, true)] {
        let mut g = field(&r, 0, level);
        g.break_seal(&r, g.s.raider(), false);
        g.s.step = 201 * HZ;
        for (i, c) in g.s.seal.lairs.iter_mut().take(2).enumerate() {
            c.share = 1.;
            c.start = 10 * HZ;
            c.due = g.s.step + (60 + i as u32 * 6) * HZ;
        }
        g.chapter_step(&r);
        g.chapter_step(&r);
        let notes =
            g.s.events
                .rows
                .iter()
                .filter_map(|e| {
                    if let Event::Dispatch(Notice::Due { bits, left }) = e.event { Some((left, bits)) } else { None }
                })
                .collect::<Vec<_>>();
        assert_eq!(notes, vec![(60, 3)]);
        g.s.waves[0].number = r.waves;
        g.chapter_step(&r);
        assert!(g.s.seal.closed);
        let c = &g.s.seal.lairs[0];
        assert_eq!(c.due > 0, forced);
        if forced {
            assert_eq!(c.due, g.s.step + ticks(5.5));
            let share = c.share;
            assert!((share - 191. / 251.).abs() < 1e-5);
            g.s.step = c.due;
            g.chapter_step(&r);
            let id = g.s.seal.lairs[0].who;
            let u = mark(&mut g, id);
            assert_eq!(u.hp, u.max * share);
            g.s.step += 9 * HZ;
            g.chapter_step(&r);
            assert_eq!(g.s.seal.lairs[0].site, 0);
            assert_eq!(g.s.seal.lairs[0].who, id);
        } else {
            assert!(!g.s.looming(&r));
        }
    }
}
#[test]
fn blocked_mouth_waits_then_batters_until_the_guard_can_leave() {
    let (r, _) = setup();
    let mut g = field(&r, 0, HELL);
    awaken(&mut g, &r);
    let p = g.s.seal.lairs[0].front(&r, 0, 3.);
    let id = g.s.next();
    g.s.sites.push(Site { id, seat: g.s.mode.viewer(), k: Building::WOOD, p, hp: 1., ..Default::default() });
    g.field.rebuild(&g.s, &r);
    one(&mut g, &r, 0);
    let t = g.s.step;
    assert_eq!(g.s.seal.lairs[0].who, 0);
    g.s.step += 20 * HZ - 1;
    g.open_cradle(&r, 0);
    assert_eq!(g.s.sites.last().unwrap().hp, 1.);
    g.s.step += 1;
    g.open_cradle(&r, 0);
    assert!(g.s.sites.last().unwrap().hp <= 0.);
    assert_eq!(g.s.seal.lairs[0].struck, t + 20 * HZ);
    g.losses(&r);
    g.field.rebuild(&g.s, &r);
    g.s.step += 1;
    g.open_cradle(&r, 0);
    let c = &g.s.seal.lairs[0];
    assert_ne!(c.who, 0);
    assert_eq!(c.guards.len(), 14);
    let guard = c.guards[0];
    let u = mark(&mut g, guard);
    assert_eq!(u.k, UnitKind::FATTY);
}
#[test]
fn shell_caps_collective_damage_and_pays_only_for_an_unborn_creature() {
    let (r, _) = setup();
    let mut g = field(&r, 0, HELL);
    awaken(&mut g, &r);
    let player = g.s.mode.viewer();
    g.s.seats[player].gold = 0;
    g.chapter_step(&r);
    let c = g.s.seal.lairs.iter().find(|c| c.due > 0).unwrap();
    let site = c.site;
    let j = g.s.sites.iter().position(|b| b.id == site).unwrap();
    let hp = g.s.sites[j].hp;
    for _ in 0..5 {
        g.s.strike_site(&r, j, DamageKind::SIEGE, 1e8);
    }
    assert!((g.s.sites[j].hp - hp * 0.98).abs() < 0.01);
    round_trip(&mut g, &r);
    g.s.step += 2 * HZ - 1;
    g.s.strike_site(&r, j, DamageKind::SIEGE, 1e8);
    assert!((g.s.sites[j].hp - hp * 0.98).abs() < 0.01);
    g.s.step += 1;
    g.s.strike_site(&r, j, DamageKind::SIEGE, 1e8);
    assert!((g.s.sites[j].hp - hp * 0.96).abs() < 0.01);
    g.s.sites[j].hp = 0.;
    g.losses(&r);
    assert_eq!(g.s.seats[player].gold, 180);
    let q = g.s.seal.lairs.iter().find(|c| c.site == 0).unwrap();
    assert_eq!(q.due, 0);
    let lost = g.s.sites.iter_mut().find(|b| b.shell.is_some()).unwrap();
    lost.hp = 0.;
    g.losses(&r);
    assert_eq!(g.s.seats[player].gold, 180);
}
#[test]
fn guards_released_and_lair_sunk_once_without_double_counting_the_lord() {
    let (r, _) = setup();
    let mut g = field(&r, 0, HELL);
    awaken(&mut g, &r);
    let player = g.s.mode.viewer();
    g.s.seats[player].gold = 0;
    one(&mut g, &r, 0);
    one(&mut g, &r, 1);
    let lord = g.s.seal.lairs[0].who;
    let guard = g.s.seal.lairs[0].guards[0];
    let other = g.s.seal.lairs[1].who;
    let loot = g.s.seats[player].kit.loot;
    let t = g.s.step;
    g.s.war.actors[1].next = t + 40 * HZ;
    g.s.war.actors[1].ready = t + 5 * HZ;
    let u = mark(&mut g, lord);
    u.hp = 0.;
    u.credit = Some(player);
    g.near.rebuild(&g.s.units);
    g.calamities(&r);
    g.losses(&r);
    assert_eq!(g.s.seal.lairs[0].site, 0);
    assert_eq!(g.s.seal.lairs[0].dead, 1);
    assert!(g.s.seal.lairs[0].guards.is_empty());
    assert!(mark(&mut g, guard).alive());
    assert_ne!(g.s.seats[player].kit.loot, loot);
    assert_eq!(g.s.seats[player].gold, 1200);
    let a = g.s.war.actors.iter().find(|a| a.id == other).unwrap();
    assert_eq!(a.next, t + 20 * HZ);
    assert!(a.wrath > t);
    g.s.step += 1;
    g.losses(&r);
    assert_eq!(g.s.seats[player].gold, 1200);
    round_trip(&mut g, &r);
}
