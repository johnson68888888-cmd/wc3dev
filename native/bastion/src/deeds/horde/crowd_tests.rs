//! Special wave troops and their contacts.
use super::*;
use crate::{lab::*, tests::setup};

fn named(r: &Rules, key: &str) -> UnitKind {
    let c = &r.legion.crowd;
    match key {
        "bloat" => c.bloat.unit,
        "breaker" => c.breaker.unit,
        "ram" => c.ram.unit,
        _ => c.witch.unit,
    }
}
/// Open ground with one of the crowd in the middle and a guardsman `d` metres before it.
fn field(key: &str, d: f32) -> (crate::tests::Book, Sim, u32, u32) {
    let (r, mut g) = setup();
    let k = named(&r, key);
    let text = format!(r#"{{"unit":{},"play":"attack","slot":0}}"#, k.index());
    g.exhibit(&r, serde_json::from_str::<Exhibit>(&text).unwrap()).unwrap();
    let (me, foe) = (g.s.acting, g.s.raider());
    g.lab = None;
    g.s.units.clear();
    g.s.spawn(&r, foe, k, P(0., 0.), false);
    g.s.spawn(&r, me, UnitKind::GUARD, P(0., d), false);
    let ids = (g.s.units[0].id, g.s.units[1].id);
    g.near.rebuild(&g.s.units);
    (r, g, ids.0, ids.1)
}
fn body(g: &Sim, id: u32) -> Body {
    *g.s.units.iter().find(|u| u.id == id).unwrap()
}
#[test]
fn a_dead_bloater_bursts_once_and_only_over_its_foes() {
    for (d, struck) in [(2., true), (4., false)] {
        let (r, mut g, me, foe) = field("bloat", d);
        let raider = g.s.raider();
        g.s.spawn(&r, raider, UnitKind::WALKER, P(1., 0.), false);
        let ally = g.s.units[2].id;
        g.s.units[0].hp = 0.;
        g.near.rebuild(&g.s.units);
        let was = body(&g, foe).hp;
        g.step_rabble(&r);
        let once = body(&g, foe).hp;
        g.step_rabble(&r);
        assert_eq!(once < was, struck);
        assert_eq!(body(&g, foe).hp, once);
        assert_eq!(body(&g, ally).hp, body(&g, ally).max);
        assert_eq!(g.s.band.rabble.scars.len(), 1);
        assert_eq!(body(&g, me).hp, 0.)
    }
}
#[test]
fn a_breaker_goes_to_pieces_at_the_first_wall() {
    let (r, mut g, me, _) = field("breaker", 30.);
    let seat = g.s.acting;
    let id = g.s.next();
    let wall = crate::model::Site { seat, id, k: Building::WOOD, p: P(0., 1.), hp: 1e4, ..Default::default() };
    g.s.sites.push(wall);
    g.s.units[0].target_site = true;
    g.s.units[0].windup = 5;
    g.step_rabble(&r);
    assert!(!body(&g, me).alive());
    assert!(g.s.sites.last().unwrap().hp < 1e4 - 100.);
    assert_eq!(g.s.band.rabble.scars[0].kind, Trace::Rubble)
}
#[test]
fn a_log_strikes_wood_three_times_as_hard() {
    let (r, mut g, me, _) = field("ram", 30.);
    let seat = g.s.acting;
    for k in [Building::WOOD, Building::STONE] {
        let id = g.s.next();
        g.s.sites.push(crate::model::Site { seat, id, k, hp: 1e4, ..Default::default() })
    }
    let (u, n) = (body(&g, me), g.s.sites.len());
    assert_eq!(g.rammed(&r, &u, Some(n - 2), P(0., 0.)), 3.);
    assert_eq!(g.rammed(&r, &u, Some(n - 1), P(0., 0.)), 1.);
    let plain = Body { k: UnitKind::WALKER, ..u };
    assert_eq!(g.rammed(&r, &plain, Some(n - 2), P(0., 0.)), 1.)
}
#[test]
fn a_witch_calls_three_of_her_dead_and_no_more_than_a_wave_allows() {
    let (r, mut g, me, foe) = field("witch", 40.);
    let seat = g.s.raider();
    let fill = |g: &mut Sim| {
        for i in 0..5 {
            g.s.spawn(&r, seat, UnitKind::WALKER, P(1. + i as f32 * 0.5, 0.), false);
            g.s.units.last_mut().unwrap().hp = 0.
        }
    };
    fill(&mut g);
    assert_eq!(g.wake_dead(&r, P(0., 0.), seat), 3);
    let risen: Vec<_> = g.s.units.iter().filter(|u| u.alive() && u.k == UnitKind::WALKER).copied().collect();
    assert!(risen.len() == 3 && risen.iter().all(|u| u.hp == u.max * 0.5 && u.rise > g.s.step));
    assert_eq!(g.wake_dead(&r, P(0., 0.), seat), 2);
    assert_eq!(g.wake_dead(&r, P(0., 0.), seat), 0);
    for _ in 0..12 {
        fill(&mut g);
        g.wake_dead(&r, P(0., 0.), seat);
    }
    assert_eq!(g.s.band.rabble.risen.1, 30);
    // She calls by herself after her eight seconds, and never strikes.
    let was = body(&g, foe).hp;
    g.s.band.rabble.risen.1 = 0;
    let from = g.s.step;
    while g.s.band.rabble.risen.1 == 0 && g.s.step < from + HZ * 9 {
        g.s.step += 1;
        g.near.rebuild(&g.s.units);
        g.step_rabble(&r)
    }
    assert_eq!(g.s.step - from, ticks(8.) + 1);
    assert!(body(&g, me).condition.casting > g.s.step && body(&g, foe).hp == was)
}
#[test]
fn a_witch_walks_to_the_city_with_the_horde_and_strikes_nobody() {
    let (r, mut g) = setup();
    g.s.units.clear();
    let start = P(0., 60.);
    g.s.spawn(&r, g.s.raider(), named(&r, "witch"), start, false);
    let id = g.s.units[0].id;
    let (hp, from) = (g.s.sites.iter().map(|b| b.hp).sum::<f32>(), start.dist2(P(0., 0.)));
    for _ in 0..HZ * 20 {
        g.step(&r);
        assert!(g.s.units.iter().find(|u| u.id == id).is_none_or(|u| u.windup == 0))
    }
    let now = g.s.units.iter().find(|u| u.id == id).unwrap().pos.dist2(P(0., 0.));
    assert!(now < from * 0.7, "{now} of {from}");
    assert_eq!(g.s.sites.iter().map(|b| b.hp).sum::<f32>(), hp)
}
#[test]
fn the_laboratory_shows_a_call_every_round() {
    let (r, mut g) = setup();
    let text = format!(r#"{{"unit":{},"play":"cast","slot":0}}"#, named(&r, "witch").index());
    g.exhibit(&r, serde_json::from_str::<Exhibit>(&text).unwrap()).unwrap();
    let mut calls = 0;
    for _ in 0..HZ * 10 {
        let was = g.s.band.rabble.risen.1;
        g.step(&r);
        calls += u32::from(was == 0 && g.s.band.rabble.risen.1 == 3)
    }
    assert!(calls >= 2, "{calls}")
}
/// Everybody who comes with wave `n` at `difficulty`, by kind.
fn arrivals(difficulty: f32, n: u32) -> (crate::tests::Book, std::collections::BTreeMap<UnitKind, u32>, u32) {
    let (r, mut g) = setup();
    g.s.units.clear();
    g.s.difficulty = difficulty;
    g.s.waves[0].number = n - 1;
    g.s.step = g.s.waves[0].next;
    let mut told = std::collections::BTreeMap::new();
    let mut seen = g.s.next_id;
    let mut most = 0;
    while g.s.waves[0].remaining > 0 || g.s.waves[0].number < n {
        g.wave_clock(&r);
        for u in g.s.units.iter().filter(|u| u.id > seen) {
            *told.entry(u.k).or_insert(0) += 1
        }
        seen = g.s.next_id;
        most = most.max(g.s.units.iter().filter(|u| u.k == r.legion.crowd.breaker.unit).count() as u32);
        g.s.step += 1
    }
    (r, told, most)
}
#[test]
fn the_crafted_join_the_waves_from_their_own_wave_on() {
    let count = |difficulty: f32, n: u32| {
        let (r, told, most) = arrivals(difficulty, n);
        let of = |key: &str| told.get(&named(&r, key)).copied().unwrap_or(0);
        let walkers = UnitKind::WALKERS.iter().map(|k| told.get(k).copied().unwrap_or(0)).sum::<u32>();
        assert!(told.values().sum::<u32>() >= r.wave.size.base as u32);
        ([of("bloat"), of("ram"), of("breaker"), of("witch")], walkers, most)
    };
    assert_eq!(count(1., 3).0, [0; 4]);
    let (four, ..) = count(1., 4);
    assert!(four[0] > 0 && four[1..] == [0; 3], "{four:?}");
    let (five, ..) = count(1., 5);
    assert!(five[1] > 0 && five[2] == 0, "{five:?}");
    let (nine, walkers, most) = count(2.2, 9);
    let all = (walkers + nine[0] + nine[1]) as f32;
    assert!((nine[0] as f32 / all - 0.06).abs() < 0.025 && (nine[1] as f32 / all - 0.05).abs() < 0.025, "{nine:?}");
    assert!(nine[2] > 0 && most <= 12 && nine[3] == 2, "{nine:?}");
    assert_eq!(count(1.5, 7).0[3], 1);
    assert_eq!(count(1.5, 6).0[3], 0);
    assert_eq!(count(1., 7).0[3], 0);
    assert_eq!(count(0.7, 8).0[2], 0)
}
/// Twelve rams set off on one spot. Returns the share of pairs that stand in each other's bodies, in thousandths, and
/// how many of the rams hit a building within `seconds`.
fn march_of_rams(body: f32, seconds: u32) -> (u32, usize) {
    const WIDE: f32 = 1.27;
    let (mut r, mut g) = setup();
    let k = named(&r, "ram");
    r.units[k].body = body;
    g.s.units.clear();
    g.s.waves[0].number = r.waves;
    // More are still to come: the last few of a match pass through each other on purpose.
    g.s.waves[0].king_at = u32::MAX;
    let seat = g.s.raider();
    for i in 0..12 {
        let p = P(34.5 + (i % 4) as f32 * 0.7, 0.5 + (i / 4) as f32 * 0.7);
        g.s.spawn(&r, seat, k, p, false)
    }
    let (mut met, mut inside, mut struck) = (0, 0, std::collections::BTreeSet::new());
    for step in 0..seconds * HZ {
        g.step(&r);
        for u in &mut g.s.units {
            u.hp = u.max;
            if u.swing > 0 {
                struck.insert(u.id);
            }
        }
        if step < 8 * HZ {
            continue;
        }
        let rams: Vec<P> = g.s.units.iter().filter(|u| u.k == k).map(|u| u.pos).collect();
        for (i, a) in rams.iter().enumerate() {
            for b in &rams[i + 1..] {
                met += 1;
                inside += (a.dist2(*b) < math::square(WIDE * 0.8)) as u32;
            }
        }
    }
    (inside * 1000 / met, struck.len())
}
#[test]
fn rams_walk_beside_each_other_and_still_reach_the_walls() {
    let (r, _) = setup();
    let wide = r.units[named(&r, "ram")].body;
    let (narrow, now) = (march_of_rams(0.34, 40), march_of_rams(wide, 40));
    println!("overlap per mille and rams at work: before {narrow:?} now {now:?}");
    assert!(now.0 < 40 && narrow.0 > 200, "{narrow:?} {now:?}");
    assert!(now.1 >= 10, "{narrow:?} {now:?}");
}
