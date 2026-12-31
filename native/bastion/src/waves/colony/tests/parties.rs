//! Orders, reinforcement limits and workshop attack timing.
use super::*;
#[test]
fn saving_a_fake_director_queue_cannot_spawn_a_hero_or_corrupt_the_loaded_game() {
    let (r, _) = setup();
    let mut g = start(&r, 0, 1.);
    let id = g.s.raider();
    let original = g.save();
    let untouched = digest::full(&g.s);
    for k in 0..5 {
        let mut forged = start(&r, 0, 1.);
        let c = forged.s.seats[id].colony.as_mut().unwrap();
        match k {
            0 => c.hatch.push(Hatch { door: c.rot[0].owner, at: 2, kind: HERO, batch: 2 }),
            1 => c.remainder[2] = 100,
            2 => c.planned = Some(4),
            3 => c.rot[0].lost = 99,
            _ => forged.s.sites[0].repair = Some(-1.),
        }
        assert!(g.load(&r, &forged.save()).is_err());
        assert_eq!(digest::full(&g.s), untouched);
        assert_eq!(g.save(), original);
    }
}

#[test]
fn a_paid_party_leaves_the_nest_and_marches_without_a_wave() {
    let (mut r, _) = setup();
    r.preset.first_wave = 900;
    let mut g = start(&r, 0, 1.);
    let id = g.s.raider();
    let next = g.s.next_id;
    let c = g.s.seats[id].colony.as_mut().unwrap();
    c.goods[0] = 1000;
    g.direct_horde(&r, id, Action::Raid { final_push: false }).unwrap();
    let c = g.s.seats[id].colony.as_ref().unwrap();
    assert_eq!(c.raids, 1);
    assert_eq!(c.goods[0] + c.spent, 1000);
    assert!(!c.hatch.is_empty());
    let mut initial = vec![];
    for _ in 0..HZ * 30 {
        g.step(&r);
        g.s.events.rows.clear();
        for u in g.s.units.iter().filter(|u| u.seat == id && u.id > next && u.alive()) {
            if !initial.iter().any(|&(k, _)| k == u.id) {
                initial.push((u.id, g.field.dist[u.pos.cell()]))
            }
        }
    }
    assert_eq!(g.s.phase().number, 0);
    assert!(
        g.s.units
            .iter()
            .any(|u| initial.iter().any(|&(k, d)| k == u.id && g.field.dist[u.pos.cell()].saturating_add(6) < d))
    );
}

#[test]
fn loss_of_the_last_hive_lets_soil_recede_and_removes_its_blessing() {
    let (r, _) = setup();
    let mut g = start(&r, 0, 1.);
    let id = g.s.raider();
    for b in g.s.sites.iter_mut().filter(|b| b.seat == id && nest(b.k)) {
        b.hp = 0.
    }
    g.step(&r);
    let c = g.s.seats[id].colony.as_ref().unwrap();
    assert!(c.fallen && !c.rot.is_empty());
    let end = g.s.step + ticks(r.colony.rot.recede) + HZ * r.colony.rot.tick;
    g.s.step = end - end % (HZ * r.colony.rot.tick);
    g.colony_step(&r);
    let c = g.s.seats[id].colony.as_ref().unwrap();
    assert!(c.rot.is_empty());
    assert!(g.s.units.iter().filter(|u| u.seat == id).all(|u| u.totem.is_none() && !u.asleep));
}

#[test]
fn workshop_strikes_lock_the_contact_point_and_restore_between_hits() {
    let (r, _) = setup();
    for (k, first) in [(UnitKind::STITCHED, 17), (UnitKind::HOUND, 12)] {
        let (mut g, i, q) = workshop_line(&r, k);
        let mut caster = g.s.units[i];
        caster.swing = g.s.step;
        caster.victim = g.s.units[i + 1].id;
        let victim = caster.victim;
        let hp = g.s.units[i + 1].hp;
        assert!(g.legion_start(&r, &mut caster, q));
        g.s.units[i] = caster;
        let tick = |g: &mut Sim| {
            let mut caster = g.s.units[i];
            g.s.step += 1;
            assert!(g.legion_advance(&r, &mut caster));
            g.s.units[i] = caster;
        };
        for _ in 1..first {
            tick(&mut g)
        }
        assert_eq!(g.s.units[i + 1].hp, hp);
        assert!(g.s.legion_pose(&r, &g.s.units[i]).unwrap().0 >= 80.);
        tick(&mut g);
        let after = g.s.units[i + 1].hp;
        assert!(after < hp);
        assert_eq!(g.s.units[i + 2].hp, after);
        assert_eq!(g.s.units[i + 3].hp, hp);
        if k == UnitKind::STITCHED {
            check_second_hit(&mut g, &r, (i, q), victim, first, after, tick);
        } else {
            assert_eq!(g.s.units[i + 1].stun, first + 18);
            assert_eq!(g.s.units[i + 3].stun, 0);
        }
        while g.s.units[i].windup > 0 {
            tick(&mut g)
        }
        let mut next = g.s.units[i];
        assert!(g.legion_start(&r, &mut next, q));
        assert!(g.s.legion_pose(&r, &next).unwrap().0 < 40.);
        g.s.step = 7 * HZ;
        assert!(g.legion_start(&r, &mut next, q));
        assert_eq!(g.s.legion_pose(&r, &next).unwrap().0, 80.);
    }
}
fn check_second_hit(
    g: &mut Sim,
    r: &Rules,
    (i, q): (usize, P),
    victim: u32,
    first: u32,
    after: f32,
    tick: impl Fn(&mut Sim),
) {
    let me = g.s.acting;
    assert_eq!(g.s.seats[me].rended[&victim], (first + 5 * HZ, 3.));
    g.s.units[i + 2].pos = q.offset(0., 3.);
    let save = g.save();
    for _ in first..26 {
        tick(g)
    }
    assert!(g.s.units[i + 1].hp < after);
    assert_eq!(g.s.units[i + 2].hp, after);
    assert_eq!(g.s.seats[me].rended[&victim], (26 + 5 * HZ, 6.));
    let result = digest::full(&g.s);
    g.load(r, &save).unwrap();
    for _ in first..26 {
        tick(g)
    }
    assert_eq!(digest::full(&g.s), result);
}
fn workshop_line(r: &Rules, k: UnitKind) -> (Sim, usize, P) {
    let mut g = start(r, 0, 1.);
    let id = g.s.raider();
    let me = g.s.acting;
    let q = g.s.base(me).unwrap().p.offset(8., 0.);
    let i = g.s.units.len();
    g.s.spawn(r, id, k, q.offset(-1., 0.), false);
    g.s.spawn(r, me, UnitKind::GUARD, q, false);
    g.s.spawn(r, me, UnitKind::GUARD, q.offset(0., 2.24), false);
    g.s.spawn(r, me, UnitKind::GUARD, q.offset(0., 2.26), false);
    (g, i, q)
}

#[test]
fn guards_arrive_only_after_a_hit_and_count_active_or_already_paid_defenders() {
    let (r, _) = setup();
    let mut g = start(&r, 0, 1.);
    let id = g.s.raider();
    let me = g.s.acting;
    let h = g.s.sites.iter().position(|b| b.seat == id && b.k == B::HIVE).unwrap();
    let home = g.s.sites[h].id;
    let p = g.s.sites[h].p;
    // Neutral terrain and weather cannot hide the attacker in this budget test.
    g.s.seats[id].eyes = Default::default();
    g.s.step = HZ;
    g.s.units.retain(|u| u.seat != id);
    g.s.spawn(&r, id, UnitKind::RUNNER, p.offset(4., 0.), true);
    g.s.spawn(&r, id, UnitKind::WALKER, p.offset(0., 19.), false);
    g.s.spawn(&r, me, UnitKind::RANGER, p.offset(0., 23.), false);
    g.s.seats[id].colony.as_mut().unwrap().goods[0] = 100;
    g.nest_guards(&r, id);
    assert!(g.s.seats[id].colony.as_ref().unwrap().hatch.is_empty());
    assert!(g.direct_horde(&r, id, Action::Guard { home }).is_err());
    g.s.sites[h].hit = HZ;
    g.nest_guards(&r, id);
    g.nest_guards(&r, id);
    let c = g.s.seats[id].colony.as_ref().unwrap();
    assert_eq!(c.hatch.len(), 2);
    assert_eq!(c.hatch[0].at, HZ);
    assert_eq!(c.hatch[1].at, HZ + 6);
    assert_eq!(c.spent + c.goods[0], 100);
    assert!(c.hatch.iter().all(|job| job.door == home));
    g.s.spawn(&r, me, UnitKind::RANGER, p.offset(1., 23.), false);
    g.s.step += 8 * HZ;
    g.nest_guards(&r, id);
    assert_eq!(g.s.seats[id].colony.as_ref().unwrap().hatch.len(), 2);
}

#[test]
fn a_house_and_a_soldier_pay_only_the_killing_director_once() {
    let (r, _) = setup();
    let mut g = start(&r, 0, 1.);
    let id = g.s.raider();
    let me = g.s.acting;
    g.s.seats[id].colony.as_mut().unwrap().goods[0] = 0;
    let home = g.s.base(me).unwrap().p;
    let house = g.s.next();
    g.s.sites.push(Site {
        id: house,
        k: Building::HOUSE,
        seat: me,
        hp: 1.,
        p: home.offset(6., 2.),
        ..Default::default()
    });
    let mut attacker = Body {
        seat: id,
        k: UnitKind::WALKER,
        pos: home.offset(4., 2.),
        hp: 10.,
        victim: house,
        target_site: true,
        ..Default::default()
    };
    g.s.step = HZ;
    g.blow(&r, &mut attacker);
    g.blow(&r, &mut attacker);
    assert_eq!(g.s.seats[id].colony.as_ref().unwrap().goods[0], 30);
    g.s.spawn(&r, me, UnitKind::GUARD, attacker.pos.offset(0., 1.), false);
    let target = g.s.units.last_mut().unwrap();
    target.hp = 1.;
    attacker.target_site = false;
    attacker.victim = target.id;
    g.near.rebuild(&g.s.units);
    g.blow(&r, &mut attacker);
    g.blow(&r, &mut attacker);
    assert_eq!(g.s.seats[id].colony.as_ref().unwrap().goods[0], 30 + 6 * r.units[UnitKind::GUARD].pop);
    g.s.feed(&r, id, id, 50);
    assert_eq!(g.s.seats[id].colony.as_ref().unwrap().goods[0], 30 + 6 * r.units[UnitKind::GUARD].pop);
}
#[test]
fn rival_hunters_cannot_fixate_on_a_guard_behind_a_nest() {
    let (r, mut g) = setup();
    use crate::seats::{Lobby, lobby::Town};
    let lobby = Lobby {
        key: 0,
        p: r.maps[0].home,
        level: 1.,
        sky: 0,
        fog: true,
        waves: true,
        split: true,
        rivals: true,
        towns: vec![Town { team: 1, human: true, level: 3, color: [255, 100, 0], start: 0 }],
    };
    lobby.open(&mut g, &r).unwrap();
    let a = g.s.mode.waves[0].seat;
    let b = g.s.mode.waves[1].seat;
    let p = g.s.base(g.s.acting).unwrap().p.offset(7., 5.);
    g.s.units.clear();
    g.s.spawn(&r, a, UnitKind::WALKER, p, false);
    g.s.spawn(&r, b, UnitKind::WALKER, p.offset(4., 0.), false);
    g.near.rebuild(&g.s.units);
    g.near.survey(&r, &g.s.units, g.s.step);
    for dx in 0..=4 {
        g.field.cells[p.offset(dx as f32, 0.).cell()] = 0;
    }
    assert_eq!(g.hunt_target(&r, a, p), g.s.units[1].id);
    let hive = g.s.sites.iter().find(|s| s.k == B::HIVE && s.seat == b).unwrap();
    g.field.cells[p.offset(2., 0.).cell()] = hive.id;
    assert_eq!(g.hunt_target(&r, a, p), 0);
}

#[test]
fn camp_mothers_alone_reproduce_the_visual_branch_campaign() {
    use crate::traces::Scene;
    let (mut r, _) = setup();
    r.preset.horde = Horde::Off;
    let current = Scene::Campaign.trace(&r);
    println!("New settlement-free values {current:x?}");
    assert_eq!(current, [0x1f716d5566e74ca7, 0xa878fc9748ec1743, 0x37dcf0c1704dd0d8, 0x9aadb6f6418f8a9c]);
    r.preset.wood_per_tree = 60;
    r.climate.fire.spread = 0.05;
    r.build.heat_rate = 0.1;
    r.climate.ember.odds = 0.15;
    assert_eq!(
        Scene::Campaign.trace(&r),
        [0xa9178908c48ceeb, 0xb053b373c28dcb37, 0xa64771a34f7fb624, 0x23131e1f1bbccc38]
    );
}
