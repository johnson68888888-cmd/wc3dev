//! The salvage yard, the heart of the rot, the portal, and when a camp adds them.
use super::*;

fn far(g: &Sim) -> P {
    let hive = own(g, B::HIVE)[0].p;
    (0..64)
        .map(|j| hive.along(j as f32 * 0.4, 24. + (j / 16) as f32 * 4.))
        .find(|&p| (-3..=3).all(|x| (-3..=3).all(|z| g.field.free(p.offset(x as f32, z as f32)))))
        .unwrap()
}
#[test]
fn a_yard_near_a_pit_takes_a_bone_for_every_body_up_to_the_store() {
    let (r, _) = setup();
    let mut g = land(&r, 1);
    alone(&mut g);
    let (id, p) = (g.s.raider(), far(&g));
    stand(&mut g, &r, B::PIT, p);
    let feast = |g: &mut Sim, n: usize, burning: bool| {
        g.s.units.clear();
        for _ in 0..n {
            g.s.spawn(&r, id, UnitKind::WALKER, p.offset(3., 0.), false);
            let u = g.s.units.last_mut().unwrap();
            (u.hp, u.age, u.burn) = (0., 1, u32::from(burning))
        }
        let mut c = g.s.seats[id].colony.take().unwrap();
        (c.consumed, c.goods) = (0, [100, 50, 0]);
        g.collect_pit(&r, id, &mut c);
        let goods = c.goods;
        g.s.seats[id].colony = Some(c);
        goods
    };
    assert_eq!(feast(&mut g, 3, false), [103, 50, 0], "no yard, no bones");
    let yard = stand(&mut g, &r, B::SALVAGE, p.offset(-6., 0.));
    assert_eq!(feast(&mut g, 3, false), [103, 53, 0]);
    assert!(colony(&mut g).busy(yard));
    assert_eq!(feast(&mut g, 3, true), [100, 50, 0], "ash feeds nobody");
    let most = r.colony.pit.1;
    assert_eq!(feast(&mut g, 40, false), [100 + most, 50 + most, 0], "the pit eats only so much");
    colony(&mut g).goods[1] = r.colony.cap[1];
    let c = colony(&mut g).clone();
    let mut full = c.clone();
    g.salvage(&r, id, &mut full, p);
    assert_eq!(full.goods, c.goods);
    g.s.sites.iter_mut().find(|b| b.id == yard).unwrap().p = p.offset(-r.outworks.salvage - 4., 0.);
    assert_eq!(feast(&mut g, 3, false), [103, 50, 0], "too far from the bodies");
    quiet(&mut g, &r, HZ);
    assert!(!colony(&mut g).busy(yard));
}
#[test]
fn the_heart_spreads_the_rot_and_is_no_nest() {
    let (r, _) = setup();
    let mut g = land(&r, 1);
    alone(&mut g);
    let id = g.s.raider();
    let p = far(&g);
    stand(&mut g, &r, B::FLESH, p);
    colony(&mut g).expansion.outworks.line = None;
    let (hive, rim) = (own(&g, B::HIVE)[0].clone(), colony(&mut g).rot[0].size);
    let placed = (0..64).any(|j| {
        let p = hive.p.along(j as f32 * 0.1, rim - 1.);
        let p = P(math::round(p.0), math::round(p.1));
        g.direct_horde(&r, id, Action::Grow { site: B::HEART, p, home: hive.id }).is_ok()
    });
    assert!(placed, "no ground at the rim");
    let heart = own(&g, B::HEART)[0].clone();
    let edge = (0..64)
        .map(|j| heart.p.along(j as f32 * 0.1, r.buildings[B::HEART].zone + 1.))
        .find(|&p| !colony(&mut g).on_soil(p))
        .expect("it reaches beyond the nests");
    let left = heart.left;
    quiet(&mut g, &r, left + HZ * 15);
    let c = colony(&mut g);
    assert!(c.on_soil(edge));
    assert_eq!(c.reach(heart.id), r.buildings[B::HEART].zone + 2.);
    let hp = own(&g, B::HEART)[0].hp;
    colony(&mut g).goods = [600, 300, 160];
    let near = g.as_seat(id, |g| {
        let land = g.prospect(&r, 0).unwrap();
        assert!(land.homes.iter().all(|h| nest(h.k)), "no nest grows out of it");
        assert!(land.yards(B::ROSTRUM).iter().any(|h| h.id == heart.id));
        land.lot(g.s.sites.iter().find(|b| b.id == heart.id).unwrap(), B::FLESH)
    });
    g.direct_horde(&r, id, near.expect("works stand round it")).unwrap();
    let lane = Action::Grow { site: B::NEST, p: edge, home: heart.id };
    assert!(g.direct_horde(&r, id, lane).is_err());
    assert!(hp >= r.buildings[B::HEART].hp * 0.99, "it lives on its own rot");
    g.s.sites.iter_mut().find(|b| b.id == heart.id).unwrap().hp = 0.;
    quiet(&mut g, &r, 1);
    assert!(!colony(&mut g).fallen);
    quiet(&mut g, &r, r.colony.rot.recede as u32 * HZ + HZ * 2);
    assert!(!colony(&mut g).on_soil(edge));
    for b in g.s.sites.iter_mut().filter(|b| b.seat == id && nest(b.k)) {
        b.hp = 0.
    }
    stand(&mut g, &r, B::HEART, heart.p);
    quiet(&mut g, &r, 1);
    assert!(colony(&mut g).fallen, "a heart alone holds no camp");
}
#[test]
fn a_party_of_a_nest_comes_out_of_the_portal_once_in_a_while() {
    let (r, _) = setup();
    let mut g = land(&r, 1);
    alone(&mut g);
    let id = g.s.raider();
    let p = far(&g);
    let gate = stand(&mut g, &r, B::PORTAL, p);
    let raid = |g: &mut Sim| {
        let c = colony(g);
        c.hatch.clear();
        c.goods = [650, 0, 0];
        g.direct_horde(&r, id, Action::Raid { final_push: false }).unwrap();
        let doors: Vec<_> = colony(g).hatch.iter().map(|h| h.door).collect();
        (doors.contains(&gate), doors)
    };
    let (used, doors) = raid(&mut g);
    assert!(used && doors.contains(&own(&g, B::HIVE)[0].id));
    assert!(!doors.contains(&own(&g, B::NEST)[0].id) && doors.contains(&own(&g, B::NEST)[1].id));
    let mut other = land(&r, 1);
    other.load(&r, &g.save()).unwrap();
    assert!(!raid(&mut g).0, "it has to rest");
    quiet(&mut g, &r, 1);
    g.s.step += r.outworks.portal * HZ;
    assert!(raid(&mut g).0);
    let first = g.s.next_id;
    colony(&mut g).hatch.iter_mut().for_each(|h| h.at = 1);
    quiet(&mut g, &r, 1);
    assert!(g.s.units.iter().any(|u| u.id > first && u.pos.dist2(p) < 81.));
    g.s.step += r.outworks.portal * HZ;
    g.field.cells.iter_mut().enumerate().filter(|(i, _)| P::center(*i).dist2(p) < 100.).for_each(|(_, c)| {
        if *c == 0 {
            *c = u32::MAX
        }
    });
    assert!(!raid(&mut g).0, "nobody goes through a blocked one");
    let guard = own(&g, B::NEST)[0].id;
    assert!(g.direct_horde(&r, id, Action::Guard { home: guard }).is_err());
}
#[test]
fn a_camp_adds_its_outworks_while_a_boss_is_bred() {
    let (r, _) = setup();
    let mut g = land(&r, 1);
    for k in [B::PIT, B::FLESH, B::BONE, B::SOUL, B::STITCH] {
        settle(&mut g, &r, k);
    }
    alone(&mut g);
    let id = g.s.raider();
    let next = |g: &mut Sim| g.as_seat(id, |g| g.prospect(&r, 0).unwrap().outworks_site());
    assert!(next(&mut g).is_none());
    let p = g.s.base(g.s.acting).unwrap().p.offset(24., 0.);
    breed(&mut g, &r, p);
    stand(&mut g, &r, B::FORBIDDEN, p.offset(0., 24.));
    let mut built = vec![];
    for _ in 0..r.outworks.extras.len() {
        colony(&mut g).goods = [600, 300, 160];
        let Some(order @ Action::Grow { site, p, .. }) = next(&mut g) else { break };
        g.direct_horde(&r, id, order).unwrap_or_else(|why| panic!("{why} {}", r.site_key(site)));
        if site == B::SALVAGE {
            assert!(own(&g, B::PIT).iter().any(|b| b.p.dist2(p) < 900.))
        }
        g.s.sites.iter_mut().for_each(|b| b.left = 0);
        g.field.rebuild(&g.s, &r);
        built.push(site)
    }
    assert_eq!(built, r.outworks.extras);
    assert!(next(&mut g).is_none(), "one of each");
}
