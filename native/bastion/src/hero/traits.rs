//! Behavioral checks for passive, on-hit, automatic and delayed actions.
use super::*;
use crate::hero::*;
use crate::math;
fn scene(k: usize) -> (crate::tests::Book, Sim) {
    let (r, mut g) = setup();
    g.trial(&r, UnitKind::HEROES[k]);
    g.s.units.truncate(1);
    g.s.units[0].hold = true;
    g.s.units[0].cool = 1000;
    (r, g)
}
fn put(g: &mut Sim, r: &Rules, allied: bool, k: UnitKind, x: f32) {
    g.s.spawn(
        r,
        if allied { g.s.acting } else { g.s.raider() },
        k,
        g.s.seats[g.s.acting].leader.p.offset(x, 0.),
        false,
    );
    let u = g.s.units.last_mut().unwrap();
    u.hold = true;
    u.cool = 1000;
}
#[test]
fn passive_stats_and_all_talents_survive_roundtrip() {
    for n in 0..4 {
        let (r, mut g) = scene(n);
        put(&mut g, &r, true, UnitKind::RANGER, 1.);
        let boosted = g.stats(&r, &g.s.units[1]);
        let d = &r.units[UnitKind::RANGER];
        match n {
            0 | 2 => assert!(
                boosted.rate < d.rate && g.s.seats[g.s.acting].sheet.stats.crit > r.units[UnitKind::HEROES[n]].crit
            ),
            1 => {
                g.s.sites[0].hp -= 80.;
                g.s.units[0].pos = P(0., 6.);
                let before = g.s.sites[0].hp;
                g.step(&r);
                assert!(g.s.sites[0].hp > before);
            }
            _ => assert!(boosted.regen > d.regen && boosted.speed > d.speed),
        }
        let empty = g.save();
        for picks in 0..16 {
            assert!(g.restore(&r, &empty));
            for tier in 0..4 {
                let side = (picks >> tier) & 1;
                send(&mut g, &r, json!({"op":"gift","tier":tier,"pick":side}));
                assert!(g.s.seats[g.s.acting].sheet.has(r.champion.kinds[n].talents[tier].picks[side].perk.unwrap()));
            }
            let before = g.summary(&r);
            assert!(g.restore(&r, &g.save()));
            assert!(before == g.summary(&r));
        }
    }
}
#[test]
fn multi_shot_and_aura_crit_are_local() {
    let (r, mut g) = scene(0);
    g.gift(&r, 0, 1).unwrap();
    g.gift(&r, 2, 0).unwrap();
    put(&mut g, &r, true, UnitKind::RANGER, 1.);
    put(&mut g, &r, true, UnitKind::RANGER, 28.);
    assert!(g.stats(&r, &g.s.units[1]).crit > g.stats(&r, &g.s.units[2]).crit);
    put(&mut g, &r, false, UnitKind::FATTY, 5.);
    put(&mut g, &r, false, UnitKind::FATTY, 6.);
    g.s.units[0].cool = 0;
    g.step(&r);
    assert_eq!(g.s.shots.len(), 2);
    assert_ne!(g.s.shots[0].id, g.s.shots[1].id);
}
#[test]
fn only_personal_kills_refund_basic_abilities() {
    let (r, mut g) = scene(0);
    g.gift(&r, 3, 0).unwrap();
    g.s.seats[g.s.acting].leader.cooldown = [200; 5];
    put(&mut g, &r, false, UnitKind::WALKER, 3.);
    g.s.units[1].hp = 0.;
    g.step(&r);
    assert_eq!(g.s.seats[g.s.acting].leader.cooldown, [200; 5]);
    put(&mut g, &r, false, UnitKind::WALKER, 4.);
    g.s.units[2].hp = 0.;
    g.s.units[2].slain = true;
    g.step(&r);
    assert_eq!(g.s.seats[g.s.acting].leader.cooldown[0], 200 - ticks(r.champion.perks.kill_reset));
    assert_eq!(g.s.seats[g.s.acting].leader.cooldown[4], 200);
}
#[test]
fn auto_waits_for_a_cluster_and_zone_uses_fixed_time() {
    let (r, mut g) = scene(0);
    let rule = &r.champion.spells[FLARE].auto;
    g.toggle(&r, 1).unwrap();
    for i in 1..rule.n {
        put(&mut g, &r, false, UnitKind::FATTY, 5. + i as f32)
    }
    run(&mut g, &r, 5);
    assert!(g.s.seats[g.s.acting].leader.cast.is_none());
    put(&mut g, &r, false, UnitKind::FATTY, 7.);
    run(&mut g, &r, 3);
    assert_eq!(g.s.seats[g.s.acting].leader.cast.unwrap().skill, FLARE);
    let time = ticks(r.champion.spells[FLARE].release);
    run(&mut g, &r, time);
    assert!(g.s.units[1].burn > 0 && g.s.units[1].hp < g.s.units[1].max);
    let after = g.s.units[1].hp;
    let interval = ticks(g.s.skill(&r, FLARE).unwrap().tick);
    run(&mut g, &r, interval);
    assert!(g.s.units[1].hp < after);
}
#[test]
fn earthquake_delayed_pulse_once_and_avatar_is_immune() {
    let (r, mut g) = scene(1);
    g.gift(&r, 1, 0).unwrap();
    g.gift(&r, 3, 1).unwrap();
    put(&mut g, &r, false, UnitKind::FATTY, 1.);
    g.cast(&r, 0, None).unwrap();
    run(&mut g, &r, ticks(r.champion.spells[STOMP].release));
    let before = g.s.units[1].hp;
    run(&mut g, &r, ticks(r.champion.perks.aftershock.delay) - 1);
    assert_eq!(g.s.units[1].hp, before);
    g.step(&r);
    assert!(g.s.units[1].hp < before);
    assert!(g.s.seats[g.s.acting].leader.zones.is_empty());
    g.cast(&r, 4, None).unwrap();
    run(&mut g, &r, 12);
    assert_eq!(g.avatar_scale(&r, g.s.acting), r.champion.perks.avatar.scale);
    assert_eq!(g.hero_defend(&r, &mut Body::default()), 0.);
    assert!(g.s.units[1].pos.dist2(g.s.seats[g.s.acting].leader.p) > math::square(r.champion.shield.unbowed.out));
}
#[test]
fn storm_uses_real_tick_damage_and_releases() {
    let (r, mut g) = scene(2);
    put(&mut g, &r, false, KING, 3.);
    let v = g.s.skill(&r, STORM).unwrap();
    g.cast(&r, 4, None).unwrap();
    let start = ticks(r.champion.spells[STORM].release);
    run(&mut g, &r, start);
    let after = g.s.units[1].hp;
    run(&mut g, &r, ticks(v.tick) - 1);
    assert_eq!(g.s.units[1].hp, after);
    g.step(&r);
    assert!(g.s.units[1].hp < after);
    run(&mut g, &r, ticks(v.dur) - ticks(v.tick));
    assert!(g.s.seats[g.s.acting].leader.cast.is_none() && g.marks(&r).iter().any(|c| c.key == "stormEnd"));
}
#[test]
fn wyrm_can_strike_two_living_targets() {
    let (r, mut g) = scene(3);
    g.gift(&r, 3, 1).unwrap();
    put(&mut g, &r, false, KING, 5.);
    put(&mut g, &r, false, KING, 9.);
    g.cast(&r, 4, None).unwrap();
    let time = ticks(r.champion.spells[WYRM].release) + ticks(g.s.skill(&r, WYRM).unwrap().arrive);
    run(&mut g, &r, time);
    assert_eq!(g.marks(&r).iter().filter(|e| e.key == "breath").count(), 2);
    assert!(g.s.units[2].hp < g.s.units[2].max);
}
