//! The big fights of the test map, watched without a picture.
use super::*;
use crate::tests::setup;

type Armies = [Vec<(usize, usize)>; 2];
fn fights(r: &Rules) -> Vec<(String, Armies)> {
    let book: serde_json::Value = serde_json::from_str(include_str!("../../client/lab/melee.json")).unwrap();
    let army = |v: &serde_json::Value| {
        let rows = v.as_array().unwrap().iter().map(|a| {
            let key = format!("core:{}", a[0].as_str().unwrap());
            let k: UnitKind = r.keys.using(|| serde_json::from_value(key.into())).unwrap();
            (k.index(), a[1].as_u64().unwrap() as usize)
        });
        rows.collect()
    };
    let rows = book.as_array().unwrap().iter();
    rows.map(|f| (f["name"].as_str().unwrap().into(), [army(&f["ours"]), army(&f["theirs"])])).collect()
}
/// Fights it out and tells what the watcher saw: every oddity, and whether somebody won.
fn watch(r: &Rules, g: &mut Sim, name: &str, armies: Armies) -> ([u32; 8], bool) {
    let show = Exhibit { play: Play::Duel, skills: true, once: true, armies, ..Exhibit::default() };
    g.exhibit(r, show).unwrap();
    let mut steps = 0;
    while steps < ticks(180.) && g.lab.as_ref().unwrap().score.over == 0 {
        g.step(r);
        steps += 1;
    }
    let lab = g.lab.as_ref().unwrap();
    println!("{name}: {:.0} s, left {}\n   {}", steps as f32 * DT, g.melee_note(r, lab)["sides"], lab.watch.report(r));
    (lab.watch.counts(), lab.score.over > 0)
}
#[test]
fn nobody_behaves_oddly_in_a_melee() {
    let (r, mut g) = setup();
    for (name, armies) in fights(&r) {
        let ([idle, tread, spin, jump, lap, away, slide, miss], over) = watch(&r, &mut g, &name, armies);
        assert_eq!([idle, jump, away, slide], [0; 4], "{name}");
        assert!(spin < 3 && tread < 3 && miss < 4 && lap < 12, "{name}");
        assert!(over, "{name} never ends");
    }
}
/// Twice the men, as the button in the test map asks for: nobody sinks into his neighbour in the press.
#[test]
fn a_doubled_crowd_keeps_its_bodies_apart() {
    let (r, mut g) = setup();
    for (name, mut armies) in fights(&r) {
        for army in &mut armies {
            let men: usize = army.iter().map(|a| a.1).sum();
            let many = 2f32.min((2000 - army.len()) as f32 / men as f32);
            for a in army.iter_mut().filter(|a| a.1 > 1) {
                a.1 = (a.1 as f32 * many).round() as usize
            }
        }
        let ([idle, tread, _, jump, lap, away, slide, _], _) = watch(&r, &mut g, &name, armies);
        assert_eq!([idle, jump, away, slide], [0; 4], "{name}");
        assert!(tread < 3 && lap < 4, "{name}");
    }
}
/// The squares answer what a walk over the whole list would, down to the order of those who stand equally far off.
#[test]
fn the_ground_finds_whom_the_whole_list_finds() {
    let (r, mut g) = setup();
    let (_, armies) = fights(&r).swap_remove(0);
    let show = Exhibit { play: Play::Duel, once: true, armies, ..Exhibit::default() };
    g.exhibit(&r, show).unwrap();
    let mut ground = ground::Ground::default();
    for n in 0..ticks(24.) {
        g.step(&r);
        if n % 40 != 0 {
            continue;
        }
        // Rows on a grid stand equally far from one another.
        for u in g.s.units.iter_mut().step_by(3) {
            u.pos = P(math::floor(u.pos.0), math::floor(u.pos.1))
        }
        let units = &g.s.units;
        ground.rebuild(&r, units);
        for u in units.iter().filter(|u| u.alive()) {
            for seats in [g.s.teams.foes(u.seat), u16::MAX, 0] {
                let others = units.iter().filter(|v| v.alive() && v.seat.in_set(seats));
                let first = others.min_by(|a, b| a.pos.dist2(u.pos).total_cmp(&b.pos.dist2(u.pos)));
                let found = ground.nearest(u.pos, seats).map(|(d2, m)| (d2, m.id));
                assert_eq!(found, first.map(|v| (v.pos.dist2(u.pos), v.id)));
            }
            let p = u.pos.along(u.yaw, 1.4);
            let near = |v: &Body| v.pos.dist2(p) < math::square(r.units[v.k].body + 0.7);
            assert_eq!(ground.taken(p, u.id, 0.7), units.iter().any(|v| v.id != u.id && v.alive() && near(v)));
        }
    }
}
/// The rows of the panel add up to its head line, with those who were called into the fight.
#[test]
fn the_panel_counts_whoever_was_called() {
    let (r, mut g) = setup();
    let mut called = 0;
    for (name, armies) in fights(&r) {
        let kinds = [armies[0].len(), armies[1].len()];
        let show = Exhibit { play: Play::Duel, skills: true, once: true, armies, ..Exhibit::default() };
        g.exhibit(&r, show).unwrap();
        for n in 0..ticks(12.) {
            g.step(&r);
            if n % 20 != 0 {
                continue;
            }
            let note = g.melee_note(&r, g.lab.as_ref().unwrap());
            for side in 0..2 {
                let rows = note["kinds"][side].as_array().unwrap();
                let sum = |i: usize| rows.iter().map(|a| a[i].as_u64().unwrap()).sum::<u64>();
                let head = &note["sides"][side];
                assert_eq!([sum(1), sum(2)], [0, 1].map(|i| head[i].as_u64().unwrap()), "{name}");
                called += rows.len() - kinds[side]
            }
        }
    }
    assert!(called > 0);
}
