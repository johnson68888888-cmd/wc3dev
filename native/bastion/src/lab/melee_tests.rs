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
#[test]
fn nobody_behaves_oddly_in_a_melee() {
    let (r, mut g) = setup();
    for (name, armies) in fights(&r) {
        let show = Exhibit { play: Play::Duel, skills: true, once: true, armies, ..Exhibit::default() };
        g.exhibit(&r, show).unwrap();
        let began = std::time::Instant::now();
        let mut worst = 0.;
        let mut steps = 0;
        for _ in 0..ticks(180.) {
            let at = std::time::Instant::now();
            g.step(&r);
            worst = f32::max(worst, at.elapsed().as_secs_f32() * 1000.);
            steps += 1;
            if g.lab.as_ref().unwrap().score.over > 0 {
                break;
            }
        }
        let lab = g.lab.as_ref().unwrap();
        let mean = began.elapsed().as_secs_f32() * 1000. / steps as f32;
        println!(
            "{name}: {:.0} s, step {mean:.2} ms, worst {worst:.1}, left {}",
            steps as f32 * DT,
            g.melee_note(lab)["sides"]
        );
        println!("   {}", lab.watch.report(&r));
        let [idle, tread, spin, jump, lap, away, slide, miss] = lab.watch.counts();
        assert_eq!([idle, jump, away, slide], [0; 4], "{name}: {}", lab.watch.report(&r));
        assert!(spin < 3 && tread < 3 && miss < 4 && lap < 12, "{name}: {}", lab.watch.report(&r));
        assert!(lab.score.over > 0, "{name} never ends");
    }
}
