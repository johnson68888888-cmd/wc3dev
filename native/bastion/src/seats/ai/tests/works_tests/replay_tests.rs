//! Recompute the construction calendar from a live expedition and from its command tape.
use super::*;

#[test]
fn a_tower_under_construction_survives_load_and_replay() {
    let (mut r, _) = setup();
    r.maps[0].layer.sites[0].skin = "arcane-college".into();
    let mut l = crate::seats::lobby_tests::lobby(&r, 0, 1, false, true);
    l.towns[0].human = false;
    let new = || Sim { data: "out/data".into(), ..Default::default() };
    let mut g = new();
    g.begin_trip(&r, l.assemble(&r).unwrap(), r.maps[0].trip(0, true, 0), 1., 20261227).unwrap();
    for _ in 0..2200 {
        play(&mut g, &r, 10);
        if g.s.sites.iter().any(|b| r.wide(b.k) && !b.ready()) {
            break;
        }
    }
    assert!(g.s.sites.iter().any(|b| r.wide(b.k) && !b.ready()));
    let mut other = new();
    other.load(&r, &g.save()).unwrap();
    for _ in 0..24 {
        play(&mut g, &r, 100);
        play(&mut other, &r, 100);
        assert_eq!(crate::digest::full(&g.s), crate::digest::full(&other.s));
    }
    assert!(g.s.sites.iter().any(|b| r.wide(b.k) && b.ready()));
    let mut replay = new();
    replay.replay(&r, &g.recording().unwrap(), |_| {}).unwrap();
    assert_eq!(crate::digest::full(&g.s), crate::digest::full(&replay.s));
}
