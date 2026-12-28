use super::*;
use crate::{digest, orders::Order, tests::setup};

fn start(r: &Rules, k: usize, d: f32) -> Sim {
    let mut g = Sim { data: "out/data".into(), ..Default::default() };
    g.expedition(r, k, r.maps[k].home, d, true, 0).unwrap();
    g
}

#[test]
fn directors_have_connected_dens_on_every_expedition() {
    use crate::seats::{Lobby, lobby::Town};
    let (r, _) = setup();
    for key in 0..r.maps.len() {
        for split in [false, true] {
            let mut g = Sim { data: "out/data".into(), ..Default::default() };
            let lobby = Lobby {
                key,
                p: r.maps[key].home,
                level: 1.,
                sky: 0,
                fog: true,
                waves: true,
                split,
                rivals: false,
                towns: vec![Town { team: 1, human: true, level: 3, color: [255, 100, 0], start: 0 }],
            };
            lobby.open(&mut g, &r).unwrap();
            let s = &g.s;
            for src in &s.mode.waves {
                let seat = src.seat;
                let sites = s.sites.iter().filter(|b| b.seat == seat && nest(b.k)).collect::<Vec<_>>();
                println!("map={key} split={split} owner={seat:?} nests={}", sites.len());
                assert!(s.seats[seat].colony.as_ref().unwrap().full);
                assert_eq!(sites.iter().filter(|b| b.k == B::HIVE).count(), 1);
                assert!(sites.len() <= r.colony.nests.start + 1);
                for b in sites {
                    assert!(g.field.opening_if(b.p, |p| g.field.dist[p.cell()] < u16::MAX).is_some());
                    assert!(
                        s.sites
                            .iter()
                            .filter(|a| a.k == CC)
                            .all(|a| a.p.dist2(b.p) >= math::square(r.colony.nests.spacing))
                    );
                }
            }
        }
    }
}

#[test]
fn defense_builds_and_pays_for_a_raid_outside_the_regular_wave_and_replays() {
    let (r, _) = setup();
    let mut g = start(&r, 0, 1.);
    let id = g.s.raider();
    let a = g.s.acting;
    assert_eq!(g.s.seats[id].colony.as_ref().unwrap().goods, [120, 25, 0]);
    assert!(g.submit(&r, a, Order::Infest { cmd: Action::Raid { final_push: true } }).is_err());
    assert!(g.submit(&r, id, Order::Infest { cmd: Action::Plan }).is_err());
    assert!(g.submit(&r, a, Order::Build { k: B::NEST, p: r.maps[0].home.offset(10., 0.), vertical: false }).is_err());
    assert!(g.history.orders.is_empty());
    while g.s.step + HZ * r.wave.warn_before < g.s.phase().next {
        g.step(&r);
        g.s.events.rows.clear();
        assert_eq!(g.s.end, 0);
    }
    let c = g.s.seats[id].colony.as_ref().unwrap();
    println!(
        "RAID built={} orders={} sent={} paid={} queued={} wallet={:?}",
        c.built,
        c.raids,
        c.sent,
        c.spent,
        c.hatch.len(),
        c.goods
    );
    assert!(c.built >= 2 && c.spent > 0);
    assert!(g.s.sites.iter().any(|b| b.seat == id && b.ready() && b.k == B::FLESH));
    assert_eq!(g.s.phase().number, 0);
    assert!(c.raids > 0 && !c.hatch.is_empty());
    let save = g.save();
    let mut restored = Sim { data: "out/data".into(), ..Default::default() };
    restored.load(&r, &save).unwrap();
    for _ in 0..HZ * r.wave.warn_before {
        g.step(&r);
        restored.step(&r);
        g.s.events.rows.clear();
        restored.s.events.rows.clear();
        if g.s.step.is_multiple_of(100) {
            assert_eq!(digest::full(&g.s), digest::full(&restored.s))
        }
    }
    assert!(g.s.seats[id].colony.as_ref().unwrap().sent > 0);
    assert_eq!(digest::full(&g.s), digest::full(&restored.s));
    restored.replay(&r, &g.recording().unwrap(), |_| {}).unwrap();
    assert_eq!(digest::full(&g.s), digest::full(&restored.s));
}
#[test]
fn fixed_waves_and_commander_have_no_economy() {
    let (mut r, _) = setup();
    for horde in [Horde::Off, Horde::Commander] {
        r.preset.horde = horde;
        let mut g = start(&r, 0, 1.);
        let id = g.s.raider();
        assert!(g.s.sites.iter().all(|b| b.seat != id));
        assert_eq!(g.s.seats[id].colony.is_some(), horde == Horde::Commander);
        g.s.step = g.s.phase().next - HZ * r.wave.warn_before;
        g.colony_step(&r);
        if let Some(c) = &g.s.seats[id].colony {
            assert!(!c.full && c.planned.is_some() && c.hatch.is_empty());
            assert_eq!(c.goods, [0; 3]);
        }
    }
}

#[test]
fn a_fallen_hive_releases_its_king_and_the_last_nest_cannot_win_before_his_death() {
    let (r, _) = setup();
    let mut g = start(&r, 0, 1.);
    let id = g.s.raider();
    for b in g.s.sites.iter_mut().filter(|b| b.seat == id && nest(b.k)) {
        b.hp = 0.
    }
    g.step(&r);
    assert!(g.s.seats[id].colony.as_ref().unwrap().fallen);
    assert_eq!(g.s.end, 0);
    let king = g.s.units.iter_mut().find(|u| u.seat == id && u.k == KING).unwrap();
    king.hp = 0.;
    g.step(&r);
    assert_eq!(g.s.end, 1);
}

#[test]
fn fire_cancels_rot_and_a_totem_protects_only_its_own_troops() {
    let (r, _) = setup();
    let mut g = start(&r, 0, 1.);
    let id = g.s.raider();
    let mut c = g.s.seats[id].colony.take().unwrap();
    let p = c.rot[0].p;
    let key = g.s.next();
    g.s.sites.push(Site { seat: id, id: key, p: p.offset(8., 0.), hp: 700., k: B::TOTEM, ..Default::default() });
    g.s.spawn(&r, id, UnitKind::RUNNER, p, false);
    let j = g.s.units.len() - 1;
    let hp = g.s.units[j].max;
    g.s.units[j].hp = hp / 2.;
    g.rot_step(&r, id, &mut c);
    assert!((g.s.units[j].hp - hp * 0.52).abs() < 0.01);
    assert_eq!(g.s.units[j].totem, Some(0.15));
    g.s.land.sterile.insert(p.cell(), HZ * 10);
    g.rot_step(&r, id, &mut c);
    assert_eq!(g.s.units[j].totem, None);
    assert!((g.s.units[j].hp - hp * 0.52).abs() < 0.01)
}

// The later samples also carry the solid dressing of the domains and blows that reach to the body.
#[test]
fn fixed_waves_keep_the_pre_colony_expedition_hashes() {
    use crate::traces::Scene;
    let (mut r, _) = setup();
    // Isolate the settlement rules from the move set added for the three camp mothers.
    r.legion.kin.retain(|kin| kin.also.is_empty());
    assert_eq!(
        Scene::Campaign.trace(&r),
        [0x6a590a0f46ecd5fb, 0xbb715ffa2327bd92, 0x776ca06b4a557b9c, 0xe2da87a6908f8d31]
    );
    let colony_mode = r.preset.horde;
    r.preset.horde = Horde::Off;
    for (scene, want) in [
        (Scene::Campaign, [0x1f716d5566e74ca7, 0xf3c57c71a030b154, 0x110e996b26753277, 0x29f03052c5aea755]),
        (Scene::Plains, [0x13afdcec024de395, 0xde02db8b34870bbf, 0xe815cd7f1a612b12, 0x1aabcacc15282da5]),
    ] {
        let got = scene.trace(&r);
        println!("Fixed {scene:?} {got:x?}");
        assert_eq!(got, want)
    }
    r.preset.wood_per_tree = 60;
    r.climate.fire.spread = 0.05;
    r.build.heat_rate = 0.1;
    r.climate.ember.odds = 0.15;
    r.preset.horde = colony_mode;
    assert_eq!(
        Scene::Campaign.trace(&r),
        [0x169b1b440c3c3aaf, 0x253eeb47f094f4ce, 0xb8f048678306b8e8, 0xba5c5f653b16e675]
    );
    r.preset.horde = Horde::Off;
    assert_eq!(
        Scene::Campaign.trace(&r),
        [0xa9178908c48ceeb, 0x82ff76f73b04ab30, 0x3f05cdcda0f15e7b, 0xfa952e358b75d201]
    );
    assert_eq!(
        Scene::Plains.trace(&r),
        [0xfe1bba2413232769, 0x442e75825743a70b, 0x9cb475ac277ce22e, 0x86ded3ad6957f539]
    );
}

#[test]
fn only_awake_scouts_can_report_a_hidden_building_and_the_report_expires() {
    let (r, _) = setup();
    let mut g = start(&r, 0, 1.);
    let id = g.s.raider();
    let home = g.s.base(g.s.acting).unwrap().clone();
    let mut c = g.s.seats[id].colony.take().unwrap();
    let observe = |g: &mut Sim, c: &mut Colony| g.as_seat(id, |g| g.observe_horde(&r, 0, c));
    g.s.spawn(&r, id, UnitKind::RUNNER, home.p.offset(r.colony.scout - 0.5, 0.), true);
    observe(&mut g, &mut c);
    assert!(c.reports.is_empty());
    g.s.units.last_mut().unwrap().asleep = false;
    observe(&mut g, &mut c);
    assert!(c.reports.iter().any(|b| b.id == home.id));
    g.s.units.last_mut().unwrap().pos = home.p.offset(r.colony.scout + 0.1, 0.);
    g.s.step = r.colony.intel * HZ;
    observe(&mut g, &mut c);
    assert!(c.reports.iter().any(|b| b.id == home.id));
    g.s.step += 1;
    observe(&mut g, &mut c);
    assert!(c.reports.is_empty());
}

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
        let mut g = start(&r, 0, 1.);
        let id = g.s.raider();
        let me = g.s.acting;
        let q = g.s.base(me).unwrap().p.offset(8., 0.);
        let i = g.s.units.len();
        g.s.spawn(&r, id, k, q.offset(-1., 0.), false);
        g.s.spawn(&r, me, UnitKind::GUARD, q, false);
        g.s.spawn(&r, me, UnitKind::GUARD, q.offset(0., 2.24), false);
        g.s.spawn(&r, me, UnitKind::GUARD, q.offset(0., 2.26), false);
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
            assert_eq!(g.s.seats[me].rended[&victim], (first + 5 * HZ, 3.));
            g.s.units[i + 2].pos = q.offset(0., 3.);
            let save = g.save();
            for _ in first..26 {
                tick(&mut g)
            }
            assert!(g.s.units[i + 1].hp < after);
            assert_eq!(g.s.units[i + 2].hp, after);
            assert_eq!(g.s.seats[me].rended[&victim], (26 + 5 * HZ, 6.));
            let result = digest::full(&g.s);
            g.load(&r, &save).unwrap();
            for _ in first..26 {
                tick(&mut g)
            }
            assert_eq!(digest::full(&g.s), result);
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
