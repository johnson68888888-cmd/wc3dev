//! King move and stage tests.
use super::{king::Wound, tests::*, *};
use crate::tests::setup;

/// The king `d` metres before a guardsman, with `left` of his life.
fn court(d: f32, left: f32) -> (crate::tests::Book, Sim, u32, u32) {
    let (r, _) = setup();
    let (mut g, me, foe) = duel(&r, "king", d);
    g.s.units[0].hp = g.s.units[0].max * left;
    g.s.units[1].stun = u32::MAX;
    (r, g, me, foe)
}
fn scars(g: &Sim) -> Vec<Wound> {
    g.s.band.verses.iter().filter(|v| v.king).map(|v| Wound::of(v.n)).collect()
}
#[test]
fn he_enters_roaring_and_then_slams_without_an_aftershock() {
    let (r, mut g, me, foe) = court(3.5, 1.);
    play(&mut g, &r, me, 1);
    assert_eq!(body(&g, foe).hp, 1e5);
    play(&mut g, &r, me, 0);
    assert_eq!(scars(&g), [Wound::Slam]);
    assert!(body(&g, foe).hp < 1e5)
}
#[test]
fn wounded_he_calls_his_guard_once_and_charges_whoever_keeps_away() {
    let (r, mut g, me, foe) = court(9., 0.6);
    play(&mut g, &r, me, 3);
    let guards = |g: &Sim| g.s.units.iter().filter(|u| u.k == UnitKind::ELITE).count();
    let first = guards(&g);
    assert!(first > 0 && first <= 4);
    g.s.units.retain(|u| u.k != UnitKind::ELITE);
    g.near.rebuild(&g.s.units);
    let from = body(&g, me).pos;
    play(&mut g, &r, me, 2);
    let gone = math::sqrt(from.dist2(body(&g, me).pos));
    assert!(gone > 3. && gone < 6., "{gone}");
    assert!(body(&g, foe).hp < 1e5);
    for _ in 0..HZ * 8 {
        g.step(&r)
    }
    assert_eq!(guards(&g), 0)
}
#[test]
fn near_death_he_quickens_and_kills_the_ground() {
    let (r, mut g, me, foe) = court(6., 0.3);
    play(&mut g, &r, me, 4);
    assert!(scars(&g).contains(&Wound::Nova) && body(&g, foe).hp < 1e5);
    let king = body(&g, me);
    assert_eq!(g.driven(&r, &king), r.legion.kin(king.k).unwrap().reign.as_ref().unwrap().pace);
    let back: State = serde_json::from_str(&serde_json::to_string(&g.s).unwrap()).unwrap();
    assert_eq!(back.band.raiders[0].rage.stage, 3)
}
#[test]
fn the_aftershock_spares_whoever_the_fist_struck() {
    let (r, mut g, me, foe) = court(3.5, 0.6);
    g.s.units[1].pos = P(0., 9.2);
    g.near.rebuild(&g.s.units);
    g.s.spawn(&r, body(&g, foe).seat, UnitKind::GUARD, P(0., 3.5), false);
    let near = g.s.units[2].id;
    for u in &mut g.s.units[1..] {
        (u.stun, u.max, u.hp) = (u32::MAX, 1e5, 1e5)
    }
    g.near.rebuild(&g.s.units);
    play(&mut g, &r, me, 0);
    assert_eq!(scars(&g), [Wound::Slam, Wound::Echo]);
    let lost = |id| 1e5 - body(&g, id).hp;
    assert!(lost(near) > lost(foe) && lost(foe) > 0.)
}
