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
    println!("{name}: {:.0} s, left {}\n   {}", steps as f32 * DT, g.melee_note(lab)["sides"], lab.watch.report(r));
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
