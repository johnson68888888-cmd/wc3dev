//! Check the five calamities in the siege formation.
use super::*;
use crate::war::{BASIC, CANNON, HAMMER, JAWS, SLAB, SUNDER, ULT, VIGIL};
fn formation() -> Vec<f32> {
    std::fs::read("out/data/formation.bin").unwrap().as_chunks::<4>().0.iter().map(|q| f32::from_le_bytes(*q)).collect()
}
fn ready(style: u8) -> (crate::tests::Book, Sim) {
    let (r, mut sim) = setup();
    assert!(sim.five(&r, &formation(), style, 2));
    (r, sim)
}
#[test]
fn identical_initial_roster_and_facing() {
    let (r, g) = ready(1);
    assert_eq!(g.s.soldier_count(), 4000);
    assert_eq!(g.s.units.len(), 14005);
    assert_eq!(g.s.units.iter().filter(|u| u.k == HAMMER && u.seat == g.s.acting).count(), 1000);
    assert!(g.s.units[..10000].iter().all(|u| u.seat != g.s.acting && u.max == 350000.));
    for (j, a) in g.s.war.actors.iter().enumerate() {
        assert_eq!(a.form, j);
        assert_eq!(a.clip, ULT);
        assert_eq!(a.max, r.war.drill[j].hp);
        assert!((a.last.aim(a.target) - a.yaw).abs() < 0.00001);
        let u = g.s.units[*g.near.index_of(&a.id).unwrap()];
        assert_eq!(u.k, UnitKind::LORDS[j]);
        assert!(u.seat != g.s.acting);
    }
}
#[test]
fn simultaneous_ultimates_use_five_different_deadlines() {
    let (r, mut g) = ready(1);
    let c = &r.war;
    let at = |k: usize| crate::war::step(c.forms[k].clips[ULT].hits[0]);
    let first = [
        at(SLAB) + crate::war::step(c.slab.heave),
        at(SUNDER),
        at(VIGIL) + crate::war::step(c.vigil.lands),
        at(JAWS) + crate::war::step(c.jaws.bite),
        crate::war::step(c.forms[CANNON].clips[ULT].hits[2]) + 1,
    ];
    for tick in 1..=85 {
        g.step(&r);
        for (k, &n) in first.iter().enumerate() {
            if tick < n {
                assert_eq!(g.s.war.strikes[k], 0, "{k:?} struck on step {tick} before {n}")
            }
            if tick == n && k != CANNON {
                assert!(g.s.war.strikes[k] > 0, "{k:?} failed to land on step {tick}")
            }
        }
    }
    println!("Five hits {:?}, wounds {:?}, survivors {}", g.s.war.strikes, g.s.war.wounds, g.s.soldier_count());
    assert!(g.s.war.strikes.iter().all(|n| *n > 0));
    assert!(g.s.war.wounds.iter().all(|n| *n > 0.));
}
#[test]
fn loading_between_impact_and_return_does_not_double_damage() {
    let (r, mut g) = ready(1);
    run(&mut g, &r, 48);
    assert!(!g.s.war.rites[CANNON].victims.is_empty());
    let save = g.save();
    run(&mut g, &r, 74);
    let end = g.save();
    assert!(g.restore(&r, &save));
    assert!(g.save() == save);
    run(&mut g, &r, 74);
    assert!(g.save() == end);
}
#[test]
fn free_combat_and_boss_wound_budget() {
    let (r, mut g) = ready(2);
    assert!(g.s.war.rites.is_empty());
    let u = g.s.units.last_mut().unwrap();
    let mut damage = 0.;
    for _ in 0..5 {
        damage += u.wound(&r, 0, u.max, true, &mut g.s.events)
    }
    assert!((damage - u.max * r.war.hard.duel.share).abs() < 0.1);
    let dmg = u.wound(&r, 2, u.max, false, &mut g.s.events);
    assert_eq!(dmg, u.max * r.war.hard.wound);
    run(&mut g, &r, 103);
    println!("Natural hits {:?}, wounds {:?}, survivors {}", g.s.war.strikes, g.s.war.wounds, g.s.soldier_count());
    assert!(g.s.war.serial > 0 && g.s.war.strikes.iter().sum::<u32>() > 0);
    assert!(g.s.war.actors.iter().any(|a| a.clip == BASIC || a.clip == ULT));
}
#[test]
fn bad_formation_is_atomic() {
    let (r, mut g) = setup();
    let save = g.save();
    assert!(!g.five(&r, &[], 1, 2));
    let mut troops = formation();
    troops[1] = f32::NAN;
    assert!(!g.five(&r, &troops, 1, 2));
    assert!(g.save() == save)
}
#[test]
fn deployment_opens_only_the_occupied_part_of_the_forest() {
    let (r, mut g) = setup();
    let p = P(r.war.drill[0].x, r.war.drill[0].z);
    g.forest = vec![p, P(-85., -82.)];
    assert!(g.five(&r, &formation(), 1, 2));
    assert!(g.field.free(p));
    assert!(g.s.trees[1].stock > 0);
    let saved = g.save();
    assert!(g.restore(&r, &saved));
    g.s.war.actors.pop();
    assert!(!g.restore(&r, &g.save()));
    g.start(&r, 3, 1., false);
    assert!(!g.field.free(p))
}
#[test]
fn a_fallen_calamity_can_be_loaded_during_the_death_clip() {
    let (r, mut g) = ready(2);
    let id = g.s.war.actors[0].id;
    g.s.units[*g.near.index_of(&id).unwrap()].hp = 0.;
    run(&mut g, &r, 2);
    assert_eq!(g.s.war.actors[0].clip, crate::war::DEATH);
    assert!(g.restore(&r, &g.save()));
}

#[test]
fn picking_and_packed_rows_share_lifts_at_every_clip_boundary() {
    let (r, mut g) = ready(1);
    g.s.units = g.s.units[10000..10002].to_vec();
    for (i, form) in [SLAB, JAWS].into_iter().enumerate() {
        g.s.units[i].pos = g.s.war.rites[form].target;
    }
    let mut view = View::default();
    let mut raised = false;
    let mut lowered = false;
    for tick in 0..160 {
        g.s.step = tick;
        view.pack(&g, &r);
        let rows = &view.survey.actors;
        assert_eq!(rows.len(), 2);
        for (row, live) in rows.iter().zip(g.live_capsules(&r)) {
            assert_eq!(row.id, live.id);
            assert_eq!(row.base.to_bits(), live.base.to_bits());
            assert_eq!(row.lift.to_bits(), live.lift.to_bits());
        }
        raised |= rows[0].lift > 0.;
        lowered |= rows[1].lift < 0.;
    }
    assert!(raised && lowered)
}
