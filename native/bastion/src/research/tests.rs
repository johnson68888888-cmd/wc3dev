//! End-to-end command, timer and stat checks using the same catalogs as the Godot panel.
use super::*;
use crate::research::*;
fn empty() -> (crate::tests::Book, Sim) {
    let (r, mut g) = setup();
    g.s.seats[g.s.acting].gold = 1_000_000;
    g.s.seats[g.s.acting].wood = 1_000_000;
    g.s.units.clear();
    g.s.waves[0].next = 999_000;
    (r, g)
}
fn build(g: &mut Sim, r: &Rules, k: Building, p: P) {
    send(g, r, json!({"op":"build","k":k,"p":p}));
    run(g, r, ticks(r.buildings[k].seconds) + 1)
}
fn study(g: &mut Sim, r: &Rules, key: usize, pick: Option<u8>) {
    let (_, _, t) = g.s.seats[g.s.acting].tech.price(r, key).unwrap();
    send(g, r, json!({"op":"study","key":key,"pick":pick}));
    run(g, r, ticks(t));
}
#[test]
fn temporal_exclusion_cancel_and_destroy() {
    let (r, mut g) = empty();
    assert!(g.research(&r, WEAPON, None, None).is_err());
    build(&mut g, &r, Building::BARRACKS, P(7., 0.));
    let site = g.ui.site;
    let gold = g.s.seats[g.s.acting].gold;
    send(&mut g, &r, json!({"op":"train","k":"core:guardsman"}));
    assert!(g.research(&r, WEAPON, None, None).is_err());
    send(&mut g, &r, json!({"op":"cancel"}));
    send(&mut g, &r, json!({"op":"study","key":0}));
    assert!(g.command(&r, r#"{"op":"train","k":"core:ranger-unit"}"#).is_err());
    assert!(g.research(&r, ARMOR, None, None).is_err());
    send(&mut g, &r, json!({"op":"abandon","key":0}));
    assert_eq!(g.s.seats[g.s.acting].gold, gold);
    build(&mut g, &r, Building::BARRACKS, P(-7., 0.));
    g.research(&r, WEAPON, None, Some(site)).unwrap();
    assert!(g.research(&r, WEAPON, None, None).is_err());
    g.research(&r, ARMOR, None, None).unwrap();
    let money = g.s.seats[g.s.acting].gold;
    g.s.sites[1].hp = 0.;
    g.step(&r);
    assert_eq!(g.s.seats[g.s.acting].gold, money);
    assert_eq!(g.s.seats[g.s.acting].tech.jobs.len(), 1);
    assert_eq!(g.s.seats[g.s.acting].tech.jobs[0].topic, ARMOR);
}
#[test]
fn every_specialization_and_refinement() {
    for track in [WEAPON, ARMOR, FORT] {
        for side in 0..=1 {
            let (r, mut g) = empty();
            build(&mut g, &r, Building::BARRACKS, P(7., 0.));
            assert!(g.research(&r, track, Some(side), None).is_err());
            for _ in 1..r.studies.max {
                study(&mut g, &r, track, None)
            }
            assert!(g.research(&r, track, None, None).is_err());
            assert!(g.research(&r, track, Some(2), None).is_err());
            study(&mut g, &r, track, Some(side));
            let at = g.s.seats[g.s.acting].tech.boost;
            let base = &r.studies.bonus;
            let index = if side == 0 { r.studies.max } else { r.studies.max - 1 } as usize;
            match track {
                WEAPON => {
                    assert_eq!(at.damage, 1. + base.weapon_dmg[index]);
                    assert_eq!(at.rate < 1., side == 1)
                }
                ARMOR => assert_eq!(at.armor, base.armor_add[index]),
                _ => assert_eq!(at.wall, 1. + base.fort_hp[index]),
            }
            let price = g.s.seats[g.s.acting].tech.price(&r, track).unwrap();
            assert_eq!(price.2, r.studies.refine.seconds);
            g.research(&r, track, None, None).unwrap();
            run(&mut g, &r, 11);
            let mut other = Sim::default();
            assert!(other.restore(&r, &g.save()));
            run(&mut other, &r, ticks(price.2));
            run(&mut g, &r, ticks(price.2));
            assert!(g.save() == other.save());
            let after = g.s.seats[g.s.acting].tech.boost;
            assert!(after.damage > at.damage || after.hp > at.hp || after.wall > at.wall);
        }
    }
}
#[test]
fn doctrine_gates_and_armour_exclusions() {
    let (r, mut g) = empty();
    build(&mut g, &r, Building::BARRACKS, P(7., 0.));
    assert!(g.research(&r, MERLON, None, None).is_err());
    study(&mut g, &r, PROJECT, None);
    let old = g.s.seats[g.s.acting].tech.seats(&r, TOWER);
    for k in 3..PROJECT {
        study(&mut g, &r, k, None);
        assert!(g.research(&r, k, None, None).is_err());
    }
    assert_eq!(g.s.seats[g.s.acting].tech.seats(&r, TOWER), old + r.studies.fx.merlon.posts);
    g.s.spawn(&r, g.s.acting, UnitKind::RANGER, P(6., 6.), false);
    g.s.spawn(&r, g.s.acting, HERO, P(7., 6.), false);
    g.hero_spawned(&r, HERO);
    study(&mut g, &r, ARMOR, None);
    assert!(g.s.units[0].max > r.units[UnitKind::RANGER].hp);
    assert_eq!(g.s.units[1].max, r.units[HERO].hp);
    g.s.spawn(&r, g.s.acting, UnitKind::RANGER, P(6., 7.), false);
    assert_eq!(g.s.units[0].max, g.s.units[2].max);
}
#[test]
fn projects_refresh_old_and_new_buildings_without_free_repair() {
    let (r, mut g) = empty();
    build(&mut g, &r, Building::HOUSE, P(6.5, 0.5));
    build(&mut g, &r, Building::HOUSE, P(-6.5, 0.5));
    let h0 = r.buildings[Building::HOUSE].hp;
    g.s.sites[1].hp = h0 * 0.5;
    study(&mut g, &r, 13, None);
    let new = r.designs[Building::HOUSE][0].hp;
    assert_eq!(g.s.sites[1].hp, new * 0.5);
    assert_eq!(g.s.sites[2].hp, new);
    build(&mut g, &r, Building::HOUSE, P(6.5, 6.5));
    assert_eq!(g.s.sites[3].hp, new);
    let cap = g.population(&r).1;
    assert_eq!(cap, r.buildings[Building::CC].pop + 3 * r.designs[Building::HOUSE][0].pop);
    study(&mut g, &r, FORT, None);
    assert_eq!(g.s.sites[1].hp, g.s.seats[g.s.acting].tech.max_hp(&r, Building::HOUSE) * 0.5);
}
#[test]
fn post_reserves_population_and_survives_load_and_collapse() {
    let (r, mut g) = empty();
    build(&mut g, &r, TOWER, P(6., 1.));
    let id = g.ui.site;
    for k in [UnitKind::RANGER, UnitKind::SNIPER, UnitKind::GUARD] {
        g.s.spawn(&r, g.s.acting, k, P(8., 1.), false);
    }
    let n = g.population(&r).0;
    g.s.units[0].hp -= 25.;
    g.s.units[0].score = 8;
    let first = g.s.units[0].id;
    send(&mut g, &r, json!({"op":"all"}));
    send(&mut g, &r, json!({"op":"move","p":[6,1]}));
    g.step(&r);
    let crew = &g.s.sites[1].crew;
    assert_eq!(crew.len(), r.buildings[TOWER].garrison);
    assert_eq!(g.population(&r).0, n);
    assert_eq!(g.s.units.len(), 1);
    let saved = g.save();
    assert!(g.restore(&r, &saved));
    assert!(g.garrison(&r, id, &[0]).is_err());
    let mut v = crate::view::View::default();
    v.pack(&g, &r);
    assert!(v.batches[0][7] > r.buildings[TOWER].perches[0].y - 0.01);
    g.focus(id);
    send(&mut g, &r, json!({"op":"unload","slot":0}));
    assert!(g.s.units.iter().any(|u| u.id == first && u.hp < u.max && u.score == 8));
    g.s.sites[1].hp = 0.;
    g.step(&r);
    assert_eq!(g.s.units.len(), 3);
    assert_eq!(g.population(&r).0, n);
}
#[test]
fn connected_fortifications_and_one_way_gate() {
    for vertical in [true, false] {
        let (r, mut g) = empty();
        build(&mut g, &r, Building::BARRACKS, P(-7., 0.));
        let p = P(8.5, 0.5);
        let (a, b) =
            if vertical { (p.offset(0., -2.), p.offset(0., 2.)) } else { (p.offset(-2., 0.), p.offset(2., 0.)) };
        send(&mut g, &r, json!({"op":"rampart","p":a,"q":b,"k":WOOD}));
        run(&mut g, &r, ticks(r.buildings[WOOD].seconds) + 1);
        let mid = g.s.sites.iter().find(|b| b.p == p).unwrap().id;
        g.focus(mid);
        send(&mut g, &r, json!({"op":"upgrade"}));
        assert_eq!(g.s.sites.iter().filter(|b| b.k == STONE).count(), 5);
        send(&mut g, &r, json!({"op":"upgrade"}));
        assert!(!g.field.pass(p, g.s.acting));
        run(&mut g, &r, ticks(r.studies.gate.bt));
        assert!(g.field.pass(p, g.s.acting));
        assert!(!g.field.pass(p, g.s.raider()));
        assert_eq!(g.s.sites.iter().filter(|b| b.k == STONE).count(), 2);
        assert_eq!(g.s.sites[g.site_index(g.ui.site).unwrap()].vertical, vertical);
    }
}
#[test]
fn winter_requires_altar_and_upgrades_only_one_tower() {
    let (r, mut g) = empty();
    build(&mut g, &r, Building::BARRACKS, P(7., 0.));
    build(&mut g, &r, FROST, P(-6., 0.));
    build(&mut g, &r, FROST, P(1., 7.));
    let selected = g.ui.site;
    assert!(g.command(&r, r#"{"op":"upgrade"}"#).is_err());
    build(&mut g, &r, Building::HERO_ALTAR, P(0.5, -6.5));
    g.focus(selected);
    g.command(&r, r#"{"op":"upgrade"}"#).unwrap();
    assert!(g.command(&r, r#"{"op":"upgrade"}"#).is_err());
    run(&mut g, &r, ticks(r.studies.winter) - 1);
    let i = g.site_index(g.ui.site).unwrap();
    assert!(!g.s.sites[i].deep);
    let save = g.save();
    assert!(g.restore(&r, &save));
    g.step(&r);
    assert!(g.s.sites[i].deep);
    let b = &g.s.sites[i];
    let d = b.spec(&r, &g.s.seats[g.s.acting].tech);
    assert_eq!((b.hp, d.damage, d.range), (850., 34., 18.));
    assert!(g.command(&r, r#"{"op":"upgrade"}"#).is_err());
    assert!(!g.s.sites[i - 1].deep);
    g.s.spawn(&r, g.s.raider(), UnitKind::WALKER, P(1., 14.), false);
    run(&mut g, &r, 9);
    assert_eq!(g.chilled_speed(&r, &g.s.units[0]), r.studies.shots.winter_speed);
}
#[test]
fn siege_weapons_hit_the_enemy_and_keep_their_projectile_on_load() {
    for k in [TOWER, Building::BALLISTA, Building::CATAPULT, FROST] {
        let (r, mut g) = empty();
        build(&mut g, &r, Building::BARRACKS, P(-7., 0.));
        let p = if r.buildings[k].width % 2 == 0 { P(6., 0.) } else { P(6.5, 0.5) };
        build(&mut g, &r, k, p);
        g.s.spawn(&r, g.s.raider(), UnitKind::FATTY, p.offset(12., 0.), false);
        g.near.rebuild(&g.s.units);
        let hp = g.s.units[0].hp;
        g.battery(&r, 2);
        assert!(!g.s.shots.is_empty(), "{k:?}");
        let shot = g.s.shots[0];
        assert_ne!(shot.kind, Projectile::Acid);
        assert_eq!(shot.shooter, 0);
        let s = g.save();
        assert!(g.restore(&r, &s));
        g.s.step = shot.due - 1;
        g.impacts(&r);
        assert_eq!(g.s.units[0].hp, hp);
        g.s.step += 1;
        g.impacts(&r);
        assert!(g.s.units[0].hp < hp, "{k:?}");
        if k == FROST {
            assert!(g.s.units[0].frost > g.s.step)
        }
        if k == TOWER {
            assert!(g.restore(&r, &s));
            g.s.shots[0].kind = Projectile::Acid;
            let corrupt = g.save();
            assert!(!g.restore(&r, &corrupt));
            assert!(g.restore(&r, &s));
            assert_eq!(g.s.shots[0].kind, shot.kind);
            g.s.step = shot.due;
            g.impacts(&r);
            assert!(g.s.units[0].hp < hp)
        }
    }
}

#[test]
fn any_slot_of_the_queue_can_be_called_off_and_keeps_the_others() {
    let (r, mut g) = empty();
    build(&mut g, &r, Building::BARRACKS, P(7., 0.));
    let id = g.ui.site;
    let i = g.s.sites.iter().position(|b| b.id == id).unwrap();
    let k = r.buildings[g.s.sites[i].k].train[0];
    let other = *r.buildings[g.s.sites[i].k].train.last().unwrap();
    g.s.sites[i].queue = vec![k, other, k];
    g.s.sites[i].trained = 9;
    let gold = g.s.seats[g.s.acting].gold;
    g.command(&r, &format!(r#"{{"op":"cancel","site":{id},"slot":1}}"#)).unwrap();
    assert!(g.s.sites[i].queue == vec![k, k] && g.s.sites[i].trained == 9);
    assert_eq!(g.s.seats[g.s.acting].gold, gold + r.units[other].gold);
    assert!(g.command(&r, &format!(r#"{{"op":"cancel","site":{id},"slot":2}}"#)).is_err());
    g.command(&r, &format!(r#"{{"op":"cancel","site":{id},"slot":0}}"#)).unwrap();
    assert!(g.s.sites[i].queue == vec![k] && g.s.sites[i].trained == 0);
}
#[test]
fn a_lot_of_gold_buys_wood_at_the_rate_and_never_overfills_the_store() {
    let (r, mut g) = empty();
    let me = g.s.acting;
    (g.s.seats[me].gold, g.s.seats[me].wood) = (1000, 0);
    g.barter(&r, true).unwrap();
    assert_eq!((g.s.seats[me].gold, g.s.seats[me].wood), (700, 100));
    assert!(g.barter(&r, false).is_err(), "too little wood for a lot");
    g.s.seats[me].wood = r.storage.wood[0];
    assert!(g.barter(&r, true).is_err(), "the store is full");
}
