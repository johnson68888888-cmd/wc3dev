use super::*;
use crate::{lab::*, tests::setup};

fn staged(r: &Rules, m: &Machine, slot: Option<usize>) -> Sim {
    let (_, mut g) = setup();
    let play = if slot.is_some() { "cast" } else { "attack" };
    let text = format!(r#"{{"unit":{},"play":"{play}","slot":{}}}"#, m.unit.index(), slot.unwrap_or(0));
    g.exhibit(r, serde_json::from_str::<Exhibit>(&text).unwrap()).unwrap();
    g
}
#[test]
fn every_machine_makes_every_move() {
    let (r, _) = setup();
    for m in &r.sky.machines {
        for slot in (0..m.slots().len()).map(Some).chain([None]) {
            let mut g = staged(&r, m, slot);
            let asked = slot.map_or(Feat::Attack, |k| m.slots()[k]);
            let (mut seen, mut hurt, mut omens) = (false, false, BTreeSet::new());
            for _ in 0..HZ * 12 {
                g.step(&r);
                let e = &g.s.war_of_forge.engines[0];
                let u = *g.s.units.iter().find(|u| u.id == e.id).unwrap();
                seen |= e.act == Some(asked);
                hurt |= g.s.units.iter().any(|q| q.id != u.id && q.hit == g.s.step);
                omens.extend(g.s.war_of_forge.notes.iter().map(|n| n.kind));
                if let Some((pose, _)) = g.s.deed_pose(&r, &u) {
                    let c = m.clip(e.act.unwrap());
                    assert!(pose >= c.base && pose <= c.base + c.frames - 1., "{:?} leaves its clip", m.unit)
                }
                assert!(u.pos.0.is_finite() && g.s.war_of_forge.notes.iter().all(|n| n.p.0.is_finite()))
            }
            assert!(seen, "{:?} never plays {asked:?}", m.role);
            assert!(!omens.is_empty(), "{asked:?} leaves nothing to see");
            assert!(hurt || m.role == Role::Healer, "{:?} {asked:?} strikes nobody", m.role)
        }
    }
}
#[test]
fn the_emperor_changes_before_he_can_fall() {
    let (r, mut g) = setup();
    let first = r.sky.form(Role::Emperor).unwrap().unit;
    let p = g.s.units[0].pos.offset(0., 20.);
    let seat = g.s.raider();
    g.s.spawn(&r, seat, first, p, false);
    let id = g.s.units.last().unwrap().id;
    let mut seen = vec![];
    for n in 0..HZ * 14 {
        if n == 2 * HZ {
            let i = g.s.units.iter().position(|u| u.id == id).unwrap();
            let (mut u, t) = (g.s.units[i], g.s.step);
            u.damage(t, 1e6, &mut g.s.events);
            g.s.units[i] = u;
            assert!(u.alive())
        }
        g.step(&r);
        if let Some(e) = g.s.war_of_forge.engines.iter().find(|e| e.id == id)
            && let Some(act) = e.act
            && seen.last() != Some(&act)
        {
            seen.push(act)
        }
    }
    let u = g.s.units.iter().find(|u| u.id == id).unwrap();
    assert!(seen.windows(2).any(|w| w == [Feat::Ascend, Feat::Born]), "{seen:?}");
    assert_eq!(r.sky.machine(u.k).unwrap().role, Role::Ascended);
    assert!(u.hp > u.max * 0.5)
}
#[test]
fn a_hired_emperor_changes_too_and_stays_the_one_who_was_hired() {
    let (r, mut g) = setup();
    let m = r.sky.form(Role::Emperor).unwrap();
    let hired = m.hire.unwrap();
    let p = g.s.units[0].pos.offset(0., 20.);
    let seat = g.s.acting;
    g.s.spawn(&r, seat, hired, p, false);
    let id = g.s.units.last().unwrap().id;
    for n in 0..HZ * 14 {
        if n == 2 * HZ {
            let i = g.s.units.iter().position(|u| u.id == id).unwrap();
            let (mut u, t) = (g.s.units[i], g.s.step);
            u.damage(t, 1e6, &mut g.s.events);
            g.s.units[i] = u;
            assert!(u.alive())
        }
        g.step(&r)
    }
    let u = g.s.units.iter().find(|u| u.id == id).unwrap();
    assert_eq!(Some(u.k), r.sky.form(Role::Ascended).unwrap().hire);
    assert_eq!((u.seat, r.sky.first(u.k)), (seat, Some(hired)));
    assert_eq!(r.units[u.k].pop, r.units[hired].pop);
}
