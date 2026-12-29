//! Father move and timing tests.
use super::{tests::*, *};
use crate::tests::setup;

/// The father sings his lament `n` at a guardsman `d` metres off; a second one stands beside the first.
fn sung(d: f32, n: usize, aside: P) -> (Sim, u32, u32, u32) {
    let (r, _) = setup();
    let (mut g, me, foe) = duel(&r, "father", d);
    let seat = body(&g, foe).seat;
    g.s.spawn(&r, seat, UnitKind::GUARD, aside, false);
    for u in &mut g.s.units[1..] {
        (u.stun, u.max, u.hp) = (u32::MAX, 1e5, 1e5)
    }
    g.near.rebuild(&g.s.units);
    g.s.band.raiders[0].count = [0, 1, 2, 4][n];
    g.s.units[0].victim = foe;
    let other = g.s.units[2].id;
    play(&mut g, &r, me, n);
    (g, me, foe, other)
}
fn lost(g: &Sim, id: u32) -> f32 {
    1e5 - body(g, id).hp
}
#[test]
fn he_sings_his_verses_in_their_order() {
    let (r, _) = setup();
    let (mut g, me, _) = duel(&r, "father", 7.);
    g.s.units[1].stun = u32::MAX;
    for n in [0, 1, 2, 0, 3, 0, 4, 0] {
        play(&mut g, &r, me, n)
    }
}
#[test]
fn blood_strikes_one_and_the_bones_everybody_on_the_way() {
    let (g, _, foe, other) = sung(8., 0, P(0.5, 8.));
    assert!(lost(&g, foe) > 0. && lost(&g, other) == 0.);
    let (g, _, foe, other) = sung(8., 1, P(0.4, 4.));
    let share = lost(&g, other) / lost(&g, foe);
    assert!((share - 0.64).abs() < 0.02, "{share}");
    let (g, _, _, other) = sung(8., 1, P(3., 4.));
    assert_eq!(lost(&g, other), 0.)
}
#[test]
fn the_harvest_heals_him() {
    let (r, _) = setup();
    let (mut g, me, _) = duel(&r, "father", 7.);
    g.s.units[0].hp = 500.;
    g.s.units[1].stun = u32::MAX;
    g.s.band.raiders[0].count = 2;
    play(&mut g, &r, me, 2);
    let hp = body(&g, me).hp;
    assert!(hp > 505. && hp <= 595.1, "{hp}")
}
#[test]
fn the_bell_holds_its_field_still_before_it_tolls() {
    let (r, _) = setup();
    let (mut g, _, foe) = duel(&r, "father", 7.);
    g.s.band.raiders[0].count = 4;
    let mut held = 0;
    for _ in 0..HZ * 3 {
        g.step(&r);
        held += u32::from(body(&g, foe).stun > g.s.step && body(&g, foe).hp == 1e5)
    }
    assert!((12..=15).contains(&held), "{held}");
    assert!(lost(&g, foe) > 0.)
}
#[test]
fn he_turns_back_whoever_stood_in_the_field() {
    let (r, _) = setup();
    let (mut g, me, foe) = duel(&r, "father", 7.);
    g.s.units[1].stun = u32::MAX;
    g.s.band.raiders[0].count = 6;
    let (from, mut fled) = (body(&g, foe).pos, false);
    let whole = body(&g, me).hp;
    for _ in 0..HZ * 3 {
        g.step(&r);
        if !fled && !g.s.band.raiders[0].past.is_empty() {
            fled = true;
            for u in &mut g.s.units {
                if u.id == foe {
                    u.pos = from.offset(3., 2.)
                } else if u.id == me {
                    u.hp -= 100.
                }
            }
            g.near.rebuild(&g.s.units)
        }
    }
    assert!(fled && body(&g, foe).pos.dist2(from) < 0.3, "{:?} {:?}", body(&g, foe).pos, from);
    assert!(lost(&g, foe) > 0.);
    assert!(body(&g, me).hp >= whole - 1.)
}
