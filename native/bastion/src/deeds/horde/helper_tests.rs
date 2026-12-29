//! Camp helper attacks, idle actions and gait tests.
use super::{tests::*, *};
use crate::tests::setup;

/// A helper alone, `t` seconds after it was set down.
fn left_alone(id: &str, t: f32) -> (Sim, u32) {
    let (r, _) = setup();
    let (mut g, me, _) = duel(&r, id, 40.);
    g.s.units.truncate(1);
    g.near.rebuild(&g.s.units);
    for _ in 0..ticks(t) {
        g.step(&r)
    }
    (g, me)
}
fn doing(g: &Sim, id: u32) -> Option<usize> {
    g.s.band.raiders.iter().find(|m| m.id == id).and_then(|m| m.act)
}
#[test]
fn the_scout_looks_round_when_nobody_is_near_and_the_smith_waits_for_work() {
    let (g, me) = left_alone("H03", 1.);
    assert_eq!(doing(&g, me), Some(1));
    let (g, me) = left_alone("H03", 4.);
    assert_eq!(doing(&g, me), None);
    let (g, me) = left_alone("H01", 1.);
    assert_eq!(doing(&g, me), None)
}
#[test]
fn a_helper_strikes_whoever_comes_near() {
    let (r, _) = setup();
    for id in ["H01", "H02", "H03", "H04"] {
        let (mut g, _, foe) = duel(&r, id, 1.4);
        let i = g.s.units.iter().position(|u| u.id == foe).unwrap();
        (g.s.units[i].stun, g.s.units[i].max, g.s.units[i].hp) = (u32::MAX, 1e5, 1e5);
        for _ in 0..HZ * 4 {
            g.step(&r)
        }
        assert!(body(&g, foe).hp < 1e5, "{id}")
    }
}
#[test]
fn rounds_of_a_gait_join_without_a_jump() {
    let (r, _) = setup();
    for d in r.legion.kin.iter().flat_map(|k| &k.moves).filter(|d| d.cycle > 0.) {
        let step = DT / d.cycle;
        for n in 1..=(d.seconds / DT) as u32 {
            let (was, now) = (d.phase((n - 1) as f32 * DT), d.phase(n as f32 * DT));
            assert!((now - if now < was { 0. } else { was } - step).abs() < 0.01, "{} {n}", d.name)
        }
    }
}
