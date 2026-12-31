//! The director on its way to a boss: what it has seen, what it does next and who keeps the boss company.
use super::camp::{ALL, colony, rich, stand};
use super::*;

fn orders(g: &mut Sim, r: &Rules) {
    let id = g.s.raider();
    g.as_seat(id, |g| g.rites_orders(r, 0));
}
/// What scouts of the horde see now, and the road it takes for it.
fn road(g: &mut Sim, r: &Rules) -> usize {
    let id = g.s.raider();
    let mut c = g.s.seats[id].colony.take().unwrap();
    g.near.rebuild(&g.s.units);
    g.as_seat(id, |g| g.observe_horde(r, 0, &mut c));
    g.s.seats[id].colony = Some(c);
    orders(g, r);
    colony(g).expansion.rites.road()
}
fn soldiers(g: &mut Sim, r: &Rules, k: UnitKind, n: usize, p: P) {
    let me = g.s.acting;
    for i in 0..n {
        g.s.spawn(r, me, k, p.offset(i as f32 * 0.5, 0.), false)
    }
}
fn forts(g: &mut Sim, me: SeatId, k: Building, p: P) {
    for i in 0..6 {
        let id = g.s.next();
        let p = p.offset(i as f32, 5.);
        g.s.sites.push(Site { seat: me, id, k, p, hp: 9., ..Default::default() });
    }
}

#[test]
fn the_defence_that_scouts_saw_decides_which_soldier_comes_first() {
    let (r, _) = setup();
    for (seen, j) in [(B::TOWER, 0), (B::WOOD, 3)] {
        let (mut g, id) = rich(&r);
        let me = g.s.acting;
        let p = g.s.base(me).unwrap().p.offset(30., 0.);
        g.s.units.clear();
        for f in r.colony.factories.iter().filter(|f| r.workshop(f.at).is_some()) {
            stand(&mut g, &r, f.at);
        }
        for k in [B::FLESH, B::BONE] {
            stand(&mut g, &r, k);
        }
        g.s.spawn(&r, id, UnitKind::RUNNER, p, false);
        forts(&mut g, me, seen, p);
        assert_eq!(road(&mut g, &r), j);
        colony(&mut g).goods = [600, 200, 100];
        let first = g.as_seat(id, |g| g.next_works(&r)).unwrap();
        let k = g.s.sites.iter().find(|b| b.id == first).unwrap().k;
        assert!(k == r.rites.branches[j].escort, "{seen:?}");
    }
}

#[test]
fn towers_a_hero_a_crowd_and_walls_each_call_their_own_boss() {
    let (r, _) = setup();
    let scene = || {
        let (mut g, id) = rich(&r);
        let me = g.s.acting;
        let p = g.s.base(me).unwrap().p.offset(30., 0.);
        g.s.units.clear();
        g.s.spawn(&r, id, UnitKind::RUNNER, p, false);
        (g, me, p)
    };
    let (mut g, me, p) = scene();
    forts(&mut g, me, B::TOWER, p);
    assert_eq!(road(&mut g, &r), 0);
    let (mut g, me, p) = scene();
    forts(&mut g, me, B::WOOD, p);
    assert_eq!(road(&mut g, &r), 3);
    let (mut g, _, p) = scene();
    soldiers(&mut g, &r, HERO, 1, p.offset(0., 4.));
    assert_eq!(road(&mut g, &r), 1);
    let (mut g, _, p) = scene();
    soldiers(&mut g, &r, UnitKind::GUARD, 9, p.offset(0., 4.));
    assert_eq!(road(&mut g, &r), 2);
    // Out of sight nobody counts, and what was seen fades.
    let (mut g, me, p) = scene();
    soldiers(&mut g, &r, HERO, 1, p.offset(0., r.colony.scout + 4.));
    forts(&mut g, me, B::WOOD, p.offset(0., r.colony.scout));
    assert_eq!(road(&mut g, &r), 0);
}

#[test]
fn a_camp_with_its_works_walks_every_road_to_the_end() {
    let (r, _) = setup();
    for (j, road) in r.rites.branches.iter().enumerate() {
        let (mut g, _) = rich(&r);
        for k in [B::FLESH, B::BONE, B::SOUL, B::FORBIDDEN, road.support, road.temple] {
            stand(&mut g, &r, k);
        }
        let lab = r.rites.disciplines[road.base as usize].lab;
        stand(&mut g, &r, lab);
        colony(&mut g).expansion.rites.steer(j);
        let mut said = vec![];
        for _ in 0..3 {
            orders(&mut g, &r);
            let c = colony(&mut g);
            assert_eq!(c.expansion.rites.road(), j);
            let w = *c.expansion.rites.latest().unwrap();
            said.push(w.task);
            g.s.step = w.end;
            let id = g.s.raider();
            let mut c = g.s.seats[id].colony.take().unwrap();
            c.goods = [650, 300, 160];
            if said.len() < 3 {
                g.expansion_step(&r, id, &mut c);
            }
            g.s.seats[id].colony = Some(c);
        }
        use super::expansion::rites::Task::*;
        assert_eq!(said, [Study(road.base), Study(road.rite), Brood(j)]);
    }
}

/// Lets the camp see to its temples at that step.
fn turn(g: &mut Sim, r: &Rules, step: u32) {
    g.s.step = step;
    let id = g.s.raider();
    let mut c = g.s.seats[id].colony.take().unwrap();
    g.expansion_step(r, id, &mut c);
    g.s.seats[id].colony = Some(c);
    g.near.rebuild(&g.s.units);
}
#[test]
fn soldiers_stand_by_the_temple_wait_with_him_and_march_along() {
    let (r, _) = setup();
    let (mut g, id) = rich(&r);
    g.s.difficulty = 1.6;
    let road = &r.rites.branches[0];
    colony(&mut g).expansion.rites.known = ALL.to_vec();
    let site = stand(&mut g, &r, road.temple);
    // Beside the hive, where its doorway is open.
    let p = g.s.base(id).map_or_else(|| g.s.sites.last().unwrap().p, |b| b.p);
    g.s.units.clear();
    let soldier = r.colony.recipe(road.support).unwrap().product;
    for i in 0..6 {
        let q = g.field.opening_if(p.along(i as f32, 14.), |p| g.field.dist[p.cell()] != u16::MAX).unwrap();
        g.s.spawn(&r, id, soldier, q, false);
    }
    g.s.spawn(&r, id, UnitKind::WALKER, p.along(1., 14.), false);
    g.s.waves[0].next = 900 * HZ;
    g.direct_horde(&r, id, Action::Brood { temple: site }).unwrap();
    orders(&mut g, &r);
    let guards = colony(&mut g).expansion.rites.guards(0).to_vec();
    let tier = r.horde_tier(1.6);
    assert_eq!(guards.len(), r.rites.guard.most.min(tier + 1));
    assert!(g.s.units.iter().filter(|u| guards.contains(&u.id)).all(|u| u.k == soldier));
    let w = *colony(&mut g).expansion.rites.latest().unwrap();
    turn(&mut g, &r, w.end);
    let boss = *g.s.units.last().unwrap();
    assert_eq!(boss.k, r.colony.recipe(road.temple).unwrap().product);
    assert_eq!(g.retinue_order(&r, &boss), Some(None));
    let wait = r.rites.guard.wait[tier] * HZ;
    turn(&mut g, &r, w.end + wait - 1);
    assert_eq!(g.retinue_order(&r, &boss), Some(None));
    turn(&mut g, &r, w.end + wait);
    assert_eq!(g.retinue_order(&r, &boss), None);
    let guards = colony(&mut g).expansion.rites.guards(0).to_vec();
    assert!(!guards.is_empty() && guards.len() <= r.rites.guard.march[tier]);
    // Near him they rest, from further off they walk to him, and others go their own way.
    let mut one = *g.s.units.iter().find(|u| u.id == guards[0]).unwrap();
    one.pos = boss.pos;
    assert_eq!(g.retinue_order(&r, &one), Some(None));
    let free = *g.s.units.iter().find(|u| u.k == soldier && !guards.contains(&u.id)).unwrap();
    assert_eq!(g.retinue_order(&r, &free), None);
    assert!(g.as_seat(id, |g| g.s.seats[id].colony.as_ref().unwrap().valid(&g.s, &r)));
}

#[test]
fn he_leaves_at_once_for_a_wave_and_when_his_temple_falls() {
    let (r, _) = setup();
    for (case, wait) in [(0, r.rites.guard.parade), (1, 0), (2, r.rites.guard.wait[r.horde_tier(1.)])] {
        let (mut g, id) = rich(&r);
        colony(&mut g).expansion.rites.known = ALL.to_vec();
        let site = stand(&mut g, &r, r.rites.branches[0].temple);
        g.direct_horde(&r, id, Action::Brood { temple: site }).unwrap();
        let end = colony(&mut g).expansion.rites.latest().unwrap().end;
        g.s.waves[0].next = end + if case == 0 { 12 * HZ } else { 900 * HZ };
        let mut left = None;
        for step in end..end + 60 * HZ {
            g.s.step = step;
            let mut c = g.s.seats[id].colony.take().unwrap();
            g.expansion_step(&r, id, &mut c);
            if case == 1 {
                c.expansion.rites.lost(g.s.sites.iter().find(|b| b.id == site).unwrap());
            }
            g.s.seats[id].colony = Some(c);
            let boss = *g.s.units.last().unwrap();
            if g.retinue_order(&r, &boss).is_none() {
                left = Some(step - end);
                break;
            }
        }
        let left = left.unwrap();
        assert!(left.abs_diff(wait * HZ) <= 1, "case {case}: {left}");
    }
}

/// The director builds, learns and raises a boss from its own purse, against a city that a commander defends.
#[test]
fn a_boss_grows_in_an_ordinary_match_and_all_of_it_replays() {
    use crate::seats::{Lobby, lobby::Town};
    let (r, _) = setup();
    let lobby = Lobby {
        key: 0,
        p: r.maps[0].home,
        level: r.levels[2].v,
        sky: 0,
        fog: true,
        waves: true,
        split: false,
        rivals: false,
        towns: vec![Town { team: 1, human: false, level: 3, color: [255, 100, 0], start: 0 }],
    };
    let mut g = Sim { data: "out/data".into(), ..Default::default() };
    let mode = lobby.assemble(&r).unwrap();
    g.enter_map(&r, mode, lobby.key, lobby.level, lobby.fog, lobby.sky).unwrap();
    let boss = |g: &Sim| g.s.units.iter().find(|u| r.temple_of(u.k).is_some() && u.alive()).copied();
    let mut half = String::new();
    while boss(&g).is_none() && g.s.end == 0 {
        g.step(&r);
        g.s.events.rows.clear();
        if g.s.step == 400 * HZ {
            half = g.save();
        }
    }
    let first = boss(&g).unwrap_or_else(|| panic!("no boss before {} s", g.s.step / HZ));
    println!("{} after {} s", r.keys.units[first.k.index()], g.s.step / HZ);
    assert!(g.s.step < 700 * HZ);
    // Sleepers lie all about the camp. He goes through them.
    let far = g.field.dist[first.pos.cell()];
    let came = (0..80 * HZ).any(|_| {
        g.step(&r);
        g.s.events.rows.clear();
        boss(&g).is_some_and(|u| g.field.dist[u.pos.cell()] < far / 2)
    });
    assert!(came && g.s.end == 0);
    let mut other = Sim { data: "out/data".into(), ..Default::default() };
    other.load(&r, &half).unwrap();
    while other.s.step < g.s.step && other.s.end == 0 {
        other.step(&r);
        other.s.events.rows.clear();
    }
    assert_eq!(digest::full(&other.s), digest::full(&g.s));
    other.replay(&r, &g.recording().unwrap(), |_| {}).unwrap();
    assert_eq!(digest::full(&other.s), digest::full(&g.s));
}

#[test]
fn an_endless_match_gets_its_altar_after_the_first_discipline_and_calls_the_king_while_it_studies() {
    let (mut r, _) = setup();
    r.preset.endless = true;
    let mut g = start(&r, 0, crate::waves::HELL);
    let id = g.s.raider();
    for k in [B::FLESH, B::BONE, B::SOUL, B::STITCH] {
        stand(&mut g, &r, k);
    }
    g.s.waves[0].number = g.s.wave_limit(&r);
    let next = |g: &mut Sim| {
        colony(g).goods = [600, 300, 160];
        g.as_seat(id, |g| g.growth(&r, 0))
    };
    let first = next(&mut g);
    assert!(!matches!(first, Some(Action::Grow { site: B::FORBIDDEN, .. })), "{}", first.is_some());
    assert!(matches!(first, Some(Action::Grow { site, .. }) if r.rites.disciplines.iter().any(|d| d.lab == site)));
    colony(&mut g).expansion.rites.known.push(ALL[0]);
    assert!(matches!(next(&mut g), Some(Action::Grow { site: B::FORBIDDEN, .. })));
    let altar = stand(&mut g, &r, B::FORBIDDEN);
    assert!(!matches!(next(&mut g), Some(Action::Grow { site: B::FORBIDDEN, .. })));
    // It teaches a rite and calls the dead king at the same time.
    stand(&mut g, &r, r.rites.disciplines[3].need);
    g.direct_horde(&r, id, Action::Study { lab: altar, kind: ALL[3] }).unwrap();
    assert!(colony(&mut g).busy(altar));
}
