//! Whom the wider camp trains next and what it raises for more kinds, and the errands of those it has.
use super::camp::{colony, stand};
use super::expansion::rites::Discipline;
use super::muster::{camp, named, works};
use super::*;

fn picks(g: &mut Sim, r: &Rules) -> Option<Building> {
    let id = g.s.raider();
    let home = g.as_seat(id, |g| g.next_works(r))?;
    g.s.sites.iter().find(|b| b.id == home).map(|b| b.k)
}
#[test]
fn training_waits_for_every_good_and_spares_what_the_camp_saves_for() {
    let (r, _) = setup();
    let (mut g, id) = camp(&r, 1.);
    let k = named(&r, "B02");
    let home = stand(&mut g, &r, k);
    let f = r.workshop(k).unwrap();
    for short in 0..3 {
        let mut goods = [5000; 3];
        goods[short] = f.price[short] - 1;
        colony(&mut g).goods = goods;
        assert_eq!(picks(&mut g, &r), None);
        assert!(g.direct_horde(&r, id, Action::Train { home }).is_err());
        assert_eq!(colony(&mut g).goods, goods);
    }
    let tier = r.horde_tier(1.);
    let least = |g: &mut Sim| {
        (0..5000).find(|&n| {
            colony(g).goods = [n, 100, 100];
            picks(g, &r).is_some()
        })
    };
    let d = &r.colony;
    // The first soldier comes before the savings.
    assert_eq!(least(&mut g), Some(d.reserve + f.price[0]));
    colony(&mut g).expansion.rites.known.push(Discipline::Blood);
    assert_eq!(least(&mut g), Some(d.reserve + f.price[0]));
    g.s.spawn(&r, id, f.product, P::default(), false);
    assert_eq!(least(&mut g), Some(d.campaign_reserve[tier] + f.price[0]));
    let temple = colony(&mut g).expansion.rites.branch(&r).temple;
    stand(&mut g, &r, temple);
    assert_eq!(least(&mut g), Some(d.reserve * r.muster.temple + f.price[0]));
}

#[test]
fn the_road_chosen_from_the_scouted_defence_trains_first_and_the_rest_fill_up_evenly() {
    let (r, _) = setup();
    let (mut g, id) = camp(&r, 2.2);
    // Rich, but nothing overflows.
    colony(&mut g).goods = [600, 200, 100];
    let all = works(&r);
    for &(k, _) in &all {
        stand(&mut g, &r, k);
    }
    let road = colony(&mut g).expansion.rites.branch(&r);
    let mut order = vec![road.escort, road.support, road.opening];
    order.extend(all.iter().map(|w| w.0).filter(|k| ![road.escort, road.support, road.opening].contains(k)));
    for &k in &order {
        assert_eq!(picks(&mut g, &r), Some(k));
        g.s.spawn(&r, id, r.workshop(k).unwrap().product, P::default(), false);
    }
    // One of each: the fallen one is replaced before anything else.
    assert_eq!(picks(&mut g, &r), Some(road.escort));
    let lost = r.workshop(named(&r, "B05")).unwrap().product;
    g.s.units.iter_mut().find(|u| u.k == lost).unwrap().hp = 0.;
    assert_eq!(picks(&mut g, &r), Some(named(&r, "B05")));
    // A busy works leaves the turn to the next.
    let home = g.s.sites.iter().find(|b| b.k == named(&r, "B05")).unwrap().id;
    g.direct_horde(&r, id, Action::Train { home }).unwrap();
    assert_eq!(picks(&mut g, &r), None);
    colony(&mut g).training = 0;
    assert_eq!(picks(&mut g, &r), Some(road.escort));
}

#[test]
fn an_overflowing_store_picks_who_eats_it_and_fields_more() {
    let (r, _) = setup();
    let (mut g, id) = camp(&r, 1.);
    for k in ["S05", "B05"] {
        stand(&mut g, &r, named(&r, k));
    }
    let room = r.colony.cap;
    colony(&mut g).goods = [room[0] / 3, room[1] / 2, room[2] / 2];
    assert_eq!(picks(&mut g, &r), Some(named(&r, "S05")));
    colony(&mut g).goods[2] = room[2];
    assert_eq!(picks(&mut g, &r), Some(named(&r, "B05")));
    let tier = r.horde_tier(1.);
    let home = g.s.sites.last().unwrap().id;
    for _ in 0..r.colony.soldiers[tier] {
        g.s.spawn(&r, id, r.workshop(named(&r, "S05")).unwrap().product, P::default(), false);
    }
    assert!(g.direct_horde(&r, id, Action::Train { home }).is_err());
    colony(&mut g).goods = room;
    g.direct_horde(&r, id, Action::Train { home }).unwrap();
}

#[test]
fn a_boss_beside_a_full_store_brings_the_other_works_one_after_another() {
    let (r, _) = setup();
    let (mut g, id) = camp(&r, 1.);
    colony(&mut g).expansion.rites.known = vec![Discipline::Blood, Discipline::Armour];
    let next = |g: &mut Sim| g.as_seat(id, |g| g.prospect(&r, 0).unwrap().muster_site());
    assert!(next(&mut g).is_none());
    let temple = r.rites.branches[2].temple;
    g.s.spawn(&r, id, r.colony.recipe(temple).unwrap().product, P::default(), true);
    let mut seen = vec![];
    while let Some(Action::Grow { site, .. }) = next(&mut g) {
        assert!(!seen.contains(&site));
        seen.push(site);
        stand(&mut g, &r, site);
    }
    assert_eq!(seen.len(), works(&r).len());
    // The escort of the road waits for its own forerunner alone.
    assert!(seen.contains(&colony(&mut g).expansion.rites.branch(&r).escort));
}

#[test]
fn a_few_troops_run_to_a_struck_building_and_raid_a_reported_sawmill() {
    let (r, _) = setup();
    let (mut g, id) = camp(&r, 1.);
    let me = g.s.acting;
    let k = r.workshop(named(&r, "S05")).unwrap().product;
    let home = g.s.base(me).unwrap().p;
    let hive = g.s.sites.iter().find(|b| b.seat == id && b.k == B::HIVE).unwrap().p;
    for j in 0..6 {
        let p = g.field.opening(hive.along(j as f32, 9.)).unwrap();
        g.s.spawn(&r, id, k, p, false)
    }
    let sent = |g: &mut Sim| {
        g.as_seat(id, |g| g.send_out(&r));
        g.s.units.iter().filter_map(|u| g.s.errand(&r, u)).collect::<Vec<_>>()
    };
    assert!(sent(&mut g).is_empty());
    let p = g.field.opening(home.offset(14., 0.)).unwrap();
    let mill = g.s.next();
    g.s.sites.push(Site { seat: me, id: mill, k: MILL, p, hp: 500., ..Default::default() });
    let report = reports::Report { id: mill, p, fire: 0., worth: 1., seen: 1, defense: None, interest: None };
    colony(&mut g).reports.push(report);
    let raid = sent(&mut g);
    assert_eq!(raid.len(), r.horde_tier(1.) + 1);
    assert!(raid.iter().all(|q| q.dist2(p) < 9.));
    let i = g.s.sites.iter().position(|b| b.seat == id && b.k == B::NEST).unwrap();
    g.s.step = 5 * HZ;
    g.s.sites[i].hit = g.s.step;
    let back = sent(&mut g);
    assert!(back.len() == raid.len() && back.iter().all(|q| q.dist2(g.s.sites[i].p) < 64.));
    let mut other = start(&r, 0, 1.);
    other.load(&r, &g.save()).unwrap();
    assert_eq!(digest::full(&other.s), digest::full(&g.s));
    // Without another thought it lapses, and a raid does not come back at once.
    g.s.step += 100 * HZ;
    assert!(g.s.units.iter().all(|u| g.s.errand(&r, u).is_none()));
    g.s.step = r.muster.raid * HZ + r.muster.rally * HZ;
    assert!(sent(&mut g).is_empty());
}
