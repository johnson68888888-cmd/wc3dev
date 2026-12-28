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
    // The endless option only applies on Hell.
    assert_eq!(s.last_approach(&r, 0), Some((seat, false)));
    s.difficulty = crate::waves::HELL;
    assert_eq!(s.last_approach(&r, 0), None);
    s.waves[0].number = r.unsealed.hell.waves;
    assert_eq!(s.last_approach(&r, 0), None);
    r.preset.endless = false;
    assert_eq!(s.last_approach(&r, 0), Some((seat, false)));
    s.enthrone(&r, 0, true, p);
    assert_eq!(s.last_approach(&r, 0), None);
    let father = *s.units.last().unwrap();
    s.step = HZ * r.unsealed.hell.delay + ticks(s.width() as f32 / r.units[father.k].speed);
    assert!(s.late_boss(&r, &father));
    s.step -= 1;
    assert!(!s.late_boss(&r, &father));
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

#[test]
fn detached_packs_use_a_single_file_after_one_map_crossing_without_skipping_combat() {
    let (r, mut g) = setup();
    g.s.units.clear();
    let seat = g.s.raider();
    g.s.waves[0].number = r.waves;
    g.s.waves[0].start = 17 * HZ;
    let start = P(29.01, 29.01);
    for p in [P(28.5, 29.5), P(29.5, 28.5)] {
        g.s.trees.push(Tree { p, stock: 1 });
    }
    g.field.rebuild(&g.s, &r);
    let n = r.zombie.stragglers + 1;
    for _ in 0..n {
        g.s.spawn(&r, seat, UnitKind::FATTY, start, false);
    }
    let speed = r.units[UnitKind::FATTY].speed;
    let span = r.wave.spread.last.max(r.wave.boss_delay as f32);
    g.s.step = g.s.waves[0].start + ticks(span + g.s.width() as f32 / speed) - 1;
    assert_eq!(g.s.last_approach(&r, 0), Some((seat, false)));
    g.s.step += 1;
    assert_eq!(g.s.last_approach(&r, 0), Some((seat, true)));
    g.s.waves[0].remaining = 1;
    assert!(g.s.last_approach(&r, 0).is_none());
    g.s.waves[0].remaining = 0;
    let depth = g.field.dist[start.cell()];
    for _ in 0..120 {
        g.step(&r);
        assert_eq!(g.s.end, 0);
        assert_eq!(g.s.units.len(), n);
        for u in &g.s.units {
            assert!(u.alive() && g.field.free(u.pos) && g.field.free(P(u.pos.0, u.prev.1)));
            assert!(u.pos.dist2(u.prev) < 0.01);
        }
    }
    assert!(g.s.units.iter().all(|u| g.field.dist[u.pos.cell()] < depth));
    assert_eq!(g.s.seats[seat].deaths, 0);
}

#[test]
fn a_delayed_king_uses_a_clear_turn_without_releasing_its_escorts() {
    let (r, mut g) = setup();
    g.s.units.clear();
    let seat = g.s.raider();
    g.s.waves[0].number = r.waves;
    let start = P(26.01, 26.01);
    for p in [P(25.5, 26.5), P(26.5, 25.5)] {
        g.s.trees.push(Tree { p, stock: 1 });
    }
    g.field.rebuild(&g.s, &r);
    g.s.spawn(&r, seat, KING, start, false);
    g.s.spawn(&r, seat, UnitKind::FATTY, start.offset(-0.3, -0.3), true);
    let depth = g.field.dist[start.cell()];
    g.s.step = HZ * r.wave.boss_delay + ticks(g.s.width() as f32 / r.units[KING].speed) - 1;
    assert!(!g.s.late_boss(&r, &g.s.units[0]));
    g.s.step += 1;
    assert!(g.s.late_boss(&r, &g.s.units[0]));
    let mut engaged = g.s.units[0];
    engaged.swing = g.s.step - 4;
    assert!(!g.s.late_boss(&r, &engaged));
    assert_eq!(g.s.last_approach(&r, 0), None);
    for _ in 0..80 {
        g.step(&r);
        let u = &g.s.units[0];
        assert!(g.field.free(u.pos) && g.field.free(P(u.pos.0, u.prev.1)));
        assert!(u.pos.dist2(u.prev) < 0.02);
    }
    assert!(g.field.dist[g.s.units[0].pos.cell()] < depth);
    assert!(g.s.units[0].alive());
    assert_eq!(g.s.end, 0);
}
