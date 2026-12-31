//! What a rostrum adds to the sorties of the camp.
use super::*;

const TROOPS: usize = 9;
/// A colony with stitched troops a few metres before its hive, and nobody else about.
fn muster(r: &Rules, level: f32) -> (Sim, Vec<u32>) {
    let mut g = land(r, 1);
    alone(&mut g);
    g.s.difficulty = level;
    let id = g.s.raider();
    let hive = own(&g, B::HIVE)[0].p;
    let city = g.s.base(g.s.acting).unwrap().p;
    let at = hive.along(hive.aim(city), 14.);
    let ids = (0..TROOPS)
        .map(|k| {
            let p = g.field.opening(at.offset((k % 3) as f32, (k / 3) as f32)).unwrap();
            g.s.spawn(r, id, r.workshop(B::STITCH).unwrap().product, p, false);
            g.s.units.last().unwrap().id
        })
        .collect();
    g.near.rebuild(&g.s.units);
    (g, ids)
}
fn sent(g: &Sim, r: &Rules) -> Vec<(u32, P)> {
    g.s.units.iter().filter_map(|u| Some((u.id, g.s.errand(r, u)?))).collect()
}
fn send(g: &mut Sim, r: &Rules) -> Vec<(u32, P)> {
    let id = g.s.raider();
    g.as_seat(id, |g| g.send_out(r));
    sent(g, r)
}
fn strike(g: &mut Sim, k: Building) -> P {
    let id = own(g, k)[0].id;
    let now = g.s.step;
    let b = g.s.sites.iter_mut().find(|b| b.id == id).unwrap();
    b.hit = now;
    b.p
}
#[test]
fn the_nearest_troops_relieve_a_building_and_a_marshal_adds_one() {
    let (r, _) = setup();
    for (level, places) in [(r.levels[0].v, 1), (r.levels[1].v, 2), (r.levels[2].v, 3)] {
        let (mut g, ids) = muster(&r, level);
        let id = g.s.raider();
        assert!(send(&mut g, &r).is_empty(), "nothing to do");
        g.s.step += HZ;
        let p = strike(&mut g, B::HIVE);
        let posts = send(&mut g, &r);
        assert_eq!(posts.len(), places);
        let goal = posts[0].1;
        assert!(goal.dist2(p) < 100. && posts.iter().all(|q| q.1 == goal && ids.contains(&q.0)));
        let gap = |id: u32| g.s.units.iter().find(|u| u.id == id).unwrap().pos.dist2(goal);
        let worst = posts.iter().map(|q| gap(q.0)).fold(0., f32::max);
        assert!(ids.iter().filter(|&&id| gap(id) < worst).count() < places, "the nearest go");
        let boss = r.outworks.marshal.unit;
        g.s.spawn(&r, id, boss, goal.offset(2., 0.), false);
        let marshal = g.s.units.last().unwrap().id;
        g.near.rebuild(&g.s.units);
        let posts = send(&mut g, &r);
        assert_eq!(posts.len(), places + 2, "one more place, and he goes himself");
        assert!(posts.iter().any(|q| q.0 == marshal));
        g.s.step += r.muster.rally * HZ;
        assert!(send(&mut g, &r).is_empty(), "the alarm is over");
    }
}
#[test]
fn whoever_is_sent_walks_there_and_stays_until_he_is_released() {
    let (r, _) = setup();
    let (mut g, _) = muster(&r, 1.);
    let hive = own(&g, B::HIVE)[0].p;
    g.s.step += HZ;
    let mut goal = hive;
    for _ in 0..HZ * 30 {
        strike(&mut g, B::HIVE);
        quiet(&mut g, &r, 1);
        if let Some(q) = sent(&g, &r).first() {
            goal = q.1
        }
    }
    let posts = sent(&g, &r);
    assert!(!posts.is_empty());
    let pos = |g: &Sim, id: u32| g.s.units.iter().find(|u| u.id == id).unwrap().pos;
    for q in &posts {
        assert!(pos(&g, q.0).dist2(goal) < 16., "{:?} is not at {goal:?}", pos(&g, q.0))
    }
    let depth = |g: &Sim| g.field.dist[pos(g, posts[0].0).cell()];
    let here = depth(&g);
    let mut other = land(&r, 1);
    other.load(&r, &g.save()).unwrap();
    assert_eq!(crate::digest::full(&other.s), crate::digest::full(&g.s));
    g.s.step += r.muster.rally * HZ;
    quiet(&mut g, &r, HZ * 10);
    assert!(depth(&g) + 8 < here, "then he marches with the others");
}
#[test]
fn an_idle_marshal_stands_by_a_boss_and_goes_on_no_raid() {
    let (r, _) = setup();
    let (mut g, _) = muster(&r, 1.);
    let (id, me) = (g.s.raider(), g.s.acting);
    let hive = own(&g, B::HIVE)[0].p;
    g.s.spawn(&r, id, r.outworks.marshal.unit, hive.offset(12., 0.), false);
    let marshal = g.s.units.last().unwrap().id;
    g.near.rebuild(&g.s.units);
    assert!(send(&mut g, &r).is_empty(), "nobody needs him");
    let k = r.rites.branches[0].temple;
    breed(&mut g, &r, hive.offset(-16., 0.));
    g.as_seat(id, |g| g.rites_orders(&r, 0));
    let posts = send(&mut g, &r);
    assert!(posts.len() == 1 && posts[0].0 == marshal, "{posts:?}");
    assert!(posts[0].1.dist2(own(&g, k)[0].p) < 100.);
    let mut g = muster(&r, 1.).0;
    g.s.spawn(&r, id, r.outworks.marshal.unit, hive.offset(12., 0.), false);
    let marshal = g.s.units.last().unwrap().id;
    g.near.rebuild(&g.s.units);
    let p = g.s.base(me).unwrap().p.offset(14., 0.);
    let site = g.s.next();
    g.s.sites.push(Site { seat: me, id: site, k: MILL, p, hp: 400., ..Default::default() });
    let seen = serde_json::json!({ "id": site, "p": p, "fire": 0., "worth": 1., "seen": g.s.step });
    colony(&mut g).reports.push(serde_json::from_value(seen).unwrap());
    let posts = send(&mut g, &r);
    assert_eq!(posts.len(), r.muster.party.min(r.horde_tier(1.) + 2));
    assert!(posts.iter().all(|q| q.0 != marshal));
}
#[test]
fn a_rostrum_trains_one_marshal_at_a_time() {
    let (r, _) = setup();
    let (mut g, _) = muster(&r, 1.);
    let id = g.s.raider();
    let m = &r.outworks.marshal;
    let home = settle(&mut g, &r, B::ROSTRUM);
    let order = Action::Marshal { home };
    colony(&mut g).goods = [r.colony.reserve * 2, 300, 100];
    g.as_seat(id, |g| g.raise_marshal(&r));
    assert!(!colony(&mut g).busy(home), "not from the reserve");
    colony(&mut g).goods = [600, 300, 100];
    g.as_seat(id, |g| g.raise_marshal(&r));
    assert!(colony(&mut g).busy(home));
    assert_eq!(colony(&mut g).goods, [600 - m.price[0], 300 - m.price[1], 100 - m.price[2]]);
    assert!(g.direct_horde(&r, id, order).is_err());
    let mut other = land(&r, 1);
    other.load(&r, &g.save()).unwrap();
    colony(&mut g).hatch[0].at = g.s.step;
    quiet(&mut g, &r, 2);
    assert_eq!(g.s.units.iter().filter(|u| u.k == m.unit).count(), 1);
    assert!(!colony(&mut g).busy(home) && g.direct_horde(&r, id, order).is_err(), "one is enough");
    g.s.units.retain(|u| u.k != m.unit);
    assert!(g.direct_horde(&r, id, order).is_ok());
    let hive = own(&g, B::HIVE)[0].id;
    assert!(g.direct_horde(&r, id, Action::Marshal { home: hive }).is_err());
}
