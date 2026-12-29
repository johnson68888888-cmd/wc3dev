//! Exercise presets and game options in running matches.
use crate::{Catalog, Options, game::Sim, model::*};
use std::path::Path;
fn start(key: &str, options: Options) -> (Catalog, Sim) {
    let c = Catalog::configure(Path::new("data"), Path::new("target/no-packs"), key, options).unwrap();
    let mut sim = Sim::default();
    sim.start(&c.rules, 3, 1., false);
    (c, sim)
}
#[test]
fn classic_does_not_exhaust_lumber_but_a_limited_forest_does() {
    for name in ["core:standard", "core:hardcore"] {
        let (c, mut g) = start(name, Options::default());
        let r = &c.rules;
        g.forest = (0..8).map(|i| P(12.5, i as f32 - 3.5)).collect();
        g.start(r, 3, 1., false);
        g.command(r, r#"{"op":"build","k":"core:saw","p":[8.5,0.5]}"#).unwrap();
        let initial = g.s.seats[g.s.acting].wood;
        for _ in 0..20 * r.income * HZ {
            g.step(r)
        }
        assert!(g.s.seats[g.s.acting].wood > initial);
        if name == "core:standard" {
            assert!(g.s.trees.iter().all(|t| t.stock == u16::MAX))
        } else {
            assert_eq!(r.preset.wood_per_tree, 30);
            assert!(g.s.trees.iter().any(|t| t.stock < 30))
        }
    }
}
#[test]
fn preset_changes_only_the_intended_parameters() {
    let (c, mut g) = start("core:arcade", Options::default());
    let r = &c.rules;
    assert_eq!((g.s.seats[g.s.acting].gold, g.s.seats[g.s.acting].wood, g.s.soldier_count()), (1000, 600, 8));
    assert_eq!(g.s.waves[0].next, 180 * HZ);
    assert_eq!(&g.revenue(r)[..2], [20, 10]);
    let target = P(32.5, 30.5);
    g.s.units.retain(|u| u.seat == g.s.acting);
    g.command(r, r#"{"op":"build","k":"core:house","p":[32.5,30.5]}"#).unwrap();
    let house = g.s.sites.last().unwrap();
    assert_eq!(house.p, target);
    assert_eq!(house.left, 7 * HZ / 2);
    let k = UnitKind::RUNNER;
    g.s.spawn(r, g.s.raider(), k, P(-20., -20.), false);
    assert_eq!(g.s.units.last().unwrap().hp, r.units[k].hp * 0.75);
    let mut soldiers = g.s.units.iter().filter(|u| u.k == UnitKind::RANGER);
    assert!(soldiers.all(|u| u.hp == r.units[UnitKind::RANGER].hp));
    let (basic, g0) = start("core:standard", Options::default());
    assert!(g0.placement(&basic.rules, Building::HOUSE, target, false).is_err());
    let width = g.s.width();
    g.s.seats[g.s.acting].kit.loot_roll(r, 3, (P(0., 0.), width), 0, 1, None);
    assert_eq!(g.s.seats[g.s.acting].kit.drops.len(), 2);
}
#[test]
fn selected_settings_are_checked_before_loading() {
    let options = Options { first_wave: Some(90), income_mul: Some(1.5), waves: Some(5), ..Default::default() };
    let (c, mut game) = start("core:standard", options);
    assert_eq!(game.s.waves[0].next, 90 * HZ);
    assert_eq!(game.revenue(&c.rules)[0], 15);
    assert_eq!(c.rules.waves, 5);
    let (_, other) = start("core:standard", Options::default());
    assert_eq!(game.load(&c.rules, &other.save()).unwrap_err(), "存档世界规则不符");
    assert_eq!(game.s.waves[0].next, 90 * HZ);
}
