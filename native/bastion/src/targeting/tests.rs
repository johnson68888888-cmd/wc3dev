//! Check target selection and hits against troops and buildings.
use super::*;
use crate::{
    seats::{Controller, Victory},
    tests::setup,
};
fn duel() -> (crate::tests::Book, Sim) {
    let (mut r, _) = setup();
    let mut a = r.mode.seats[0].clone();
    a.spawn = P(-26.5, 0.5);
    let b = crate::seats::Slot {
        id: SeatId(1),
        team: a.team + 1,
        controller: Controller::Human,
        spawn: P(20.5, 0.5),
        ..a.clone()
    };
    r.mode.seats = vec![a, b];
    r.mode.waves.clear();
    r.mode.guards = None;
    r.mode.treaties.clear();
    r.mode.victory = Victory::LastTeam;
    r.mode.validate().unwrap();
    let mut g = Sim::default();
    g.start(&r, 2026, 1., false);
    g.s.units.clear();
    g.near.rebuild(&g.s.units);
    (r, g)
}
#[test]
fn focused_arrow_needs_flight_time_and_a_living_hostile_target() {
    let (r, mut g) = duel();
    let h = g.s.sites[1].hp;
    g.s.spawn(&r, g.s.acting, UnitKind::RANGER, P(7.5, 0.5), false);
    let target = g.s.sites[1].id;
    let u = g.s.units[0].id;
    g.command(&r, &format!(r#"{{"op":"attack","id":{target},"units":[{u}]}}"#)).unwrap();
    g.step(&r);
    let m = g.s.shots[0];
    assert_eq!(m.id, target);
    assert_eq!(m.dst, P(18., 0.5));
    while g.s.step < m.due {
        assert_eq!(h, g.s.sites[1].hp);
        g.step(&r)
    }
    assert!(g.s.sites[1].hp < h);
}
const CITY: SeatId = SeatId(0);
const FOE: SeatId = SeatId(1);
fn build_site(r: &Rules, g: &mut Sim, k: Building, p: P, seat: SeatId) -> u32 {
    let id = g.s.next();
    g.s.sites.push(Site { id, k, p, seat, hp: r.buildings[k].hp, ..Site::default() });
    id
}
#[test]
fn siege_engines_hit_once_on_arrival_even_at_the_edge_and_spare_friends() {
    for weapon in [Building::BALLISTA, Building::CATAPULT] {
        let (r, mut g) = duel();
        let gun = build_site(&r, &mut g, weapon, P(-3.5, 0.5), CITY);
        let aim = build_site(&r, &mut g, Building::WOOD, P(10.5, 0.5), FOE);
        build_site(&r, &mut g, Building::HOUSE, P(12.5, 0.5), FOE);
        build_site(&r, &mut g, Building::WOOD, P(10.5, 1.5), CITY);
        g.field.rebuild(&g.s, &r);
        g.step(&r);
        let m = g.s.shots[0];
        assert_eq!((m.id, m.shooter), (aim, gun));
        assert!(m.due > g.s.step + 1 && m.splash > 0.);
        while g.s.step < m.due {
            for b in &g.s.sites {
                assert_eq!(b.hp, r.buildings[b.k].hp)
            }
            g.step(&r)
        }
        for b in &g.s.sites {
            let d = &r.buildings[b.k];
            let harm = if b.seat == FOE && b.k != CC { r.damage(m.damage, m.attack, d, 0.).power } else { 0. };
            assert_eq!(b.hp, d.hp - harm, "{weapon:?} {:?}", b.k)
        }
    }
}
#[test]
fn priorities_and_focus_override() {
    let (r, mut g) = duel();
    g.s.spawn(&r, CITY, UnitKind::RANGER, P(7., 1.), false);
    let owner = g.s.units[0].id;
    let tower = build_site(&r, &mut g, Building::TOWER, P(16., 1.), FOE);
    build_site(&r, &mut g, Building::HOUSE, P(11.5, 1.5), FOE);
    let pick = |g: &Sim, k| g.acquire(&r, owner, P(7., 1.), r.units[k].range, &r.units[k]).unwrap().id(&g.s);
    assert_eq!(pick(&g, UnitKind::RANGER), tower);
    g.s.spawn(&r, FOE, UnitKind::RANGER, P(14., 1.), false);
    g.s.spawn(&r, FOE, UnitKind::RANGER, P(15., 1.), false);
    g.near.rebuild(&g.s.units);
    assert_eq!(pick(&g, UnitKind::RANGER), g.s.units[1].id);
    assert_eq!(pick(&g, UnitKind::MORTAR), tower);
    g.s.units[2].victim = owner;
    g.s.units[2].cool = 5;
    assert_eq!(pick(&g, UnitKind::RANGER), g.s.units[2].id);
    let mark = g.s.sites[3].id;
    g.command(&r, &format!(r#"{{"op":"attack","id":{mark},"units":[{owner}]}}"#)).unwrap();
    g.step(&r);
    assert!(g.s.shots.iter().any(|m| m.id == mark && m.shooter == owner));
}
#[test]
fn right_click_and_attack_move_cross_a_sealed_ring() {
    for focus in [true, false] {
        let (r, mut g) = duel();
        for x in -5_i32..=5 {
            for z in -5_i32..=5 {
                if x.abs().max(z.abs()) == 5 {
                    build_site(&r, &mut g, Building::WOOD, P(20.5 + x as f32, 0.5 + z as f32), FOE);
                }
            }
        }
        let count = g.s.sites.len();
        g.field.rebuild(&g.s, &r);
        g.s.spawn(&r, CITY, UnitKind::GUARD, P(2.5, 0.5), false);
        let id = g.s.units[0].id;
        let input = if focus {
            serde_json::json!({"op":"attack","id":g.s.sites[1].id,"units":[id]})
        } else {
            serde_json::json!({"op":"move","p":[20.5,0.5],"kind":"assault","units":[id]})
        };
        g.command(&r, &input.to_string()).unwrap();
        for _ in 0..3000 {
            g.step(&r);
            if g.s.sites[1].hp < r.buildings[CC].hp {
                break;
            }
        }
        let u = &g.s.units[0];
        assert!(g.s.sites.len() < count, "focus={focus} no breach at {:?}", u.pos);
        assert!(
            g.s.sites[1].hp < r.buildings[CC].hp,
            "focus={focus} stopped at {:?}, goal {:?}, victim {}",
            u.pos,
            u.goal,
            u.victim
        );
    }
}
#[test]
fn no_inspection_or_focus_through_fog_and_no_enemy_control() {
    let (r, mut g) = duel();
    g.s.spawn(&r, CITY, UnitKind::RANGER, P(-3., 0.), false);
    let id = g.s.sites[1].id;
    let mark = serde_json::json!({"op":"attack","id":id,"units":[g.s.units[0].id]}).to_string();
    let pick = serde_json::json!({"op":"pick","id":id}).to_string();
    g.s.seats[CITY].eyes.n = 8;
    g.s.seats[CITY].eyes.mask = vec![92; 64];
    assert!(g.command(&r, &mark).is_err());
    assert!(g.command(&r, &pick).is_err());
    let panel: serde_json::Value = serde_json::from_str(&g.summary(&r)).unwrap();
    assert_eq!(panel["sites"].as_array().unwrap().len(), 1);
    g.s.seats[CITY].eyes.mask.fill(255);
    g.command(&r, &pick).unwrap();
    let panel: serde_json::Value = serde_json::from_str(&g.summary(&r)).unwrap();
    assert_eq!(panel["orders"]["inspect"]["id"], id);
    assert_eq!(panel["selected"], 0);
    assert!(g.command(&r, r#"{"op":"remove"}"#).is_err());
    g.command(&r, &mark).unwrap();
    g.s.seats[CITY].eyes.mask.fill(92);
    g.step(&r);
    assert!(!g.s.tactics.active(g.s.units[0].id));
}
#[test]
fn both_line_and_delayed_skills_obey_their_building_flag() {
    for slot in [crate::hero::PIERCE, crate::hero::FLARE] {
        for enabled in [true, false] {
            let (mut r, mut g) = duel();
            r.champion.spells[slot].affects_buildings = enabled;
            g.s.spawn(&r, CITY, HERO, P(6., 0.5), false);
            g.hero_spawned(&r, HERO);
            g.s.units[0].cool = 1000;
            g.s.seats[CITY].leader.skills[slot] = 1;
            g.recalculate(&r, true);
            g.near.rebuild(&g.s.units);
            let start = g.s.sites[1].hp;
            g.command(&r, &serde_json::json!({"op":"cast","slot":slot,"p":[20.5,0.5]}).to_string()).unwrap();
            for _ in 0..35 {
                g.step(&r)
            }
            assert_eq!(g.s.sites[1].hp < start, enabled, "skill {slot}");
        }
    }
}
