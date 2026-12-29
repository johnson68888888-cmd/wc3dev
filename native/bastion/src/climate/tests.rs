//! Check day and night vision, weather and fire spread.
use super::*;
use crate::math;
use crate::research::*;
fn setup_day() -> (crate::tests::Book, Sim) {
    let (r, mut g) = setup();
    g.s.units.clear();
    (r, g)
}
#[test]
fn dusk_dawn_final_wave_and_beacon() {
    let (r, mut g) = setup_day();
    let s = &mut g.s;
    s.step = s.waves[0].next - ticks(r.climate.night.dusk) - 1;
    assert!(!s.night(&r));
    s.step += 1;
    assert!(s.night(&r));
    assert_eq!(s.sight(&r), r.climate.night.sight);
    s.seats[s.acting].tech.levels[BEACON] = 1;
    assert_eq!(s.sight(&r), r.studies.fx.beacon.sight);
    s.waves[0].number = 1;
    s.waves[0].start = s.waves[0].next;
    s.waves[0].next += ticks(r.gap as f32);
    s.step = s.waves[0].start + ticks(r.climate.night.len) - 1;
    assert!(s.night(&r));
    s.step += 1;
    assert!(!s.night(&r));
    s.waves[0].number = r.waves;
    assert!(s.night(&r));
}
#[test]
fn lit_target_taken_beyond_reduced_sight() {
    let (r, mut g) = setup_day();
    let p = P(43., 1.);
    g.s.step = g.s.waves[0].next - 1;
    g.s.spawn(&r, g.s.raider(), UnitKind::WALKER, P(54., 1.), false);
    g.near.rebuild(&g.s.units);
    assert!(g.aim_at(&r, p, crate::space::reach::Reach::to(12.), 0).is_none());
    g.s.sites.push(Site { k: BRAZIER, id: 100, hp: 100., p, ..Site::default() });
    assert_eq!(g.aim_at(&r, p, crate::space::reach::Reach::to(12.), 0), Some(0));
}
#[test]
fn extra_wave_clocks_and_bounties() {
    let (r, mut g) = setup_day();
    g.s.waves[0].number = 5;
    g.s.waves[0].next = 1;
    run(&mut g, &r, 3);
    let saved = g.save();
    assert!(g.restore(&r, &saved));
    let span = ticks(r.wave.spread.base + 6. * r.wave.spread.per_wave);
    run(&mut g, &r, span);
    for (k, n) in [
        (ELITE, 8),
        (CHAMPION, 1),
        (
            SPITTER,
            (math::round(g.s.waves[0].count as f32 * r.climate.spit.share) as usize).min(r.climate.spit.max as usize),
        ),
    ] {
        let v = g.s.units.iter().filter(|u| u.k == k).count();
        assert_eq!(v, n, "type {k:?}")
    }
    let gold = g.s.seats[g.s.acting].gold;
    let u = g.s.units.iter_mut().find(|u| u.k == CHAMPION).unwrap();
    u.hp = 0.;
    g.losses(&r);
    g.losses(&r);
    assert_eq!(g.s.seats[g.s.acting].gold - gold, r.units[CHAMPION].gold);
}
#[test]
fn acid_has_flight_time_and_shield_protection() {
    let (r, mut g) = setup_day();
    g.s.spawn(&r, g.s.acting, UnitKind::GUARD, P(9., 0.), false);
    g.s.spawn(&r, g.s.raider(), SPITTER, P(17., 0.), false);
    g.s.units[0].hold = true;
    let start = g.s.units[0].hp;
    run(&mut g, &r, ticks(r.units[SPITTER].rate * r.zombie.hit_at) + 2);
    assert_eq!(g.s.shots.len(), 1);
    assert_eq!(start, g.s.units[0].hp);
    let save = g.save();
    let until_hit = g.s.shots[0].due - g.s.step;
    let recovered = r.units[UnitKind::GUARD].regen * DT;
    run(&mut g, &r, until_hit);
    let unarmored = start - g.s.units[0].hp + recovered;
    assert!(unarmored > 0.);
    assert!(g.restore(&r, &save));
    g.s.seats[g.s.acting].tech.levels[SHIELD] = 1;
    run(&mut g, &r, until_hit);
    assert!((start - g.s.units[0].hp + recovered - unarmored * r.studies.fx.shield.shot).abs() < 0.001);
}
fn blaze(g: &mut Sim, r: &Rules, safe: bool) {
    let p = P(7.5, 0.5);
    let id = g.s.next();
    g.s.sites.push(Site { k: WOOD, id, p, hp: r.buildings[WOOD].hp, ..Site::default() });
    g.field.rebuild(&g.s, r);
    for _ in 0..30 {
        g.scorch(r, p, 2., safe);
        run(g, r, ticks(r.climate.fire.tick))
    }
}
#[test]
fn fire_replay_and_control() {
    // Full-strength heat is the hardcore preset. Keep duration and damage assertions unchanged.
    let (r, mut g) = preset("core:hardcore");
    g.s.units.clear();
    let start = g.save();
    blaze(&mut g, &r, true);
    let damaged = g.s.sites[1].hp;
    assert!(damaged < r.buildings[WOOD].hp);
    let smoke = g.save();
    run(&mut g, &r, 60);
    let end = g.save();
    assert!(g.restore(&r, &smoke));
    run(&mut g, &r, 60);
    assert!(g.save() == end);
    assert!(g.restore(&r, &start));
    g.s.seats[g.s.acting].tech.levels[ALCHEMY] = 1;
    blaze(&mut g, &r, true);
    assert_eq!(g.s.sites[1].hp, r.buildings[WOOD].hp);
    let until = *g.s.land.sterile.values().max().unwrap();
    assert!(until > g.s.step + ticks(r.climate.rot.burn_block));
}
#[test]
fn well_extinguishes_and_saves_tree() {
    let (r, mut g) = setup_day();
    let p = P(8.5, 1.5);
    g.forest = vec![p];
    g.s.trees.push(Tree { p, stock: 40 });
    g.field.rebuild(&g.s, &r);
    g.s.land.flame.insert(p.cell(), crate::climate::Flame { fuel: 5, tree: true, safe: false });
    let active = g.save();
    run(&mut g, &r, 35);
    assert_eq!(g.s.trees[0].stock, 0);
    assert!(g.restore(&r, &active));
    let id = g.s.next();
    g.s.sites.push(Site { id, k: WELL, hp: 100., p: P(8., 5.), ..Site::default() });
    run(&mut g, &r, 35);
    assert_eq!(g.s.trees[0].stock, 40);
    assert!(g.s.land.flame.is_empty());
}
#[test]
fn slow_and_disabled_spread_use_the_same_exposure() {
    let (r, mut g) = setup_day();
    blaze(&mut g, &r, true);
    let b = &g.s.sites[1];
    assert!(b.heat > 0. && b.heat < r.build.ignite_heat);
    assert_eq!(b.hp, r.buildings[WOOD].hp);
    let (r, mut g) = preset("core:builder");
    g.s.units.clear();
    blaze(&mut g, &r, true);
    assert_eq!(g.s.sites[1].heat, 0.);
    assert_eq!(r.climate.fire.spread, 0.);
    assert_eq!(r.climate.ember.odds, 0.);
    assert_eq!(g.s.sites[1].hp, r.buildings[WOOD].hp);
}
