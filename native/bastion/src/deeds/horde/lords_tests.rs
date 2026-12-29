//! Horde leader effect tests.
use super::{tests::*, *};
use crate::tests::setup;

/// The leader `id` stands `d` metres before a guardsman and has made his move `n`.
fn made(id: &str, d: f32, n: usize) -> (crate::tests::Book, Sim, u32, u32) {
    let (r, _) = setup();
    let (mut g, me, foe) = duel(&r, id, d);
    g.s.units[1].stun = u32::MAX;
    let mut ready = vec![u32::MAX; 4];
    ready[n] = 0;
    g.s.band.raiders[0].ready = ready;
    play(&mut g, &r, me, n);
    (r, g, me, foe)
}
fn gap(g: &Sim, a: u32, b: u32) -> f32 {
    math::sqrt(body(g, a).pos.dist2(body(g, b).pos))
}
#[test]
fn a_hammer_meets_its_mark_though_it_falls_beside_the_body() {
    let (_, g, _, foe) = made("F02", 6., 0);
    assert!(body(&g, foe).hp < 1e5)
}
#[test]
fn every_third_move_that_hits_lights_the_crown() {
    let (r, _) = setup();
    let (mut g, me, _) = duel(&r, "F02", 6.);
    g.s.units[1].stun = u32::MAX;
    for n in 1..4 {
        g.s.band.raiders[0].ready = vec![0, u32::MAX, u32::MAX, u32::MAX];
        play(&mut g, &r, me, 0);
        assert_eq!(g.s.band.after.iter().any(|a| a.kind == Left::Crown), n == 3)
    }
}
#[test]
fn threads_reel_in_and_close_into_a_cocoon() {
    let (_, g, me, foe) = made("F04", 9., 1);
    assert!(g.s.band.after.iter().any(|a| a.kind == Left::Cocoon));
    assert!(gap(&g, me, foe) > 8.5);
    let (r, _) = setup();
    let (mut g, me, foe) = duel(&r, "F04", 9.);
    // The lines fly to either side of the mark.
    let u = body(&g, foe);
    g.s.units[1].pos = P(2.0, 9.);
    g.s.spawn(&r, u.seat, UnitKind::GUARD, P(0., 9.), false);
    g.s.units[0].victim = g.s.units[2].id;
    for u in &mut g.s.units[1..] {
        (u.stun, u.max, u.hp) = (u32::MAX, 1e5, 1e5)
    }
    g.near.rebuild(&g.s.units);
    g.s.band.raiders[0].ready = vec![u32::MAX, u32::MAX, 0, u32::MAX];
    play(&mut g, &r, me, 2);
    assert!(gap(&g, me, foe) < 7.2, "{}", gap(&g, me, foe))
}
#[test]
fn three_heads_tear_out_a_soul() {
    let (_, g, _, _) = made("F06", 5.8, 3);
    let (r, _) = setup();
    assert!(r.legion.kin.iter().any(|k| matches!(k.creed, Some(Creed::Souls { .. }))));
    assert!(g.s.units[1].hp < 1e5)
}
#[test]
fn poison_mounts_and_goes_on_biting() {
    let (r, mut g, me, foe) = made("F08", 5., 0);
    g.s.band.raiders[0].ready = vec![u32::MAX; 4];
    let was = body(&g, foe).hp;
    for _ in 0..HZ * 4 {
        g.step(&r)
    }
    let bitten = was - body(&g, foe).hp;
    assert!(bitten > 0.);
    for _ in 0..HZ * 3 {
        g.step(&r)
    }
    assert_eq!(was - body(&g, foe).hp, bitten);
    assert!(g.s.band.raiders.iter().all(|m| m.id != me || m.stacks.is_empty()))
}
#[test]
fn chains_haul_the_far_one_before_the_jailer() {
    let (_, g, me, foe) = made("F08", 5.2, 3);
    assert!(body(&g, foe).hp < 1e5 && gap(&g, me, foe) < 9.)
}
