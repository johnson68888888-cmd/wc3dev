//! Exercise the exact maps emitted by the offline converter.
use super::*;
use crate::world::*;
#[test]
fn every_deployed_map_accepts_its_recommendation_and_all_directions() {
    let (r, mut g) = setup();
    assert_eq!(r.maps.len(), 9);
    for (i, entry) in r.maps.iter().enumerate() {
        g.expedition(&r, i, entry.home, 1., true, i % 4).unwrap();
        assert_eq!(g.s.width(), entry.n);
        assert_eq!(g.s.trees.len(), entry.trunks);
        assert_eq!(g.s.centre(), entry.home);
        assert!(g.s.units.iter().all(|u| g.field.free(u.pos)));
        assert!(g.s.units.iter().filter(|u| u.seat != g.s.acting).count() > 40);
        for side in 0..4 {
            let row = g.field.lanes.row(side);
            assert!(!row.is_empty(), "{} missing direction {side}", entry.id);
            assert!(row.iter().all(|p| g.field.free(*p) && g.field.dist[p.cell()] < u16::MAX));
            g.s.waves[0].direction = side;
            for _ in 0..50 {
                g.arrive(&r, 0, Some(UnitKind::WALKER));
                let p = g.s.units.last().unwrap().pos;
                assert!(g.field.free(p) && g.field.dist[p.cell()] < u16::MAX);
            }
        }
        let board = g.board.as_ref().unwrap();
        println!(
            "{} trees {} units {} routes {:?}",
            entry.id,
            board.trees.len(),
            g.s.units.len(),
            (0..4).map(|k| g.field.lanes.row(k).len()).collect::<Vec<_>>()
        );
        assert!(entry.layer.domains.is_empty() || board.tiles.iter().any(|a| a[0] == STATUE));
        for (j, a) in board.tiles.iter().enumerate() {
            if barred(a[0]) {
                let p = P::from_tile(j, entry.n);
                assert!(!g.field.free(p) && !g.field.pass(p, g.s.acting));
            }
        }
    }
}
#[test]
fn switch_from_plains_through_arena_and_replay_the_same_invasion() {
    let (r, mut g) = setup();
    let entry = &r.maps[5];
    g.expedition(&r, 5, entry.home, 1., true, 2).unwrap();
    g.s.waves[0].next = 1;
    run(&mut g, &r, 40);
    let saved = g.save();
    run(&mut g, &r, 70);
    let after = g.save();
    g.trial(&r, HERO);
    assert_eq!(g.s.width(), 192);
    assert!(!g.field.free(P(102., 0.)));
    assert!(g.restore(&r, &saved));
    assert_eq!(g.s.width(), 512);
    run(&mut g, &r, 70);
    assert!(g.save() == after);
}
#[test]
fn forbidden_land_and_invalid_layout_leave_the_old_game_untouched() {
    let (r, mut g) = setup();
    let original = g.save();
    for (id, p) in [(30, P(0.5, 0.5)), (1, P(0.2, 10.3)), (4, P(-159.5, 0.5))] {
        assert!(g.expedition(&r, id, p, 1., true, 0).is_err());
        assert!(g.save() == original);
    }
    g.expedition(&r, 2, r.maps[2].home, 1., false, 1).unwrap();
    let b = g.board.as_ref().unwrap();
    let i = b.tiles.iter().position(|t| t[0] == LAKE).unwrap();
    let p = P::from_tile(i, b.n);
    assert!(g.water(p));
    let safe = g.save();
    assert!(g.expedition(&r, 2, p, 1., true, 0).is_err());
    let mut bad: serde_json::Value = serde_json::from_str(&safe).unwrap();
    bad["state"]["trip"]["n"] = json!(192);
    assert!(!g.restore(&r, &bad.to_string()));
    assert!(g.save() == safe);
}
#[test]
fn fog_explores_then_hides_actual_units_and_tracks_terrain() {
    let (r, mut g) = setup();
    let key = 6;
    let cc = r.maps[key].home;
    g.expedition(&r, key, cc, 1., true, 0).unwrap();
    let scout = g.s.units[0].id;
    g.s.units.retain(|u| u.id == scout || u.camp != 0);
    let p = g.field.lanes.row(0)[0];
    assert!(!g.s.visible(p) && g.s.visible(cc));
    g.s.spawn(&r, g.s.raider(), UnitKind::WALKER, p, true);
    let mut v = crate::view::View::default();
    v.pack(&g, &r);
    assert!(v.batches[10].is_empty());
    let old = g.s.units[0].pos;
    g.s.units[0].pos = p;
    g.vision(&r);
    v.pack(&g, &r);
    assert!(!v.batches[10].is_empty() && g.s.visible(p));
    g.s.units[0].pos = old;
    g.vision(&r);
    assert!(!g.s.visible(p) && g.s.shade(p) > 0);
    let before = g.map_pixels(&r, &[]);
    let save = g.save();
    assert!(g.restore(&r, &save));
    assert!(before == g.map_pixels(&r, &[]));
    g.expedition(&r, key, cc, 1., false, 1).unwrap();
    assert!(g.s.seats[g.s.acting].eyes.mask.is_empty() && g.s.visible(p));
}
#[test]
fn cliff_height_and_actual_tree_cover_affect_shots() {
    let (r, mut g) = setup();
    g.expedition(&r, 0, r.maps[0].home, 1., true, 0).unwrap();
    let b = g.board.as_ref().unwrap();
    let p = |level| P::from_tile(b.tiles.iter().position(|a| a[0] == 0 && a[1] == level).unwrap(), b.n);
    let low = p(0);
    let high = p(1);
    assert_eq!(g.advantage(&r, high, low), 1. + r.region.height.bonus);
    assert_eq!(g.advantage(&r, low, high), 1. - r.region.height.penalty);
    g.expedition(&r, 6, r.maps[6].home, 1., true, 3).unwrap();
    let midpoint = g.s.centre().offset(1., 7.);
    let a = midpoint.offset(-3., 0.);
    let z = midpoint.offset(3., 0.);
    assert!(g.clear_shot(&r, a, z));
    g.s.trees.push(Tree { p: midpoint, stock: 4 });
    g.field.rebuild(&g.s, &r);
    assert!(!g.clear_shot(&r, a, z));
    assert_eq!(g.s.sight(&r), r.region.weather[3].sight);
}
