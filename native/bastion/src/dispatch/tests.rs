//! Check wave notices and night events.
use super::*;
use crate::{game::Sim, gear::Action::*, tests::setup};
fn front(g: &mut Sim, r: &Rules, k: usize, number: u32) {
    g.expedition(r, k, r.maps[k].home, 1., false, 0).unwrap();
    g.s.step = ticks(r.climate.night.len) + 1;
    g.s.waves[0].number = number - 1;
    g.s.waves[0].next = g.s.step + ticks(r.climate.night.dusk);
    g.s.events.rows.clear();
}
fn news(g: &Sim) -> Vec<Notice> {
    g.s.events.rows.iter().filter_map(|m| if let Event::Dispatch(d) = m.event { Some(d) } else { None }).collect()
}
fn dawn(g: &mut Sim, r: &Rules) {
    g.s.waves[0].number += 1;
    g.s.waves[0].start = g.s.step;
    g.s.step += ticks(r.climate.night.len);
    g.s.waves[0].next = g.s.step + ticks(r.climate.night.dusk) + 1;
    g.s.events.rows.clear();
    g.night_events(r);
}
#[test]
fn streak_rewards_all_thresholds_while_the_chain_is_live_and_only_for_the_killer() {
    let (r, mut g) = setup();
    let id = g.s.acting;
    let other = g.s.raider();
    let body = g.s.units[0];
    let damage = g.stats(&r, &body).damage;
    let mut killed = 0;
    for (tier, n) in [15, 40, 80, 150].into_iter().enumerate() {
        g.s.events.rows.clear();
        for _ in killed..n {
            g.s.spawn(&r, other, UnitKind::WALKER, P(12., 0.), false);
            g.s.units.last_mut().unwrap().hp = 0.;
        }
        g.losses(&r);
        killed = n;
        let notice = Notice::Streak { seat: id, tier, kills: n };
        assert_eq!(news(&g), vec![notice]);
        assert!(notice.visible(id) && !notice.visible(other));
        assert_eq!(g.s.seats[id].streak.count, n);
        assert!((g.stats(&r, &body).damage / damage - (1. + 0.05 * (tier + 1) as f32)).abs() < 0.0001);
        assert_eq!(g.s.seats[other].streak.power(&r, 0), 1.);
        g.s.step += 1;
    }
    let saved = g.save();
    g.load(&r, &saved).unwrap();
    assert_eq!(g.s.seats[id].streak.summary(&r, g.s.step)["count"], 150);
    let end = g.s.seats[id].streak.until;
    assert_eq!(end, 3 + ticks(4.5));
    for (count, until) in [(151, end), (150, end + HZ), (150, g.s.step)] {
        let mut broken: Value = serde_json::from_str(&saved).unwrap();
        broken["state"]["seats"][id.index()]["streak"] = json!({"count":count,"until":until});
        assert!(!g.restore(&r, &broken.to_string()));
        assert_eq!(g.save(), saved);
    }
    g.s.step = end - 1;
    assert!(g.stats(&r, &body).damage > damage);
    g.step(&r);
    assert_eq!(g.stats(&r, &body).damage, damage);
    assert!(g.s.seats[id].streak.empty());
    let expired = g.save();
    g.load(&r, &expired).unwrap();
    assert_eq!(g.save(), expired);
}
#[test]
fn capped_weapons_announce_only_the_accepted_upgrade_and_only_once() {
    let (r, mut g) = setup();
    g.trial(&r, UnitKind::IRON_GUARD);
    g.gear(&r, Practice).unwrap();
    let p = g.s.seats[g.s.acting].leader.p;
    for d in &mut g.s.seats[g.s.acting].kit.drops {
        d.p = p
    }
    g.gear(&r, Sweep { min: 0 }).unwrap();
    let id = g.s.acting;
    let base = *r.stores.kinds[1].bases.iter().find(|&&b| r.stores.bases[b].slot == 0).unwrap();
    let kit = &mut g.s.seats[id].kit;
    kit.slots[0] = Some(kit.workshop.roll_item(&r, 1, base, 4, 1));
    for _ in 1..r.stores.upgrade.max {
        g.gear(&r, Hammer { slot: 0 }).unwrap()
    }
    assert!(news(&g).is_empty());
    g.gear(&r, Hammer { slot: 0 }).unwrap();
    assert!(g.gear(&r, Hammer { slot: 0 }).is_err());
    assert_eq!(news(&g), vec![Notice::Weapon { seat: id, hero: 1 }]);
    // He raises the hammer for it, unless he walks on.
    let pose = g.hero_pose(&r, id).unwrap().0;
    g.s.step += 10;
    assert!(g.hero_pose(&r, id).unwrap().0 > pose);
    let hero = g.s.seats[id].leader.id;
    g.s.units.iter_mut().find(|u| u.id == hero).unwrap().pos.0 += 0.2;
    assert!(g.hero_pose(&r, id).is_none());
}
#[test]
fn an_expedited_night_survives_reload_and_dawn_clears_the_blizzard() {
    let (r, mut g) = setup();
    front(&mut g, &r, 3, 3);
    g.s.waves[0].next += 100;
    let sky = g.s.weather(&r);
    g.expedite(&r).unwrap();
    g.step(&r);
    assert_eq!(news(&g), vec![Notice::Night { row: 0, wave: 3, dawn: false, count: 0 }]);
    let save = g.save();
    g.load(&r, &save).unwrap();
    assert_eq!(g.s.weather(&r).z_spd, sky.z_spd * 0.8);
    assert_eq!(g.s.weather(&r).sight, sky.sight * 0.7);
    g.step(&r);
    assert!(news(&g).is_empty());
    g.s.waves[0].number = 2;
    dawn(&mut g, &r);
    assert_eq!(g.s.weather(&r).z_spd, sky.z_spd);
    assert_eq!(news(&g), vec![Notice::Night { row: 0, wave: 3, dawn: true, count: 0 }]);
}
#[test]
fn the_two_shores_flood_but_the_hinterland_does_not_and_a_restored_dusk_spawns_nobody() {
    let (r, mut g) = setup();
    front(&mut g, &r, 2, 3);
    g.night_events(&r);
    assert!(g.s.land.vigil.unwrap().tide);
    assert_eq!(news(&g).len(), 2);
    let mut u = *g.s.units.last().unwrap();
    assert_eq!(u.k, UnitKind::WALKER);
    assert_eq!(g.s.tidal_speed(&r, &u), 0.45);
    u.seat = g.s.acting;
    assert_eq!(g.s.tidal_speed(&r, &u), 0.55);
    u.pos = g.s.centre();
    assert_eq!(g.s.tidal_speed(&r, &u), 1.);
    let save = g.save();
    g.load(&r, &save).unwrap();
    g.night_events(&r);
    assert_eq!(g.save(), save);
    assert!(news(&g).is_empty());
    dawn(&mut g, &r);
    assert!(g.s.land.vigil.is_none());
    assert_eq!(news(&g), vec![Notice::Night { row: 0, wave: 3, dawn: true, count: 0 }]);
}
#[test]
fn mining_raid_checks_the_actual_garrison_and_split_clocks_do_not_duplicate_a_raid() {
    let (r, mut g) = setup();
    for guard in [true, false] {
        front(&mut g, &r, 0, 3);
        let (i, d) = r.maps[0]
            .layer
            .sites
            .iter()
            .enumerate()
            .find(|(_, d)| d.kind == crate::frontier::defs::Kind::Mine)
            .unwrap();
        let id = g.s.acting;
        g.s.seats[id].frontier.claims[i].own = true;
        for u in &mut g.s.units {
            if u.seat == id {
                u.pos = d.p().offset(2. * d.reach, 0.)
            }
        }
        if guard {
            g.s.units[0].pos = d.p()
        }
        g.s.mode.waves.push(g.s.mode.waves[0]);
        g.s.waves.push(Wave { number: 2, next: g.s.waves[0].next + 1, ..Wave::default() });
        let before = g.s.units.len();
        g.night_events(&r);
        let n = g.s.units.len() - before;
        assert!((1..=4).contains(&n));
        assert!(g.s.units[before..].iter().all(|u| u.k == UnitKind::RUNNER && g.field.free(u.pos)));
        g.s.step += 1;
        g.night_events(&r);
        assert_eq!(g.s.seats[id].frontier.claims[i].own, guard);
        assert_eq!(news(&g), vec![Notice::Night { row: 0, wave: 3, dawn: false, count: n as u32 }]);
        assert_eq!(g.s.units.len(), before + n);
    }
}
#[test]
fn canyon_champions_only_come_on_the_two_published_nights() {
    let (r, mut g) = setup();
    for (wave, expected) in [(4, 0), (5, 1), (7, 0), (8, 2), (10, 0)] {
        front(&mut g, &r, 1, wave);
        let before = g.s.units.len();
        g.night_events(&r);
        assert_eq!(g.s.units.len() - before, expected);
        assert!(g.s.units[before..].iter().all(|u| u.k == CHAMPION && g.field.free(u.pos)));
    }
}

#[test]
fn preview_does_not_advance_randomness_and_every_segment_of_the_march_is_open() {
    let (r, mut g) = setup();
    for key in 0..r.maps.len() {
        front(&mut g, &r, key, 3);
        let saved = g.save();
        let preview = g.fronts(&r);
        assert_eq!(saved, g.save());
        let next = &preview["rows"][0]["next"];
        assert_eq!(next["wave"], 3);
        assert_eq!(next["size"], g.wave_size(&r, 0, 3));
        if key == 0 {
            assert_eq!(next["omens"], json!([0]))
        }
        let paths = preview["paths"].as_array().unwrap();
        assert!(!paths.is_empty());
        for path in paths {
            let line: Vec<P> = serde_json::from_value(path["path"].clone()).unwrap();
            assert!(g.field.lanes.row(path["side"].as_u64().unwrap() as usize).contains(&line[0]));
            let mut p = line[0];
            for &q in line.iter().skip(1) {
                assert!(p.0 == q.0 || p.1 == q.1);
                while p != q {
                    p = g.field.next_open(p).unwrap();
                    assert!(g.field.free(p))
                }
            }
        }
        g.expedite(&r).unwrap();
        g.step(&r);
        let now = g.fronts(&r);
        let row = &now["rows"][0];
        assert_eq!(row["wave"], 3);
        assert_eq!(row["size"], next["size"]);
        assert_eq!(row["roads"].as_array().unwrap().len(), if next["twin"] == true { 2 } else { 1 });
        assert!(now["paths"].as_array().unwrap().iter().all(|a| a["status"] == 3));
    }
}
#[test]
fn reinforcements_in_the_briefing_match_the_queue_and_hells_king() {
    let (r, mut g) = setup();
    g.s.difficulty = crate::waves::HELL;
    for n in [1, 3, 6, 7, 9, 12] {
        let w = &mut g.s.waves[0];
        w.number = n - 1;
        w.king_at = 0;
        w.remaining = 0;
        w.extra.clear();
        w.next = g.s.step + 1;
        let preview = g.fronts(&r);
        let expected = &preview["rows"][0]["next"];
        g.step(&r);
        let w = &g.s.waves[0];
        assert_eq!(w.number, n);
        for pair in expected["kinds"].as_array().unwrap() {
            let k = pair[0].as_u64().unwrap() as usize;
            let actual = if k == KING.index() || k == r.unsealed.hell.father.index() {
                usize::from(w.king_at > 0)
            } else if k == r.legion.crowd.witch.unit.index() {
                (0..w.count).filter(|&j| g.column_unit(&r, n, j) == Some(r.legion.crowd.witch.unit)).count()
            } else {
                w.extra.iter().filter(|(_, u)| u.index() == k).count()
            };
            assert_eq!(pair[1], actual)
        }
        assert_eq!(expected["king"], n == 9 || n == 12);
        assert_eq!(expected["father"], n == 12);
        let shown = expected["kinds"].as_array().unwrap().iter().any(|q| q[0] == r.legion.crowd.witch.unit.index());
        assert_eq!(shown, n >= 7);
    }
}

#[test]
fn only_one_growing_blade_or_automatic_awakening_is_reported_per_crossing() {
    let (mut r, mut g) = setup();
    g.trial(&r, UnitKind::SCOUT);
    let id = g.s.acting;
    g.gear(&r, Practice).unwrap();
    let p = g.s.seats[id].leader.p;
    for d in &mut g.s.seats[id].kit.drops {
        d.p = p
    }
    g.gear(&r, Sweep { min: 0 }).unwrap();
    let kit = &mut g.s.seats[id].kit;
    let max = r.stores.upgrade.max;
    let mut piece = kit.slots[0].take().unwrap();
    kit.slots.fill(None);
    let base = piece.base;
    piece.set = None;
    let growth = &r.stores.growth;
    piece.grow = Some(growth.cap * growth.per - 1);
    kit.slots[0] = Some(piece);
    kit.level[0] = max - 1;
    kit.routine.cap = max;
    kit.mats.fill(0);
    kit.mats[0] = r.stores.upgrade.cost[max - 1][0];
    // A mod can require a second material. Missing it must not change the hammer level.
    r.stores.upgrade.cost[max - 1][1] = 1;
    g.gear_routine(&r);
    assert_eq!(g.s.seats[id].kit.level[0], max - 1);
    assert!(news(&g).is_empty());
    g.s.seats[id].kit.mats[1] = 1;
    g.gear_routine(&r);
    g.gear_routine(&r);
    assert_eq!(news(&g), vec![Notice::Weapon { seat: id, hero: 0 }]);
    g.s.events.rows.clear();
    for i in 1..3 {
        let u = &mut g.s.units[i];
        u.hp = 0.;
        u.slain = true;
        u.credit = Some(id);
        g.losses(&r);
    }
    assert_eq!(news(&g), vec![Notice::Growth { seat: id, base }]);
}
#[test]
fn the_night_puts_nobody_into_a_pocket_without_a_way_out() {
    let (r, mut g) = setup();
    front(&mut g, &r, 2, 3);
    let p = g.field.lanes.row(0)[0];
    let count = |g: &mut Sim| {
        g.s.units.clear();
        for _ in 0..60 {
            g.night_unit(&r, g.s.raider(), UnitKind::WALKER, p, 3)
        }
        (g.s.units.len(), g.s.units.iter().filter(|u| u.pos.0 > p.0).count())
    };
    let open = count(&mut g);
    assert!(open.1 > 0 && open.0 > open.1);
    let east = |i: usize| P::center(i).0 > p.0 - 0.6;
    g.field.dist.iter_mut().enumerate().filter(|(i, _)| east(*i)).for_each(|(_, d)| *d = u16::MAX);
    let road = p.cell();
    g.field.dist[road] = 1;
    let shut = count(&mut g);
    assert!(shut.0 > 0);
    assert!(g.s.units.iter().all(|u| u.pos.cell() == road || !east(u.pos.cell())));
    g.field.dist.fill(u16::MAX);
    assert!(count(&mut g).1 > 0, "a town behind closed walls still has its night");
}
