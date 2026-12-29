//! Seal opening and host deployment tests.
use super::*;
use crate::tests::setup;
mod breeding;
mod campaign;
mod outcome;
fn field(r: &Rules, k: usize, level: f32) -> Sim {
    let mut g = Sim { data: "out/data".into(), ..Default::default() };
    g.expedition(r, k, r.maps[k].home, level, true, 0).unwrap();
    g.s.step = 100;
    g
}
#[test]
fn lairs_open_on_level_land_facing_the_city() {
    let (r, _) = setup();
    let mut total = 0;
    for k in 0..r.maps.len() {
        let mut g = field(&r, k, HELL);
        let seat = g.s.raider();

        let start = std::time::Instant::now();
        g.break_seal(&r, seat, false);
        let elapsed = start.elapsed();
        let lots = g.s.seal.lairs.iter().filter(|c| c.site != 0).count();
        eprintln!("map {k} width {} lairs {lots} in {elapsed:?}", g.s.width());
        total += lots;
        for (i, c) in g.s.seal.lairs.iter().enumerate() {
            if c.site == 0 {
                continue;
            }
            let front = c.front(&r, i, 1.);
            assert!(g.s.inside(front));
            assert!(front.dist2(g.city_of_seal()) < c.p.dist2(g.city_of_seal()));
            assert_eq!(g.field.cells[front.cell()], 0, "blocked map {k} door {i}");
            assert!(g.s.units.iter().all(|u| !u.alive() || g.field.cells[u.pos.cell()] != c.site));
            assert!(g.placement(&r, r.unsealed.seal.sites[i].site, c.p, false).is_err());
        }
        assert!(g.s.valid_chapter(&r));
        let data = g.save();
        g.load(&r, &data).unwrap();
    }
    assert_eq!(total, r.maps.len() * 5);
}

fn mark(g: &mut Sim, id: u32) -> &mut Body {
    g.s.units.iter_mut().find(|u| u.id == id).unwrap()
}
fn round_trip(g: &mut Sim, r: &Rules) {
    assert!(g.s.valid_chapter(r));
    assert!(g.s.war_valid(r));
    let save = g.save();
    g.load(r, &save).unwrap();
}
fn pair(g: &mut Sim, r: &Rules) -> [u32; 2] {
    let d = &r.unsealed.hell;
    let p = g.s.sites[0].p;
    g.s.waves[0].number = d.king_wave;
    g.s.enthrone(r, 0, false, p.offset(29., 1.));
    g.s.waves[0].number = d.waves;
    g.s.enthrone(r, 0, true, p.offset(30., 2.));
    [g.s.waves[0].throne.king, g.s.waves[0].throne.father]
}
#[test]
fn royal_pair_comes_once_on_nine_and_twelve_and_a_full_field_defers_the_father() {
    let (r, _) = setup();
    let mut g = field(&r, 0, HELL);
    let w = &mut g.s.waves[0];
    w.number = 9;
    w.king_at = g.s.step;
    g.wave_clock(&r);
    let king = g.s.waves[0].throne.king;
    assert_ne!(king, 0);
    assert_eq!(mark(&mut g, king).k, KING);
    g.s.waves[0].number = 12;
    g.s.waves[0].king_at = g.s.step;
    let len = g.s.units.len();
    g.s.units.resize(MAX_BODIES, Body::default());
    g.wave_clock(&r);
    assert_eq!(g.s.waves[0].throne.father, 0);
    g.s.units.truncate(len);
    g.s.step += 1;
    g.wave_clock(&r);
    let father = g.s.waves[0].throne.father;
    assert_ne!(father, 0);
    assert_eq!(mark(&mut g, father).hp, 25600.);
    assert_eq!(mark(&mut g, father).power, 1.8);
    mark(&mut g, father).hp = 12800.;
    g.near.rebuild(&g.s.units);
    g.sovereign_moves(&r);
    assert_eq!(mark(&mut g, father).power, 2.25);
    assert_eq!(mark(&mut g, father).growth, 0.);
    assert!(g.royal_entry(&r, 0));
    assert_eq!(g.s.waves[0].throne.father, father);
    round_trip(&mut g, &r);
}
#[test]
fn fathers_rewind_is_saved_and_payment_waits_for_dust() {
    let (r, _) = setup();
    let mut g = field(&r, 0, HELL);
    let [king, father] = pair(&mut g, &r);
    let owner = g.s.mode.viewer();
    mark(&mut g, king).hp = 0.;
    let b = mark(&mut g, father);
    b.hp = 0.;
    b.credit = Some(owner);
    let t = g.s.step;
    g.losses(&r);
    assert_eq!(g.s.seal.kneels, father);
    assert_eq!(mark(&mut g, father).age, 1);
    assert!(g.s.looming(&r));
    assert_eq!(g.s.end, 0);
    let before = g.s.seats[owner].kills;
    round_trip(&mut g, &r);
    for delay in 1..=6 * HZ {
        g.s.step = t + delay;
        g.losses(&r);
        if delay < 3 * HZ {
            assert_eq!(g.s.seal.freed, 0);
        } else {
            assert_eq!(g.s.seal.freed, t + 3 * HZ);
            assert_eq!(g.s.journey.rewound, t + 3 * HZ);
        }
        if delay < 6 * HZ {
            assert_eq!(g.s.seats[owner].kills, before);
        }
        if delay == 4 * HZ {
            round_trip(&mut g, &r);
        }
    }
    assert_eq!(g.s.seal.kneels, 0);
    assert_eq!(g.s.seats[owner].kills, before + 1);
    assert_eq!(g.s.seal.lairs.len(), 5);
    assert!(g.s.seal.by_father && g.s.last_chapter(&r));
    g.chapter_step(&r);
    assert_eq!(g.s.seal.lairs.iter().filter(|c| c.due == g.s.step + 90 * HZ).count(), 1);
    round_trip(&mut g, &r);
}
#[test]
fn an_unstarted_horde_is_preserved_when_the_hive_goes_down() {
    let (r, _) = setup();
    let mut g = field(&r, 0, HELL);
    let i = g.s.sites.iter().position(|b| b.k == Building::HIVE).unwrap();
    let at = g.s.sites[i].p;
    g.s.sites[i].hp = 0.;
    g.losses(&r);
    let w = &g.s.waves[0];
    assert_eq!(w.number, 12);
    assert!(w.throne.ruin.is_some());
    let count = w.count;
    let ids = [w.throne.king, w.throne.father];
    assert_ne!(ids[0], ids[1]);
    for id in ids {
        assert!(mark(&mut g, id).pos.dist2(at) < 16.);
    }
    round_trip(&mut g, &r);
    let before = g.s.units.len();
    for _ in 0..HZ * 90 {
        if g.s.waves[0].throne.ruin.is_none() {
            break;
        }
        g.s.step += 1;
        g.wave_clock(&r);
    }
    assert!(g.s.waves[0].throne.ruin.is_none());
    assert_eq!(g.s.units.len(), before + count as usize);
    let witch = &r.legion.crowd.witch;
    for n in 1..=r.unsealed.hell.waves {
        let number = g.s.units[before..].iter().filter(|u| u.k == witch.unit && u.growth == (n - 1) as f32).count();
        assert_eq!(number as u32, g.witches(&r, n));
    }
    assert_eq!(g.s.units.iter().filter(|u| u.k == KING || u.k == r.unsealed.hell.father).count(), 2);
    assert!(g.s.units.iter().any(|u| u.growth == 11.));
}

fn awaken(g: &mut Sim, r: &Rules) {
    g.s.seal.knelt = g.s.step - r.unsealed.rewind.opens * HZ;
    g.s.journey.rewound = g.s.step;
    g.break_seal(r, g.s.raider(), true);
}
fn one(g: &mut Sim, r: &Rules, k: usize) {
    let c = &mut g.s.seal.lairs[k];
    c.start = 1;
    c.due = g.s.step;
    c.share = 1.;
    g.s.seal.gift = true;
    g.open_cradle(r, k);
}
#[test]
fn host_marches_from_real_doors_to_a_defended_keep() {
    let (r, _) = setup();
    for k in [0, r.maps.iter().position(|m| m.n == 144).unwrap()] {
        let mut g = field(&r, k, HELL);
        awaken(&mut g, &r);
        let city = muster_host(&mut g, &r);
        let mut near = [f32::MAX; 5];
        for t in 1..=HZ * 240 {
            g.step(&r);
            for a in &g.s.war.actors {
                let i = war::slot(a.form);
                near[i] = near[i].min(math::sqrt(a.last.dist2(city)));
            }
            if t == HZ * 6 {
                round_trip(&mut g, &r);
            }
            if g.s.end != 0 || g.s.war.strikes.iter().all(|&n| n > 0) {
                break;
            }
        }
        eprintln!(
            "{} {} closest {near:?}, end {}, step {}, storm {}, strikes {:?}",
            r.maps[k].id,
            g.s.width(),
            g.s.end,
            g.s.step,
            g.s.seal.storms,
            g.s.war.strikes
        );
        assert_ne!(g.s.seal.storms, 0);
        assert!(near.iter().any(|&d| d < 20.));
        for a in &g.s.war.actors {
            eprintln!(
                "form {} pos {:?} mark {} clip {} target {:?} goes {}",
                a.form,
                a.last,
                a.mark,
                a.clip,
                a.target,
                g.s.seal.lairs[war::slot(a.form)].goes
            );
        }
        assert!(g.s.war.strikes.iter().all(|v| *v > 0));
    }
}
fn muster_host(g: &mut Sim, r: &Rules) -> P {
    let city = g.city_of_seal();
    g.s.sites.iter_mut().find(|b| b.k == CC).unwrap().hp = 10_000_000.;
    for k in 0..5 {
        one(g, r, k)
    }
    assert_eq!(g.s.war.actors.len(), 5);
    for c in &g.s.seal.lairs {
        assert_eq!(c.guards.len(), 14);
        assert_eq!(c.born, 100);
    }
    g.war_host(r);
    assert_eq!(g.s.seal.called, 100);
    for lane in 0..4 {
        assert!(g.s.seal.lairs.iter().filter(|c| c.lane == Some(lane)).count() <= 2);
    }
    round_trip(g, r);
    city
}
