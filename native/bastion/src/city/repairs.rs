//! Check repair costs after hits, upgrades and gate conversion.
use super::*;
#[test]
fn a_repair_only_restores_damage_already_paid_for() {
    let (r, mut g) = setup();
    let id = g.s.sites[0].id;
    let hp = g.s.sites[0].hp;
    g.s.sites[0].hp = hp - 1.;
    assert!(g.repair_quote(&r, id).is_err());
    g.s.sites[0].hp = hp * 0.5;
    assert_eq!(g.repair_quote(&r, id), Ok((38, 25)));
    send(&mut g, &r, json!({"op":"repair","site":id}));
    assert!(g.repair_quote(&r, id).is_err());
    g.s.sites[0].hp -= 400.;
    let save = g.save();
    run(&mut g, &r, 6 * HZ);
    let b = &g.s.sites[0];
    assert_eq!(b.hp, hp - 400.);
    assert!(b.repair.is_none());
    let end = g.save();
    g.load(&r, &save).unwrap();
    run(&mut g, &r, 6 * HZ);
    assert_eq!(g.save(), end);
}
#[test]
fn improved_buildings_and_gates_use_the_invested_cost() {
    let (r, mut g) = setup();
    let id = g.s.acting;
    let k = Building::HOUSE;
    let project = crate::research::Knowledge::project(k).unwrap();
    g.s.seats[id].tech.levels[project] = 1;
    let mut b = Site { id: g.s.next(), seat: id, k, hp: 350., ..Default::default() };
    let site = b.id;
    g.s.sites.push(b.clone());
    assert_eq!(g.repair_quote(&r, site), Ok((15, 20)));
    b.k = Building::GATE;
    let wall = &r.buildings[Building::STONE];
    b.hp = r.buildings[Building::GATE].hp - wall.hp;
    *g.s.sites.last_mut().unwrap() = b;
    assert_eq!(g.repair_quote(&r, site), Ok(((wall.gold + 1) / 2, (wall.wood + 1) / 2)));
}
