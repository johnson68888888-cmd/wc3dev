//! Black-box campaign checks using the shipped ranks, timings, commands and replay format.
use super::*;
use crate::hero::*;
use crate::math;
fn sample(r: &Rules, g: &mut Sim, k: UnitKind, lv: u8) {
    g.s.units.clear();
    g.s.spawn(r, g.s.acting, k, P(6., 0.), false);
    g.hero_spawned(r, k);
    g.s.units[0].hold = true;
    g.s.units[0].cool = 1000;
    g.s.seats[g.s.acting].leader.level = lv;
    if lv > 1 {
        g.s.seats[g.s.acting].leader.xp = r.champion.xp_to[lv as usize - 2];
    }
    if lv >= 6 {
        g.s.seats[g.s.acting].leader.skills[4] = if lv >= 10 { 2 } else { 1 }
    }
    g.recalculate(r, true);
}
fn enemy(r: &Rules, g: &mut Sim, k: UnitKind, pos: P) {
    g.s.spawn(r, g.s.raider(), k, pos, false);
    let u = g.s.units.last_mut().unwrap();
    u.cool = 1000;
    u.hold = true;
}
#[test]
fn all_spells_pay_once_and_resume_during_windup() {
    let (r, mut g) = setup();
    for key in 0..20 {
        g.start(&r, 77, 1., false);
        sample(&r, &mut g, UnitKind::HEROES[key / 5], 10);
        let j = key % 5;
        if j < 4 {
            g.learn(&r, j).unwrap();
        }
        enemy(&r, &mut g, UnitKind::FATTY, P(9., 0.));
        let sp = &r.champion.spells[key];
        let target = Some(P(10., 0.));
        let mp = g.s.seats[g.s.acting].leader.mana;
        if sp.passive {
            assert!(g.cast(&r, j, target).is_err());
            assert!(g.toggle(&r, j).is_err());
            assert_eq!(g.s.seats[g.s.acting].leader.mana, mp);
            continue;
        }
        g.cast(&r, j, target).unwrap();
        assert_eq!(g.s.seats[g.s.acting].leader.mana, mp - sp.mana);
        let c = g.s.seats[g.s.acting].leader.cast.unwrap();
        assert!(g.cast(&r, j, target).is_err());
        run(&mut g, &r, c.release - 1);
        assert!(g.marks(&r).iter().all(|e| e.key != sp.key));
        let mut other = Sim::default();
        assert!(other.restore(&r, &g.save()), "{}", sp.key);
        g.step(&r);
        assert_eq!(g.marks(&r).iter().filter(|e| e.key == sp.key).count(), 1, "{}", sp.key);
        assert!(g.cast(&r, j, target).is_err());
        run(&mut g, &r, 70);
        run(&mut other, &r, 71);
        assert!(other.save() == g.save(), "{} diverged during recovery", sp.key);
    }
}
#[test]
fn skill_gates_and_talent_choices_are_atomic() {
    let (r, mut g) = setup();
    sample(&r, &mut g, HERO, 1);
    send(&mut g, &r, json!({"op":"learn","slot":0}));
    let before = g.save();
    for cmd in [
        json!({"op":"learn","slot":1}),
        json!({"op":"gift","tier":0,"pick":0}),
        json!({"op":"learn","slot":4}),
        json!({"op":"cast","slot":0}),
        json!({"op":"cast","slot":10}),
    ] {
        assert!(g.command(&r, &cmd.to_string()).is_err());
        assert!(g.save() == before);
    }
    enemy(&r, &mut g, KING, P(8., 0.));
    g.s.units[1].hp = 0.;
    g.step(&r);
    assert_eq!(g.s.seats[g.s.acting].leader.xp, math::round(r.units[KING].hp * r.champion.xp_per_hp) as u32);
    assert_eq!(g.s.seats[g.s.acting].leader.level, 3);
    assert_eq!(g.s.seats[g.s.acting].leader.points(), 2);
    let base = g.s.seats[g.s.acting].sheet.stats;
    send(&mut g, &r, json!({"op":"gift","tier":0,"pick":1}));
    assert!(g.s.seats[g.s.acting].sheet.stats.range > base.range);
    assert!(g.gift(&r, 0, 0).is_err());
    g.s.seats[g.s.acting].leader.xp = r.champion.xp_to[4];
    enemy(&r, &mut g, UnitKind::WALKER, P(8., 0.));
    g.s.units[2].hp = 0.;
    g.step(&r);
    assert_eq!(g.s.seats[g.s.acting].leader.skills[4], 1);
    g.s.seats[g.s.acting].leader.xp = *r.champion.xp_to.last().unwrap();
    enemy(&r, &mut g, UnitKind::WALKER, P(8., 0.));
    g.s.units[3].hp = 0.;
    g.step(&r);
    assert_eq!(g.s.seats[g.s.acting].leader.skills[4], 2);
}
#[test]
fn directional_width_and_blocked_dash_landing() {
    let (r, mut g) = setup();
    sample(&r, &mut g, HERO, 1);
    g.learn(&r, 0).unwrap();
    for p in [P(7., 0.2), P(16., 0.), P(8., 2.5), P(3., 0.), P(28., 0.)] {
        enemy(&r, &mut g, UnitKind::WALKER, p)
    }
    g.cast(&r, 0, Some(P(9., 0.))).unwrap();
    run(&mut g, &r, ticks(r.champion.spells[PIERCE].release));
    assert_eq!(g.s.seats[g.s.acting].kills, 2);
    assert!(g.s.units[3..].iter().all(|u| u.hp == u.max));
    g.start(&r, 2, 1., false);
    sample(&r, &mut g, UnitKind::BLADEMASTER, 1);
    g.learn(&r, 1).unwrap();
    g.cast(&r, 1, Some(P(0.5, 0.5))).unwrap();
    run(&mut g, &r, 3);
    let p = g.s.units[0].pos;
    assert!(p.0 < 6. && p.0 > 0.5 && g.field.free(p));
}
#[test]
fn nova_timing_chill_and_giant_stun_immunity() {
    let (r, mut g) = setup();
    sample(&r, &mut g, UnitKind::FROST_KNIGHT, 1);
    g.learn(&r, 0).unwrap();
    assert!(g.cast(&r, 0, Some(P(30., 3.))).is_err());
    for k in [UnitKind::FATTY, KING] {
        enemy(&r, &mut g, k, P(9., 0.));
    }
    g.cast(&r, 0, Some(P(9., 0.))).unwrap();
    run(&mut g, &r, 3);
    assert!(g.s.units[1].hp == g.s.units[1].max);
    run(&mut g, &r, 1);
    assert!(g.s.units[1].stun > 4 && g.s.units[1].chill > 4);
    assert!(g.s.units[2].stun == 0 && g.s.units[2].chill > 4);
    assert!(g.s.units[1..].iter().all(|u| u.hp < u.max));
}
#[test]
fn raised_allies_cap_expiry_then_dragon_breath() {
    let (r, mut g) = setup();
    sample(&r, &mut g, UnitKind::FROST_KNIGHT, 10);
    g.learn(&r, 1).unwrap();
    let v = g.s.skill(&r, RAISE).unwrap();
    for _ in 0..4 {
        g.s.seats[g.s.acting].leader.cooldown[1] = 0;
        g.s.seats[g.s.acting].leader.mana = g.s.seats[g.s.acting].sheet.stats.mana;
        g.cast(&r, 1, None).unwrap();
        run(&mut g, &r, 8);
    }
    let t = g.s.step;
    assert_eq!(g.s.units.iter().filter(|u| u.alive() && u.k == GHOUL).count(), v.max);
    assert!(g.marks(&r).iter().all(|x| x.key != "ghoulBurst"));
    for u in &mut g.s.units {
        if u.alive() && u.k == GHOUL {
            u.expiry = t + 1;
        }
    }
    run(&mut g, &r, 2);
    assert_eq!(g.marks(&r).iter().filter(|x| x.key == "ghoulBurst").count(), v.max);
    enemy(&r, &mut g, KING, P(14., 0.));
    g.s.seats[g.s.acting].leader.mana = g.s.seats[g.s.acting].sheet.stats.mana;
    g.cast(&r, 4, None).unwrap();
    run(&mut g, &r, 15);
    let max = g.s.units.last().unwrap().hp;
    run(&mut g, &r, 20);
    assert!(g.s.units.last().unwrap().hp < max && g.s.seats[g.s.acting].leader.dragon.shot > 0);
}
#[test]
fn death_revive_refund_preserves_choices() {
    let (r, mut g) = setup();
    g.s.seats[g.s.acting].gold = 1500;
    g.s.seats[g.s.acting].wood = 900;
    send(&mut g, &r, json!({"op":"build","k":"core:altar","p":[6.5,0.5]}));
    run(&mut g, &r, 320);
    let before = (g.s.seats[g.s.acting].gold, g.s.seats[g.s.acting].wood);
    send(&mut g, &r, json!({"op":"train","k":"core:iron-guard"}));
    assert_eq!(before, (g.s.seats[g.s.acting].gold, g.s.seats[g.s.acting].wood));
    run(&mut g, &r, 201);
    g.learn(&r, 0).unwrap();
    let i = g.s.champion_index().unwrap();
    let old = g.s.units[i].id;
    g.s.units[i].hp = 0.;
    g.step(&r);
    assert_eq!(g.s.seats[g.s.acting].leader.id, 0);
    let gold = g.s.seats[g.s.acting].gold;
    assert!(g.command(&r, r#"{"op":"train","k":"core:ranger"}"#).is_err());
    send(&mut g, &r, json!({"op":"train","k":"core:iron-guard"}));
    assert_eq!(g.s.seats[g.s.acting].gold, gold - r.champion.revive.gold);
    send(&mut g, &r, json!({"op":"cancel"}));
    assert_eq!(g.s.seats[g.s.acting].gold, gold);
    send(&mut g, &r, json!({"op":"train","k":"core:iron-guard"}));
    run(&mut g, &r, 201);
    assert!(g.s.seats[g.s.acting].leader.id > old);
    assert_eq!(g.s.seats[g.s.acting].leader.skills[0], 1);
}
#[test]
fn training_never_changes_campaign_start() {
    let (r, mut g) = setup();
    let original = g.save();
    for k in UnitKind::HEROES {
        g.trial(&r, k);
        assert!(g.s.trial && g.s.seats[g.s.acting].leader.level == 10);
        let before = g.save();
        send(&mut g, &r, json!({"op":"cast","slot":4}));
        run(&mut g, &r, 50);
        assert!(g.restore(&r, &before));
        assert!(g.save() == before);
    }
    g.start(&r, 3, 1., false);
    assert!(g.save() == original)
}
#[test]
fn soldiers_rest_beside_shelter_until_a_foe_comes_close() {
    let (r, mut g) = setup();
    g.start(&r, 77, 1., false);
    g.s.units.clear();
    let home = g.s.sites.iter().find(|b| b.k == CC).unwrap().p;
    let rest = &r.soldier.rest;
    g.s.spawn(&r, g.s.acting, UnitKind::RANGER, home.offset(rest.r - 1., 0.), false);
    g.s.spawn(&r, g.s.acting, UnitKind::RANGER, home.offset(rest.r + 1., 0.), false);
    g.near.rebuild(&g.s.units);
    let [near, far] = [g.s.units[0], g.s.units[1]];
    assert_eq!(g.rest(&r, &near), near.max * rest.core);
    assert_eq!(g.rest(&r, &far), 0.);
    enemy(&r, &mut g, UnitKind::FATTY, near.pos.offset(rest.calm - 1., 0.));
    g.near.rebuild(&g.s.units);
    assert_eq!(g.rest(&r, &near), 0.);
}

#[test]
fn a_selected_unit_reports_rest_after_casualties_and_garrison_entries() {
    let (r, mut g) = setup();
    g.start(&r, 77, 1., false);
    g.s.units.clear();
    let home = g.s.sites.iter().find(|b| b.k == CC).unwrap().p;
    g.s.spawn(&r, g.s.acting, UnitKind::RANGER, home.offset(2., 0.), false);
    let guard = g.s.units[0];
    enemy(&r, &mut g, UnitKind::FATTY, guard.pos.offset(1., 0.));
    g.near.rebuild(&g.s.units);
    assert_eq!(g.dossier(&r, &guard)["rest"], 0.);
    g.s.units.pop();
    assert_eq!(g.dossier(&r, &guard)["rest"], serde_json::json!(guard.max * r.soldier.rest.core));
    enemy(&r, &mut g, UnitKind::FATTY, guard.pos.offset(1., 0.));
    assert_eq!(g.dossier(&r, &guard)["rest"], 0.);
}
#[test]
fn the_light_of_forged_gear_grows_with_its_own_slots() {
    let (r, mut g) = crate::tests::setup();
    let me = g.s.acting;
    sample(&r, &mut g, UnitKind::HEROES[0], 5);
    let mut light = |level: [usize; 6]| {
        g.s.seats[me].kit.level = level;
        g.s.forged(&r).first().map(|f| f.3)
    };
    let t = r.stores.upgrade.tiers;
    assert_eq!(light([t[1] - 1; 6]), None);
    assert_eq!(light([t[1], 0, 0, 0, 0, 0]), Some([1, 0, 0]));
    assert_eq!(light([0, t[3], 0, 0, t[2], t[3]]), Some([0, 2, 0]), "only weapon, helmet, chest and legs shine");
    assert_eq!(light([t[3], 0, t[2], t[3], 0, 0]), Some([3, 3, 2]));
}
