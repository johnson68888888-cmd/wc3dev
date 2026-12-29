//! Verify relics in regular combat, including saves made after a cast but before a delayed hit.
use super::*;
use crate::hero::{DAWN, FLARE, PIERCE};
fn armed(k: usize, item: usize) -> (crate::tests::Book, Sim) {
    let (r, mut g) = setup();
    g.trial(&r, UnitKind::HEROES[k]);
    g.s.units.truncate(1);
    let gear = g.s.seats[g.s.acting].kit.loot.ordinary(&r, k, 10, 4, Some(item));
    let slot = gear.slot(&r.stores);
    g.s.seats[g.s.acting].kit.slots[slot] = Some(gear);
    g.reset_gear(&r);
    g.s.units[0].hold = true;
    g.s.units[0].cool = 500;
    g.near.rebuild(&g.s.units);
    (r, g)
}
fn fire(g: &mut Sim, r: &Rules, n: usize) {
    g.cast(r, n, Some(g.s.seats[g.s.acting].leader.p.offset(4., 0.))).unwrap();
    let t = g.s.seats[g.s.acting].leader.cast.unwrap().release - g.s.step;
    run(g, r, t)
}
#[test]
fn all_relics_rebuild_their_exact_mask_after_loading() {
    for (item, k) in
        [1, 1, 2, 2, 3, 3, 0, 0, 0, 3, 0, 0, 1, 3, 1, 0, 1, 2, 1, 0, 3, 1, 1, 2, 2, 3, 3].iter().enumerate()
    {
        let (r, mut g) = armed(*k, item);
        let save = g.save();
        assert!(g.restore(&r, &save), "lost item {item}");
        assert_eq!(g.s.seats[g.s.acting].kit.mods.mask, 1 << item);
        assert!(g.save() == save);
    }
}
#[test]
fn enhanced_radius_and_relic_casts_match_the_ui() {
    let (r, mut g) = armed(0, 7);
    fire(&mut g, &r, PIERCE);
    assert_eq!(g.marks(&r).iter().filter(|a| a.key == "pierce").count(), 3);
    let (r, mut g) = armed(0, 8);
    g.s.seats[g.s.acting].kit.mods.powers[FLARE] = 1.5;
    let actual = r.champion.spells[FLARE].ranks[0].r + 1.5;
    let hud = g.s.champion_info(&r, &g.s.seats[g.s.acting].sheet);
    assert_eq!(hud["radius"][FLARE], actual);
    fire(&mut g, &r, FLARE);
    assert_eq!(g.s.seats[g.s.acting].leader.zones.len(), 2);
    assert!(g.s.seats[g.s.acting].leader.zones.iter().all(|a| a.range == actual));
    let (r, mut g) = armed(0, 10);
    let gear = &r.stores.legends[10];
    let expected = g.s.skill(&r, DAWN).unwrap().cd * g.s.seats[g.s.acting].sheet.cd
        + g.s.seats[g.s.acting].kit.mods.powers[DAWN]
        - gear.cd;
    fire(&mut g, &r, DAWN);
    assert_eq!(g.s.seats[g.s.acting].leader.cooldown[4], ticks(expected));
    assert_eq!(g.s.guard_factor(&r, &g.s.units[0]), gear.take);
    run(&mut g, &r, ticks(gear.ward));
    assert_eq!(g.s.guard_factor(&r, &g.s.units[0]), 1.);
}
#[test]
fn boots_and_amulet_leave_distinct_ground_effects() {
    let (r, mut g) = armed(1, 21);
    fire(&mut g, &r, 0);
    let x = &g.s.seats[g.s.acting].leader.relics;
    assert_eq!(x.pace(&r, g.s.seats[g.s.acting].leader.p, 1.), 1. - r.stores.legends[21].slow);
    assert_eq!(x.pace(&r, g.s.seats[g.s.acting].leader.p.offset(30., 0.), 1.), 1.);
    run(&mut g, &r, ticks(r.stores.legends[21].dur));
    assert!(g.s.seats[g.s.acting].leader.relics.traces.is_empty());
    let (r, mut g) = armed(3, 5);
    fire(&mut g, &r, 0);
    assert!(g.marks(&r).iter().any(|a| a.key == "frostTip"));
}
#[test]
fn mirror_second_strike_is_replayed_once() {
    let (r, mut g) = armed(2, 24);
    let p = g.s.seats[g.s.acting].leader.p.offset(1., 0.);
    g.s.spawn(&r, g.s.raider(), UnitKind::FATTY, p, false);
    g.s.units[1].hold = true;
    g.s.units[1].cool = 500;
    g.s.units[1].max = 100000.;
    g.s.units[1].hp = 100000.;
    g.s.units[0].cool = 0;
    g.s.seats[g.s.acting].leader.wind = 100;
    for _ in 0..20 {
        g.step(&r);
        if !g.s.seats[g.s.acting].leader.relics.traces.is_empty() {
            break;
        }
    }
    assert_eq!(g.s.seats[g.s.acting].leader.relics.traces.len(), 1);
    let n = g.s.seats[g.s.acting].leader.relics.traces[0].until - g.s.step;
    let save = g.save();
    let before = g.s.units[1].hp;
    run(&mut g, &r, n - 1);
    assert_eq!(g.s.units[1].hp, before);
    g.step(&r);
    assert!(g.s.units[1].hp < before);
    assert!(g.s.seats[g.s.acting].leader.relics.traces.is_empty());
    let end = g.save();
    assert!(g.restore(&r, &save));
    run(&mut g, &r, n);
    assert!(g.save() == end)
}
