//! End-of-wave recovery must respect obstructions and preserve every remaining combatant.
use super::*;
use crate::tests::setup;
#[test]
fn passage_opens_only_when_the_final_wave_and_boss_are_finished() {
    let (mut r, mut g) = setup();
    let s = &mut g.s;
    s.units.clear();
    let seat = s.raider();
    let p = P(24.5, 0.5);
    s.spawn(&r, seat, UnitKind::WALKER, p, false);
    assert_eq!(s.last_approach(&r, 0), None);
    s.waves[0].number = r.waves;
    s.waves[0].remaining = 1;
    assert_eq!(s.last_approach(&r, 0), None);
    s.waves[0].remaining = 0;
    s.waves[0].extra.push((5, SPITTER));
    assert_eq!(s.last_approach(&r, 0), None);
    s.waves[0].extra.clear();
    s.waves[0].king_at = 1;
    assert_eq!(s.last_approach(&r, 0), None);
    s.waves[0].king_at = 0;
    s.spawn(&r, seat, KING, p, false);
    assert_eq!(s.last_approach(&r, 0), None);
    s.units[1].hp = 0.;
    assert_eq!(s.last_approach(&r, 0), Some((seat, true)));
    for _ in 0..r.zombie.stragglers {
        s.spawn(&r, seat, UnitKind::WALKER, p, false)
    }
    assert_eq!(s.last_approach(&r, 0), Some((seat, false)));
    r.preset.endless = true;
    assert_eq!(s.last_approach(&r, 0), None);
}
#[test]
fn a_sleeper_stays_asleep_while_the_last_attacker_keeps_walking() {
    let (r, mut g) = setup();
    g.s.units.clear();
    g.s.waves[0].number = r.waves;
    let seat = g.s.raider();
    let resting = P(36.5, 0.5);
    g.s.spawn(&r, seat, UnitKind::FATTY, resting, true);
    g.s.spawn(&r, seat, UnitKind::FATTY, resting.offset(1.2, 0.), false);
    for _ in 0..65 {
        g.step(&r)
    }
    let [sleeping, moving] = g.s.units.as_slice() else { panic!("lost a combatant") };
    assert!(sleeping.asleep && sleeping.pos == resting);
    assert!(moving.alive() && moving.pos.0 < resting.0 - 1.);
    assert_eq!(g.s.end, 0);
    assert_eq!(g.s.seats[seat].deaths, 0);
}
#[test]
fn a_blocked_diagonal_uses_an_open_cardinal_and_cannot_jump_the_corner() {
    let (r, mut g) = setup();
    g.s.units.clear();
    g.s.waves[0].number = r.waves;
    let seat = g.s.raider();
    let start = P(10.01, 10.01);
    for p in [P(9.5, 10.5), P(10.5, 9.5)] {
        g.s.trees.push(Tree { p, stock: 1 })
    }
    g.field.rebuild(&g.s, &r);
    g.s.spawn(&r, seat, UnitKind::FATTY, start, false);
    let depth = g.field.dist[start.cell()];
    let mut last = start;
    for _ in 0..120 {
        g.step(&r);
        let p = g.s.units[0].pos;
        assert!(g.field.free(p) && g.field.free(P(p.0, last.1)));
        assert!(p.dist2(last) < 0.01);
        last = p;
    }
    assert!(g.field.dist[last.cell()] < depth);
    assert_eq!(g.s.end, 0);
    assert!(g.s.units[0].alive());
}
