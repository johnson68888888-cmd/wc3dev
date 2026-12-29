//! Exercise the shipped recipes on a private drill. No entry point or free materials in a live match.
use super::*;
use crate::hero::*;
use crate::tests::{run, setup};

fn workshop(i: usize) -> (crate::tests::Book, Sim, usize) {
    let (r, mut g) = setup();
    g.trial(&r, UnitKind::HEROES[i]);
    g.s.units.truncate(1);
    g.near.rebuild(&g.s.units);
    let id = g.s.acting;
    let b = g.s.sites.iter_mut().find(|b| b.k == SHOP).unwrap();
    b.k = Building::HERO_ALTAR;
    b.hp = r.buildings[b.k].hp;
    b.p = P(4.5, 12.5);
    g.field.rebuild(&g.s, &r);
    g.s.units[0].cool = 9999;
    g.s.units[0].hold = true;
    g.s.seats[id].gold = 600;
    g.s.seats[id].kit.mats[2] = 2;
    let slot = r.stores.bases[r.stores.artifacts[i].base].slot;
    (r, g, slot)
}

fn deny(g: &mut Sim, r: &Rules) {
    let before = g.save();
    assert!(g.gear(r, Action::Craft).is_err());
    assert!(g.save() == before);
}

fn add(r: &Rules, g: &mut Sim, p: P) {
    g.s.spawn(r, g.s.raider(), UnitKind::FATTY, p, false);
    let u = g.s.units.last_mut().unwrap();
    u.hold = true;
    u.cool = 999;
    u.max = 5000.;
    u.hp = u.max;
    g.near.rebuild(&g.s.units);
}

fn cast(g: &mut Sim, r: &Rules, key: usize, p: Option<P>) {
    g.cast(r, key % 5, p).unwrap();
    let release = g.s.seats[g.s.acting].leader.cast.unwrap().release;
    let left = release - g.s.step;
    run(g, r, left)
}

#[test]
fn all_four_recipes_pay_once_and_follow_the_ring_of_slots_through_restore() {
    for i in 0..4 {
        let (r, mut g, slot) = workshop(i);
        let id = g.s.acting;
        g.command(&r, r#"{"op":"gear","cmd":{"act":"craft"}}"#).unwrap();
        let kit = &g.s.seats[id].kit;
        let art = kit.at(slot).unwrap();
        assert_eq!(art.art, Some(i));
        assert_eq!((art.q, art.lv, art.base), (3, 3, [3, 5, 11, 7][i]));
        assert_eq!((g.s.seats[id].gold, kit.mats[2]), (300, 1));
        assert!(art.spared());
        assert_eq!(serde_json::from_str::<serde_json::Value>(&g.s.cargo(&r)).unwrap()["slots"][slot]["art"], i);
        deny(&mut g, &r);
        g.gear(&r, Action::Equip { slot }).unwrap();
        deny(&mut g, &r);
        assert_eq!(g.s.seats[id].kit.at(6).unwrap().art, Some(i));
        g.gear(&r, Action::Discard { slot: 6 }).unwrap();
        let saved = g.save();
        assert!(g.restore(&r, &saved));
        deny(&mut g, &r);
        let drop = g.s.seats[id].kit.drops[0].id;
        g.gear(&r, Action::Pickup { id: drop }).unwrap();
        assert_eq!(g.s.seats[id].kit.at(slot).unwrap().art, Some(i));
        let saved = g.save();
        g.s.seats[id].kit.slots[7] = g.s.seats[id].kit.slots[slot].clone();
        let mut bad = Sim::default();
        assert!(!bad.restore(&r, &g.save()));
        assert!(g.restore(&r, &saved));
    }
}

#[test]
fn failure_is_atomic_at_level_materials_footprint_and_backpack_limits() {
    let (r, mut g, slot) = workshop(0);
    let id = g.s.acting;
    let index = g.s.sites.iter().position(|b| b.k == Building::HERO_ALTAR).unwrap();
    g.s.seats[id].leader.level = 5;
    deny(&mut g, &r);
    g.s.seats[id].leader.level = 6;
    g.s.seats[id].gold = 299;
    deny(&mut g, &r);
    g.s.seats[id].gold = 300;
    g.s.seats[id].kit.mats[2] = 0;
    deny(&mut g, &r);
    g.s.seats[id].kit.mats[2] = 1;
    g.s.sites[index].left = 1;
    deny(&mut g, &r);
    g.s.sites[index].left = 0;
    let edge = 4. + r.buildings[Building::HERO_ALTAR].dims(false).0 as f32 * 0.5;
    g.s.sites[index].p.0 = edge + 0.1;
    deny(&mut g, &r);
    g.s.sites[index].p.0 = edge;
    let kit = &mut g.s.seats[id].kit;
    let bow = kit.loot.roll_item(&r, 0, 3, 2, 1);
    kit.slots[slot] = Some(bow.clone());
    kit.slots[WORN..].fill(Some(bow));
    deny(&mut g, &r);
    g.s.seats[id].kit.slots[10] = None;
    g.gear(&r, Action::Craft).unwrap();
    assert_eq!(g.s.seats[id].kit.at(10).unwrap().art, Some(0));
    assert_eq!(g.s.seats[id].kit.mods.art.jumps, 0);
    g.gear(&r, Action::Equip { slot: 10 }).unwrap();
    assert_eq!(g.s.seats[id].kit.mods.art.jumps, 6);
}

#[test]
fn pierce_picks_the_first_body_then_six_distinct_nearest_neighbours() {
    let (r, mut g, _) = workshop(0);
    g.gear(&r, Action::Craft).unwrap();
    let u = g.s.units[0].pos;
    let d = g.s.skill(&r, DAWN).unwrap();
    assert_eq!(d.stun, r.champion.spells[DAWN].ranks[1].stun + 1.);
    // Farther body registered first. An off-axis line leads away from it.
    add(&r, &mut g, u.offset(0., 12.));
    for j in 0..8 {
        add(&r, &mut g, u.offset(-3. * j as f32, 3.));
    }
    cast(&mut g, &r, PIERCE, Some(u.offset(0., 8.)));
    assert_eq!(g.marks(&r).iter().filter(|e| e.key == "chain").count(), 6);
    let hit = |i: usize| g.s.units[i].max - g.s.units[i].hp;
    assert_eq!(hit(1), 0.);
    assert!(hit(2) > 0.);
    assert!((3..9).all(|j| (hit(j) - hit(2)).abs() < 0.01));
    assert_eq!(hit(9), 0.);
}

#[test]
fn molten_wall_burns_at_extended_radius_and_repairs_ready_buildings() {
    let (r, mut g, _) = workshop(1);
    g.gear(&r, Action::Craft).unwrap();
    let v = g.s.skill(&r, STOMP).unwrap();
    assert_eq!(v.r, r.champion.spells[STOMP].ranks[0].r + 2.5);
    let p = g.s.units[0].pos;
    add(&r, &mut g, p.offset(0., v.r - 0.3));
    cast(&mut g, &r, STOMP, None);
    assert!(g.s.units[1].burn.abs_diff(ticks(4.)) <= 1);
    let (r, mut g, _) = workshop(1);
    g.gear(&r, Action::Craft).unwrap();
    let b = g.s.sites.iter_mut().find(|b| b.k == Building::HERO_ALTAR).unwrap();
    b.hp = 10.;
    cast(&mut g, &r, UNBOWED, None);
    let b = g.s.sites.iter().find(|b| b.k == Building::HERO_ALTAR).unwrap();
    assert!(b.hp >= 210. && b.hp < 220., "{}", b.hp);
    assert_eq!(g.s.seats[g.s.acting].leader.ward - g.s.step, ticks(r.champion.spells[UNBOWED].ranks[1].dur + 2.));
}

#[test]
fn wind_nova_ignites_neighbours_only_and_storm_extends_both_range_and_time() {
    let (r, mut g, _) = workshop(2);
    g.gear(&r, Action::Craft).unwrap();
    let p = g.s.units[0].pos;
    let target = p.offset(1., 0.);
    for x in [0., 5.25, 9.] {
        add(&r, &mut g, target.offset(x, 0.))
    }
    let v = g.s.skill(&r, STORM).unwrap();
    let base = r.champion.spells[STORM].ranks[1];
    assert_eq!((v.r, v.dur), (base.r + 1.5, base.dur + 2.));
    let id = g.s.acting;
    g.s.seats[id].leader.wind = 100;
    g.break_stealth(
        &r,
        Missile {
            seat: id,
            shooter: g.s.units[0].id,
            src: p,
            dst: target,
            high: 0.,
            arc: 0.,
            due: 0,
            fired: 0,
            damage: 80.,
            attack: r.champion.spells[WINDWALK].attack,
            id: g.s.units[1].id,
            splash: 0.,
            kind: Projectile::Bolt,
            critical: false,
        },
    );
    assert_eq!(g.s.seats[id].leader.wind, 0);
    assert_eq!(g.s.units[1].burn, 0);
    assert_eq!(g.s.units[2].burn, ticks(4.));
    assert_eq!(g.s.units[3].burn, 0);
    cast(&mut g, &r, STORM, None);
    assert_eq!(g.s.seats[id].leader.storm - g.s.step, ticks(v.dur));
}

#[test]
fn frost_crown_adds_freeze_a_ghoul_and_dragon_time_only_while_worn() {
    let (r, mut g, slot) = workshop(3);
    let old_nova = g.s.skill(&r, NOVA).unwrap();
    let old_raise = g.s.skill(&r, RAISE).unwrap();
    let old_wyrm = g.s.skill(&r, WYRM).unwrap();
    g.gear(&r, Action::Craft).unwrap();
    let nova = g.s.skill(&r, NOVA).unwrap();
    assert_eq!((nova.r, nova.stun), (old_nova.r + 2., old_nova.stun + 0.75));
    assert_eq!(g.s.skill(&r, WYRM).unwrap().dur, old_wyrm.dur + 6.);
    assert_eq!(g.s.skill(&r, RAISE).unwrap().max, old_raise.max);
    cast(&mut g, &r, RAISE, None);
    assert_eq!(g.s.units.iter().filter(|u| u.alive() && u.k == GHOUL).count(), old_raise.count + 1);
    g.gear(&r, Action::Equip { slot }).unwrap();
    assert_eq!(g.s.skill(&r, NOVA).unwrap().r, old_nova.r);
    assert_eq!(g.s.skill(&r, WYRM).unwrap().dur, old_wyrm.dur);
    assert_eq!(g.s.skill(&r, RAISE).unwrap().count, old_raise.count);
}
