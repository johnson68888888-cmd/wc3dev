//! Colony openings, economy, assaults and campaign checkpoints.
mod camp;
mod levy;
mod muster;
mod parties;
mod rites;
mod roads;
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
        [0x6a590a0f46ecd5fb, 0xbb715ffa2327bd92, 0x776ca06b4a557b9c, 0x6587dfd937398386]
    );
    let colony_mode = r.preset.horde;
    r.preset.horde = Horde::Off;
    for (scene, want) in [
        (Scene::Campaign, [0x1f716d5566e74ca7, 0xf3c57c71a030b154, 0x110e996b26753277, 0x29f03052c5aea755]),
        (Scene::Plains, [0x13afdcec024de395, 0xde02db8b34870bbf, 0xe815cd7f1a612b12, 0x38fee0ae3ab5b40]),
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
        [0x169b1b440c3c3aaf, 0x253eeb47f094f4ce, 0xb8f048678306b8e8, 0xd5103e4a8197eb22]
    );
    r.preset.horde = Horde::Off;
    assert_eq!(
        Scene::Campaign.trace(&r),
        [0xa9178908c48ceeb, 0x82ff76f73b04ab30, 0x3f05cdcda0f15e7b, 0xfa952e358b75d201]
    );
    assert_eq!(
        Scene::Plains.trace(&r),
        [0xfe1bba2413232769, 0x442e75825743a70b, 0x9cb475ac277ce22e, 0x1c58e00b9ba30764]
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
