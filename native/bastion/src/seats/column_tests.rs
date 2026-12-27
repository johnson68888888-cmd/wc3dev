use super::{lobby_tests::lobby, *};
use crate::{digest::full, game::Sim, tests::setup};

#[test]
fn both_approaches_route_to_every_city_across_the_nine_battlefields() {
    let (r, mut g) = setup();
    let mut total = 0;
    for (key, b) in r.maps.iter().enumerate() {
        for n in [3, b.starts.len()] {
            let mut l = lobby(&r, key, n, false, true);
            l.split = true;
            l.open(&mut g, &r).unwrap();
            assert_eq!(g.s.mode.seats.len(), n + 3);
            let waves = &g.s.mode.waves;
            assert!(g.s.teams.friendly(waves[0].seat, waves[1].seat));
            for i in 0..2 {
                g.s.waves[i].direction = g.s.mode.waves[i].approach.direction.side().unwrap();
                let mut seen = vec![0; n];
                for _ in 0..6 * n {
                    g.arrive(&r, i, Some(UnitKind::WALKER));
                    let mut p = g.s.units.last().unwrap().pos;
                    let dest = g.field.destinations[p.cell()];
                    seen[dest.index()] += 1;
                    assert!(g.field.free(p));
                    while g.field.dist[p.cell()] > 1 {
                        p = g.field.next_open(p).expect("path towards a besieged city");
                        assert_eq!(g.field.destinations[p.cell()], dest)
                    }
                    total += 1;
                }
                assert_eq!(seen, vec![6; n], "{} {i}", b.id);
            }
        }
    }
    println!("directed approaches={total}");
}

#[test]
fn staggered_attacks_restore_and_replay_while_the_other_army_is_still_waiting() {
    let (r, mut g) = setup();
    let mut l = lobby(&r, 0, 3, false, true);
    l.split = true;
    l.rivals = true;
    l.open(&mut g, &r).unwrap();
    let mut cmp = Sim::default();
    let [a, b] = std::array::from_fn(|i| g.s.mode.waves[i].seat);
    assert!(g.s.teams.hostile(a, b));
    g.command(&r, r#"{"op":"skip"}"#).unwrap();
    assert_eq!(g.s.waves[1].next - g.s.phase().next, 15 * HZ);
    for _ in 0..10 * HZ {
        g.step(&r)
    }
    assert_eq!([g.s.phase().number, g.s.waves[1].number], [1, 0]);
    assert!(g.expedite(&r).is_err());
    cmp.load(&r, &g.save()).unwrap();
    for _ in 0..20 * HZ {
        g.step(&r);
        cmp.step(&r)
    }
    assert_eq!(full(&g.s), full(&cmp.s));
    assert_eq!(g.s.waves[1].number, 1);
    assert_eq!(g.s.waves[1].start - g.s.waves[0].start, 15 * HZ);
    assert_eq!(g.s.waves[1].count, g.s.waves[0].count);
    cmp.replay(&r, &g.recording().unwrap(), |_| {}).unwrap();
    assert_eq!(full(&g.s), full(&cmp.s));
}

#[test]
fn surviving_allies_share_incoming_waves_and_both_directors_must_finish() {
    let (r, mut g) = setup();
    let mut l = lobby(&r, 0, 3, false, true);
    l.split = true;
    l.open(&mut g, &r).unwrap();
    let id = g.s.acting;
    let t = g.s.phase().next;
    g.s.step = t;
    g.wave_clock(&r);
    let first = g.s.phase().count;
    g.s.sites.iter_mut().find(|b| b.seat == id && b.k == CC).unwrap().hp = 0.;
    g.losses(&r);
    assert!(g.s.watching());
    g.field.rebuild(&g.s, &r);
    g.s.step = g.s.waves[1].next;
    g.wave_clock(&r);
    assert!(first > g.s.waves[1].count);
    for i in 0..2 {
        for _ in 0..20 {
            g.arrive(&r, i, None);
            let p = g.s.units.last().unwrap().pos;
            assert_ne!(g.field.destinations[p.cell()], id);
        }
        let targets = &g.s.waves[i].targets;
        assert!(targets[1].abs_diff(targets[2]) <= 1);
    }
    g.s.units.retain(|u| u.seat.in_set(g.s.teams.bases));
    let last = Wave { number: r.waves, ..Default::default() };
    g.s.waves[0] = last.clone();
    g.losses(&r);
    assert_eq!(g.s.end, 0);
    g.s.waves[1] = last;
    g.losses(&r);
    assert_eq!(g.s.end, 1);
}

#[test]
fn invalid_column_tables_and_damaged_clock_counts_are_rejected() {
    let (r, mut g) = setup();
    let mut l = lobby(&r, 0, 3, true, true);
    l.rivals = true;
    assert!(l.assemble(&r).is_err());
    l.split = true;
    let mut m = l.assemble(&r).unwrap();
    m.waves[0] = m.waves[1];
    assert!(m.validate().is_err());
    let mut m = l.assemble(&r).unwrap();
    m.waves[1].approach.scale = 0.;
    assert!(m.validate().is_err());
    l.open(&mut g, &r).unwrap();
    g.s.waves.pop();
    assert!(Sim::default().load(&r, &g.save()).is_err());
}
