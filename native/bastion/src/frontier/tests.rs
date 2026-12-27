//! Test ownership and recovery through real generated layouts.
use super::*;
use crate::math;
fn place(g: &mut Sim, r: &Rules, k: usize, skin: &str) -> (usize, P) {
    g.expedition(r, k, r.maps[k].home, 1., true, 0).unwrap();
    let index = r.maps[k].layer.sites.iter().position(|d| d.skin == skin).unwrap();
    let d = &r.maps[k].layer.sites[index];
    let p = g.approach(r, d.p()).unwrap();
    assert!(p.dist2(d.p()) <= math::square(d.reach), "{skin} stops outside interaction range");
    g.s.units.retain(|u| u.camp > 0 || u.seat == g.s.acting);
    g.s.units[0].pos = p;
    g.s.units[0].prev = p;
    g.s.units[0].hold = true;
    g.near.rebuild(&g.s.units);
    (index, p)
}
fn check_sites(g: &mut Sim, r: &Rules, n: u32) {
    g.near.rebuild(&g.s.units);
    for _ in 0..n {
        g.s.step += 1;
        g.site_step(r)
    }
}
#[test]
fn voluntary_capture_contest_loss_and_income() {
    let (r, mut g) = setup();
    let (i, p) = place(&mut g, &r, 1, "lumber");
    let income = g.revenue(&r);
    check_sites(&mut g, &r, 30);
    assert!((g.s.seats[g.s.acting].frontier.claims[i].progress - 0.5).abs() < 0.001);
    g.s.spawn(&r, g.s.raider(), UnitKind::WALKER, p, true);
    check_sites(&mut g, &r, 60);
    assert!((g.s.seats[g.s.acting].frontier.claims[i].progress - 0.5).abs() < 0.001);
    g.s.units.pop();
    check_sites(&mut g, &r, 30);
    assert!(g.s.seats[g.s.acting].frontier.claims[i].own);
    assert_eq!(g.revenue(&r)[1], income[1] + r.frontier.lumber.wood);
    let stock = g.s.seats[g.s.acting].wood;
    g.s.step = r.income * HZ * 2;
    g.production(&r);
    assert_eq!(g.s.seats[g.s.acting].wood, stock + income[1] + r.frontier.lumber.wood);
    g.s.units[0].pos = g.s.centre();
    g.vision(&r);
    assert!(g.s.visible(p));
    g.s.spawn(&r, g.s.raider(), UnitKind::WALKER, p, false);
    check_sites(&mut g, &r, 115);
    assert!(g.s.seats[g.s.acting].frontier.claims[i].own);
    check_sites(&mut g, &r, 5);
    assert!(!g.s.seats[g.s.acting].frontier.claims[i].own);
    assert_eq!(g.revenue(&r)[1], income[1]);
}
#[test]
fn rocks_tower_heal_and_mine_are_live() {
    let (r, mut g) = setup();
    let (i, p) = place(&mut g, &r, 1, "trap");
    g.s.seats[g.s.acting].frontier.claims[i].own = true;
    for _ in 0..5 {
        g.s.spawn(&r, g.s.raider(), UnitKind::FATTY, p, false)
    }
    check_sites(&mut g, &r, 5);
    assert_eq!(g.s.seats[g.s.acting].frontier.claims[i].ready, 0);
    g.s.spawn(&r, g.s.raider(), UnitKind::FATTY, p, false);
    check_sites(&mut g, &r, 5);
    let u = g.s.units.last().unwrap();
    assert!(u.hp < u.max && u.stun == g.s.step + ticks(r.frontier.trap.stun));
    assert_eq!(g.s.seats[g.s.acting].frontier.claims[i].ready, g.s.step + ticks(r.frontier.trap.cd));
    let (i, p) = place(&mut g, &r, 0, "tower");
    g.s.seats[g.s.acting].frontier.claims[i].own = true;
    g.s.spawn(&r, g.s.raider(), UnitKind::FATTY, p, true);
    g.s.spawn(&r, g.s.raider(), UnitKind::FATTY, p.offset(3., 0.), false);
    check_sites(&mut g, &r, 1);
    let u = g.s.units.last().unwrap();
    assert!(u.hp < u.max);
    let v = g.s.units[g.s.units.len() - 2];
    assert_eq!(v.hp, v.max);
    place(&mut g, &r, 0, "shrine");
    g.s.units[0].hp = 1.;
    check_sites(&mut g, &r, 60);
    assert_eq!(g.s.units[0].hp, 1. + r.frontier.shrine.heal * DT * r.frontier.every as f32);
    let (i, _) = place(&mut g, &r, 0, "iron-mine");
    check_sites(&mut g, &r, 60);
    assert!(g.s.seats[g.s.acting].frontier.claims[i].own);
    assert_eq!(g.s.seats[g.s.acting].kit.mats[0], r.frontier.iron.scrap);
    let saved = g.save();
    check_sites(&mut g, &r, ticks(r.frontier.iron.cd));
    assert_eq!(g.s.seats[g.s.acting].kit.mats[0], 2 * r.frontier.iron.scrap);
    assert!(g.restore(&r, &saved));
    check_sites(&mut g, &r, ticks(r.frontier.iron.cd) - 1);
    assert_eq!(g.s.seats[g.s.acting].kit.mats[0], r.frontier.iron.scrap);
}
#[test]
fn guards_lock_treasure_and_opening_is_persistent() {
    let (r, mut g) = setup();
    for (key, skin) in [(3, "cache"), (2, "court-vault"), (5, "arcane-library")] {
        let (i, _) = place(&mut g, &r, key, skin);
        let d = &r.maps[key].layer.sites[i];
        let c = d.watch as usize;
        assert!(g.s.camps[c].left > 0);
        check_sites(&mut g, &r, 80);
        assert!(!g.s.seats[g.s.acting].frontier.claims[i].own);
        assert!(!g.field.free(d.p()));
        for u in &mut g.s.units {
            if u.camp as usize == c + 1 {
                u.hp = 0.
            }
        }
        g.losses(&r);
        assert_eq!(g.s.camps[c].left, 0);
        let before = g.s.seats[g.s.acting].gold;
        check_sites(&mut g, &r, 5);
        assert!(g.s.seats[g.s.acting].frontier.claims[i].own);
        assert_eq!(g.s.seats[g.s.acting].gold, (before + d.gold).min(g.revenue(&r)[2]));
        let saved = g.save();
        assert!(g.restore(&r, &saved));
        assert_eq!(g.field.free(d.p()), !d.hall);
        let stock = (g.s.seats[g.s.acting].gold, g.s.seats[g.s.acting].kit.mats, g.s.seats[g.s.acting].kit.drops.len());
        check_sites(&mut g, &r, 100);
        assert_eq!(
            stock,
            (g.s.seats[g.s.acting].gold, g.s.seats[g.s.acting].kit.mats, g.s.seats[g.s.acting].kit.drops.len())
        );
    }
}
#[test]
fn doors_and_props_block_both_sides_and_roads_stay_open() {
    let (r, mut g) = setup();
    for (k, d) in r.maps.iter().enumerate() {
        g.expedition(&r, k, d.home, 1., false, 0).unwrap();
        for post in &d.layer.sites {
            for b in &post.boxes {
                if b.w < 0 || b.h < 0 {
                    continue;
                }
                let p = post.p().offset(b.x as f32, b.z as f32);
                assert!(!g.field.pass(p, g.s.acting) && !g.field.pass(p, g.s.raider()))
            }
        }
        assert!(g.s.frontier_valid(&r));
        for (j, camp) in d.layer.camps.iter().enumerate() {
            let n = if camp.members.is_empty() {
                1 + r.frontier.camps.tiers[camp.tier].guards.len()
            } else {
                camp.members.len()
            };
            if camp.p().dist2(d.home) > math::square(r.frontier.layer.camp_near) {
                assert_eq!(g.s.camps[j].left as usize, n, "{} {}", d.id, j)
            }
        }
        let good = g.save();
        let mut invalid = g.s.clone();
        invalid.camps[0].left += 1;
        assert!(!invalid.frontier_valid(&r));
        assert!(g.restore(&r, &good));
    }
}
#[test]
fn both_portals_must_be_owned_and_passage_is_explicit() {
    let (r, mut g) = setup();
    let (i, p) = place(&mut g, &r, 0, "gate");
    let layer = &r.maps[0].layer;
    let a = layer.sites[i].p();
    let j = layer.sites.iter().rposition(|d| d.skin == "gate").unwrap();
    let b = layer.sites[j].p();
    g.s.seats[g.s.acting].frontier.claims[i].own = true;
    assert_eq!(g.s.portal_at(&r, a), 0);
    g.s.seats[g.s.acting].frontier.claims[j].own = true;
    g.focus(0);
    std::sync::Arc::make_mut(&mut g.ui).picked.insert(g.s.units[0].id);
    run(&mut g, &r, 2);
    assert!(p.dist2(g.s.units[0].pos) < 1.);
    send(&mut g, &r, json!({"op":"move","p":a}));
    let save = g.save();
    run(&mut g, &r, 1);
    assert!(g.s.units[0].pos.dist2(b) < 49.);
    let exit = g.s.units[0].pos;
    assert_eq!(g.s.units[0].prev, exit);
    assert!(g.restore(&r, &save));
    run(&mut g, &r, 1);
    assert_eq!(exit, g.s.units[0].pos);
    assert!(g.restore(&r, &save));
    g.s.seats[g.s.acting].frontier.claims[j].own = false;
    run(&mut g, &r, 2);
    assert!(g.s.units[0].pos.dist2(p) < 1.);
}
