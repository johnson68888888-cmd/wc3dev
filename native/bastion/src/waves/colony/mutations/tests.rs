//! Research costs, trait effects, visibility and persistence.
use super::*;
use crate::tests::setup;

fn field(r: &Rules, level: f32) -> (Sim, SeatId) {
    let mut g = Sim { data: "out/data".into(), ..Default::default() };
    g.expedition(r, 0, r.maps[0].home, level, true, 0).unwrap();
    let seat = g.s.raider();
    g.s.seats[seat].colony.as_mut().unwrap().goods[0] = 5000;
    (g, seat)
}
fn pool(g: &mut Sim, r: &Rules, seat: SeatId) -> u32 {
    let id = g.s.next();
    let p = g.s.sites.iter().find(|b| b.seat == seat && nest(b.k)).unwrap().p.offset(5., 0.);
    g.s.sites.push(Site { seat, id, k: B::POOL, p, hp: r.buildings[B::POOL].hp, ..Default::default() });
    id
}
fn add(g: &mut Sim, r: &Rules, seat: SeatId, kind: Kind) -> u32 {
    let pool = pool(g, r, seat);
    g.direct_horde(r, seat, Action::Mutate { pool, kind }).unwrap();
    pool
}

#[test]
fn paid_once_only_at_idle_pools_and_lost_with_the_pool() {
    let (r, _) = setup();
    let (mut g, id) = field(&r, 1.);
    let a = add(&mut g, &r, id, Hide);
    let b = pool(&mut g, &r, id);
    for (k, door) in [(Hide, b), (Siege, a)] {
        assert!(g.direct_horde(&r, id, Action::Mutate { pool: door, kind: k }).is_err());
    }
    assert_eq!(g.s.seats[id].colony.as_ref().unwrap().goods[0], 4860);
    let i = g.s.sites.iter().position(|b| b.id == a).unwrap();
    let destroyed = g.s.sites.remove(i);
    g.nest_lost(&r, &destroyed);
    let c = g.s.seats[id].colony.as_ref().unwrap();
    assert!(c.research.jobs.is_empty());
    assert_eq!(c.goods[0], 4860);
    g.s.seats[id].colony.as_mut().unwrap().goods[0] = 139;
    assert!(g.direct_horde(&r, id, Action::Mutate { pool: b, kind: Hide }).is_err());
    assert_eq!(g.s.seats[id].colony.as_ref().unwrap().goods[0], 139);
}
#[test]
fn in_progress_jobs_consume_the_four_or_five_permanent_slots() {
    let (r, _) = setup();
    for (difficulty, limit) in [(1., 4), (crate::waves::HELL, 5)] {
        let (mut g, id) = field(&r, difficulty);
        let p = g.s.sites[0].p;
        g.s.spawn(&r, id, UnitKind::RUNNER, p, false);
        for kind in KEYS.into_iter().take(limit) {
            add(&mut g, &r, id, kind);
        }
        let extra = pool(&mut g, &r, id);
        assert!(g.direct_horde(&r, id, Action::Mutate { pool: extra, kind: Hatch }).is_err());
        let mut c = g.s.seats[id].colony.take().unwrap();
        g.s.step = 60 * HZ - 1;
        g.incubation(id, &mut c);
        assert!(!g.s.units.last().unwrap().strains.has(Hide));
        assert!(c.research.done.is_empty());
        g.s.step += 1;
        g.incubation(id, &mut c);
        assert!(g.s.units.last().unwrap().strains.has(Hide));
        assert_eq!(c.research.done, KEYS[..limit]);
        assert!(c.research.jobs.is_empty());
        g.s.seats[id].colony = Some(c);
        g.s.spawn(&r, id, UnitKind::FATTY, p, false);
        assert!(g.s.units.last().unwrap().strains.has(Hide));
        assert!(g.s.units.iter().filter(|u| u.seat != id).all(|u| !u.strains.has(Hide)));
        assert!(g.direct_horde(&r, id, Action::Mutate { pool: extra, kind: Hatch }).is_err());
    }
}
#[test]
fn resistance_multiplies_fire_and_attack_kind_without_affecting_pure_damage() {
    let (r, _) = setup();
    let (mut g, id) = field(&r, 1.);
    let p = g.s.sites[0].p;
    g.s.seats[id].colony.as_mut().unwrap().research.done = vec![Coldbone, Rotblood, Hide, Fireproof];
    g.s.spawn(&r, id, UnitKind::FATTY, p, false);
    let u = g.s.units.last_mut().unwrap();
    for (atk, fire, lost) in [
        (DamageKind::PIERCE, false, 8.),
        (DamageKind::MAGIC, false, 7.5),
        (DamageKind::NORMAL, false, 8.),
        (DamageKind::MAGIC, true, 4.5),
        (DamageKind::SIEGE, true, 6.),
        (DamageKind::CHAOS, false, 10.),
    ] {
        let before = u.hp;
        u.wound(&r, 1, Hit::new(10., atk).burning(fire), false, &mut g.s.events);
        assert!((before - u.hp - lost).abs() < 0.001);
    }
    assert_eq!(u.strains.slow(&r, 3.), 30);
}
#[test]
fn research_persists_and_derived_traits_are_rebuilt_but_forged_repeats_are_rejected() {
    let (r, _) = setup();
    let (mut g, id) = field(&r, 1.);
    let p = g.s.sites[0].p;
    g.s.spawn(&r, id, UnitKind::RUNNER, p, false);
    g.s.seats[id].colony.as_mut().unwrap().research.done = vec![Hide];
    let a = add(&mut g, &r, id, Coldbone);
    let bytes = g.save();
    assert!(g.load(&r, &bytes).is_ok());
    assert!(g.s.units.last().unwrap().strains.has(Hide));
    assert_eq!(g.s.seats[id].colony.as_ref().unwrap().research.jobs[0].pool, a);
    g.s.seats[id].colony.as_mut().unwrap().research.jobs[0].kind = Hide;
    assert!(g.load(&r, &g.save()).is_err());
    g.load(&r, &bytes).unwrap();
    g.s.seats[id].colony.as_mut().unwrap().research.jobs[0].end += 1;
    assert!(g.load(&r, &g.save()).is_err());
}

#[test]
fn visible_archers_choose_hide_and_a_cloaked_knight_contributes_nothing() {
    let (r, _) = setup();
    let (mut g, id) = field(&r, 1.);
    let p = g.s.base(g.s.acting).unwrap().p;
    g.s.units.clear();
    for _ in 0..9 {
        g.s.spawn(&r, g.s.acting, UnitKind::RANGER, p, false);
    }
    g.s.spawn(&r, g.s.acting, UnitKind::FROST_KNIGHT, p, false);
    g.s.seats[g.s.acting].leader.wind = 60;
    let door = pool(&mut g, &r, id);
    let mut c = g.s.seats[id].colony.take().unwrap();
    g.as_seat(id, |g| g.observe_horde(&r, 0, &mut c));
    assert_eq!(c.priorities(&r, &g.s, 0)[Infection as usize], 0.);
    g.s.spawn(&r, id, UnitKind::RUNNER, p, false);
    g.as_seat(id, |g| g.observe_horde(&r, 0, &mut c));
    let need = c.priorities(&r, &g.s, 0);
    assert_eq!(need[Infection as usize], 9. / 24. * 0.75);
    assert_eq!(need[Coldbone as usize], 0.);
    g.s.seats[id].colony = Some(c);
    g.as_seat(id, |g| g.adapt(&r, 0));
    let j = &g.s.seats[id].colony.as_ref().unwrap().research.jobs;
    assert_eq!(j.len(), 1);
    assert_eq!((j[0].pool, j[0].kind), (door, Hide));
}

#[test]
fn raids_buy_one_elite_per_nest_and_mix_rams_into_the_walker_share() {
    let (r, _) = setup();
    let (mut g, seat) = field(&r, 1.);
    let m = &r.colony.mutations;
    let nests = g.s.sites.iter().filter(|b| b.seat == seat && b.k == B::NEST).count();
    assert!(nests > 0);
    let c = g.s.seats[seat].colony.as_mut().unwrap();
    c.research.done = vec![Hatch, Siege];
    let raid = Action::Raid { final_push: false };
    for _ in 0..6 {
        g.s.seats[seat].colony.as_mut().unwrap().goods[0] = 10000;
        g.direct_horde(&r, seat, raid).unwrap();
    }
    let mut c = g.s.seats[seat].colony.take().unwrap();
    let elites = |c: &Colony| c.hatch.iter().filter(|q| m.elders.contains(&q.kind)).count();
    assert_eq!(elites(&c), nests);
    assert!(c.hatch.iter().any(|q| q.kind == m.ram));
    for q in c.hatch.iter().filter(|q| m.elders.contains(&q.kind)) {
        assert_eq!(q.kind, m.elders[(q.door % 2) as usize]);
    }
    g.hatch(&r, seat, &mut c);
    assert_eq!(c.research.born.len(), nests);
    assert_eq!(elites(&c), 0);
    let id = c.research.born[0].1;
    g.s.seats[seat].colony = Some(c);
    g.direct_horde(&r, seat, raid).unwrap();
    assert_eq!(elites(g.s.seats[seat].colony.as_ref().unwrap()), 0);
    g.s.units.iter_mut().find(|u| u.id == id).unwrap().hp = 0.;
    g.losses(&r);
    g.direct_horde(&r, seat, raid).unwrap();
    assert_eq!(elites(g.s.seats[seat].colony.as_ref().unwrap()), 1);
}
#[test]
fn infection_only_pays_on_hostile_city_credit_and_giant_nests_exclude_the_hive() {
    let (r, _) = setup();
    let (mut g, seat) = field(&r, 1.);
    let city = g.s.acting;
    let n = g.s.sites.iter().filter(|b| b.seat == seat && b.k == B::NEST).count() as i32;
    let c = g.s.seats[seat].colony.as_mut().unwrap();
    c.goods[0] = 0;
    c.research.done = vec![Giantnest, Infection];
    g.s.feed(&r, seat, city, r.colony.troops.feed_house);
    g.s.feed(&r, seat, city, r.colony.troops.feed_pop * 2);
    g.s.feed(&r, seat, seat, 100);
    let mut c = g.s.seats[seat].colony.take().unwrap();
    assert_eq!(c.goods[0], 84);
    c.collect(&r, &g.s, seat);
    assert_eq!((c.goods[0] - 84) * 100 + c.remainder[0], (4 + 6 * n) * r.colony.rate[r.horde_tier(g.s.difficulty)]);
    assert_eq!(c.research.traits().shots(&r), 2);
    c.rot[0].grown = 0.;
    g.s.step = r.colony.rot.tick * HZ;
    g.rot_step(&r, seat, &mut c);
    assert!((c.rot[0].grown - 1.5 * r.colony.rot.grow * r.colony.rot.tick as f32).abs() < 0.001);
}
#[test]
fn siege_adds_a_fifth_to_damage_against_a_hostile_keep() {
    let (r, _) = setup();
    let (mut g, seat) = field(&r, 1.);
    let i = g.s.sites.iter().position(|b| b.seat == g.s.acting && b.k == CC).unwrap();
    let mut hit = |enabled: bool| {
        if enabled {
            g.s.seats[seat].colony.as_mut().unwrap().research.done.push(Siege);
        }
        let before = g.s.sites[i].hp;
        g.as_seat(seat, |g| g.s.strike_site(&r, i, DamageKind::SIEGE, 100.));
        before - g.s.sites[i].hp
    };
    let base = hit(false);
    assert!(base > 0. && (hit(true) - 1.2 * base).abs() < 0.001);
}

#[test]
fn notices_check_the_viewer_again_when_a_pool_finishes() {
    let (r, _) = setup();
    let (mut g, id) = field(&r, 1.);
    let city = g.s.acting;
    let eyes = &mut g.s.seats[city].eyes;
    assert!(eyes.n > 0);
    eyes.mask.fill(0);
    g.s.events.rows.clear();
    add(&mut g, &r, id, Hide);
    assert!(g.s.events.rows.is_empty());
    g.s.seats[city].eyes.mask.fill(255);
    g.s.step = HZ * 60;
    let mut c = g.s.seats[id].colony.take().unwrap();
    g.incubation(id, &mut c);
    let Event::Dispatch(event) = g.s.events.rows[0].event else { panic!() };
    assert_eq!(event, Notice::Mutation { seat: city, ready: true, row: Hide as usize });
    assert!(event.visible(city) && !event.visible(id));
    g.s.seats[id].colony = Some(c);
    g.s.events.rows.clear();
    add(&mut g, &r, id, Siege);
    assert_eq!(g.s.events.rows.len(), 1);
    g.s.seats[city].eyes.mask.fill(0);
    g.s.step += HZ * 60;
    let mut c = g.s.seats[id].colony.take().unwrap();
    g.incubation(id, &mut c);
    assert_eq!(g.s.events.rows.len(), 1);
}
