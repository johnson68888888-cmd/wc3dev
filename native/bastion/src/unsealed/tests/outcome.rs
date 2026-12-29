//! Chapter settlement and outcome tests.
use super::*;

#[test]
fn field_capacity_carries_the_old_road_rank_and_king_across_a_save() {
    for n in [9, 12] {
        let (mut r, _) = setup();
        r.preset.endless = true;
        let mut g = field(&r, 0, HELL);
        let len = g.s.units.len();
        let w = &mut g.s.waves[0];
        w.number = n;
        w.next = 100;
        w.start = 1;
        w.remaining = 2;
        w.count = 2;
        w.king_at = 100;
        w.direction = 3;
        w.extra.push((99, ELITE));
        g.s.units.resize(MAX_BODIES, Body::default());
        g.wave_clock(&r);
        let w = &g.s.waves[0];
        assert_eq!(w.number, n + 1);
        let current = w.direction;
        let old = w.throne.waiting.front().unwrap();
        assert_eq!((old.number, old.direction, old.remaining), (n, 3, 2));
        assert_eq!(old.extra, [ELITE]);
        assert_eq!(w.count, w.remaining);
        g.s.units.truncate(len);
        round_trip(&mut g, &r);
        g.call_waiting(&r, 0);
        let w = &g.s.waves[0];
        assert!(!w.queued());
        assert_eq!(w.direction, current);
        let added = &g.s.units[len..];
        assert_eq!(added.len(), 4);
        assert_eq!(added[0].k, if n == 9 { KING } else { r.unsealed.hell.father });
        assert_eq!(added[1].k, ELITE);
        assert!(added[2..].iter().all(|u| u.k == r.legion.crowd.witch.unit));
        for u in &added[1..] {
            assert_eq!(u.growth, (n - 1) as f32)
        }
        g.call_waiting(&r, 0);
        assert_eq!(g.s.units.len(), len + 4);
        round_trip(&mut g, &r);
    }
}
#[test]
fn the_first_witch_keeps_her_place_across_capacity_and_a_hive_breach() {
    let (r, _) = setup();
    let mut g = field(&r, 0, HELL);
    let witch = &r.legion.crowd.witch;
    let n = (1..=r.unsealed.hell.waves).find(|&n| g.witches(&r, n) > 0).unwrap();
    let w = &mut g.s.waves[0];
    w.number = n;
    w.count = 10;
    w.remaining = 9;
    w.start = 1;
    w.next = g.s.step;
    let before = g.s.units.len();
    g.s.units.resize(MAX_BODIES, Body::default());
    g.wave_clock(&r);
    assert_eq!(g.s.waves[0].number, n + 1);
    g.s.units.truncate(before);
    round_trip(&mut g, &r);
    g.s.sites.iter_mut().find(|b| b.k == Building::HIVE).unwrap().hp = 0.;
    g.losses(&r);
    round_trip(&mut g, &r);
    for _ in 0..HZ * 90 {
        if g.s.waves[0].throne.ruin.is_none() {
            break;
        }
        g.s.step += 1;
        g.wave_clock(&r)
    }
    assert!(g.s.waves[0].throne.ruin.is_none());
    let led = g.s.units[before..].iter().filter(|u| u.k == witch.unit && u.growth == (n - 1) as f32);
    assert_eq!(led.count() as u32, g.witches(&r, n) - 1);
}
#[test]
fn backlog_stops_the_endless_clock_without_losing_a_single_soldier() {
    let (mut r, _) = setup();
    r.preset.endless = true;
    let mut g = field(&r, 0, HELL);
    let mut expected = 0;
    let initial = g.s.units.len();
    g.s.units.resize(MAX_BODIES, Body::default());
    let cap = u64::from(g.wave_size(&r, 0, 12)) * 2;
    g.s.waves[0].number = 12;
    for n in 13..16 {
        g.s.step = g.s.waves[0].next;
        g.wave_clock(&r);
        let w = &g.s.waves[0];
        if expected > cap {
            assert_eq!(n - 1, w.number);
            break;
        }
        assert_eq!(n, w.number);
        expected += u64::from(w.count) + w.extra.len() as u64;
        assert_eq!(w.backlog(), expected);
    }
    assert!(expected > cap);
    g.s.units.truncate(initial);
    round_trip(&mut g, &r);
    let w = &mut g.s.waves[0];
    let ready = w.number;
    w.next = g.s.step;
    g.wave_clock(&r);
    assert_eq!(g.s.waves[0].number, ready);
    assert_eq!(g.s.units.len() - initial + g.s.waves[0].backlog() as usize, expected as usize);
    g.s.step += 1;
    g.wave_clock(&r);
    assert_eq!(g.s.waves[0].number, ready + 1);
}

#[test]
fn a_killing_blow_after_the_cast_cannot_leave_an_invalid_checkpoint() {
    let (r, _) = setup();
    let mut g = field(&r, 0, HELL);
    awaken(&mut g, &r);
    one(&mut g, &r, 0);
    one(&mut g, &r, 1);
    let lord = g.s.seal.lairs[0].who;
    g.near.rebuild(&g.s.units);
    g.calamities(&r);
    mark(&mut g, lord).hp = 0.;
    g.losses(&r);
    assert_eq!(g.s.war.fallen, 1);
    assert_eq!(g.s.war.actors[0].clip, war::DEATH);
    assert!(g.s.war.actors[1].wrath > g.s.step);
    round_trip(&mut g, &r);
    g.s.step += 1;
    g.near.rebuild(&g.s.units);
    g.calamities(&r);
    g.losses(&r);
    assert_eq!(g.s.war.fallen, 1);
}
#[test]
fn ending_needs_the_last_lair_but_an_endless_run_needs_only_the_hive() {
    for endless in [false, true] {
        let (mut r, _) = setup();
        r.preset.endless = endless;
        let mut g = field(&r, 0, HELL);
        let [king, father] = pair(&mut g, &r);
        mark(&mut g, king).hp = 0.;
        mark(&mut g, father).hp = 0.;
        for _ in 0..=6 * HZ {
            g.begin_tick();
            g.losses(&r);
        }
        assert_eq!(g.s.end, 0);
        assert!(g.s.seal.freed > 0);
        if endless {
            let hive = g.s.sites.iter_mut().find(|b| b.k == Building::HIVE).unwrap();
            hive.hp = 0.;
            g.losses(&r);
            assert!(g.s.seal.looming());
        } else {
            let raider = g.s.raider();
            let assault = g.s.assault(&r);
            for u in &mut g.s.units {
                if assault.column(u) == Some(raider) && u.alive() {
                    u.hp = 0.;
                }
            }
            g.s.seats[raider].colony.as_mut().unwrap().hatch.clear();
            for n in 0..5 {
                assert_eq!(g.s.end, 0);
                g.s.sites.iter_mut().find(|b| b.shell.is_some()).unwrap().hp = 0.;
                g.losses(&r);
                assert_eq!(g.s.seal.lairs.iter().filter(|c| c.site == 0).count(), n + 1);
            }
        }
        assert_eq!(g.s.end, 1);
        assert_eq!(g.s.last_chapter(&r), !endless);
    }
}

#[test]
fn foreign_lair_or_spoofed_rank_cannot_be_loaded() {
    let (r, _) = setup();
    let mut g = field(&r, 0, HELL);
    awaken(&mut g, &r);
    let original = g.save();
    g.s.seal.lairs[0].site = g.s.seal.lairs[1].site;
    let bad = g.save();
    g.load(&r, &original).unwrap();
    assert!(g.load(&r, &bad).is_err());
    assert_eq!(g.save(), original);
    let w = &mut g.s.waves[0];
    w.number = 9;
    w.remaining = 1;
    w.count = 1;
    assert!(g.more_waves(&r, 0));
    let w = &mut g.s.waves[0];
    w.number += 1;
    w.throne.waiting.front_mut().unwrap().extra.push(UnitKind::SCOUT);
    assert!(!g.s.valid_chapter(&r));
}

#[test]
fn endless_losses_are_counted_past_the_last_shown_wave_and_grades_use_the_same_table() {
    let (mut r, _) = setup();
    r.preset.endless = true;
    let mut g = field(&r, 0, HELL);
    let owner = g.s.acting;
    g.s.waves[0].number = 57;
    for _ in 0..2 {
        let id = g.s.next();
        g.s.sites.push(Site { seat: owner, hp: 0., k: Building::BARRACKS, id, ..Default::default() });
    }
    g.losses(&r);
    let run = &g.s.seats[owner].record.run;
    assert_eq!(run.leaks.len(), 16);
    assert_eq!(run.leaks[15], 2);
    let d = &r.legacy.score;
    let score = d.tally(57, 12, true, &run.leaks, 9);
    assert_eq!(score, 90);
    assert_eq!(d.grade(score), "S");
    assert_eq!(d.grade(89), "A");
    assert_eq!(d.tally(0, 12, false, &[10], 0), 0);
}

#[test]
fn breaching_the_hive_at_night_can_be_saved_on_the_same_step() {
    let (r, _) = setup();
    for map in [0, 2, 3] {
        let mut g = field(&r, map, HELL);
        g.s.waves[0].number = 3;
        g.s.waves[0].start = g.s.step;
        g.night_events(&r);
        assert!(g.s.land.vigil.is_some());
        let hive = g.s.sites.iter_mut().find(|b| b.k == Building::HIVE).unwrap();
        hive.hp = 0.;
        g.losses(&r);
        assert_eq!(g.s.waves[0].number, 12);
        assert!(g.s.valid_vigil(&r), "old night still active on map {map}");
        round_trip(&mut g, &r);
        let before = g.s.units.len();
        g.night_events(&r);
        assert_eq!(g.s.units.len(), before);
    }
}
