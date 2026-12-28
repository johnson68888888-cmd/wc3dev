use super::*;
use crate::{deeds::show::Ink, lab::*, tests::setup};

const COURT: [(&str, &[Move]); 6] = [
    ("QE", &[Move::Eddy, Move::Walls, Move::Veil, Move::Depths]),
    ("T1", &[Move::Slam]),
    ("PB", &[Move::Mend]),
    ("HB", &[Move::Pierce]),
    ("C2", &[Move::Shear]),
    ("JA", &[Move::Mines]),
];
fn staged(r: &Rules, k: UnitKind, slot: Option<usize>) -> Sim {
    let (_, mut g) = setup();
    let play = if slot.is_some() { "cast" } else { "attack" };
    let text = format!(r#"{{"unit":{},"play":"{play}","slot":{}}}"#, k.index(), slot.unwrap_or(0));
    g.exhibit(r, serde_json::from_str::<Exhibit>(&text).unwrap()).unwrap();
    g
}
fn who(r: &Rules, id: &str) -> UnitKind {
    let i = COURT.iter().position(|c| c.0 == id).unwrap();
    r.tide.fighters.iter().find(|f| COURT[i].1.iter().all(|m| f.skills.iter().any(|d| d.key == *m))).unwrap().unit
}
#[test]
fn every_move_of_the_court_plays_and_paints() {
    let (r, _) = setup();
    for (id, moves) in COURT {
        let k = who(&r, id);
        let f = r.tide.fighter(k).unwrap();
        let slots = (0..moves.len()).map(Some).chain([None]);
        for slot in slots {
            let mut g = staged(&r, k, slot);
            let asked = slot.map_or(Move::Blow, |i| f.skills[i].key);
            let (mut seen, mut hurt, mut inked, mut last) = (false, false, 0, -1.);
            let mut scene = Scene::default();
            let mut ink = Ink::default();
            for _ in 0..HZ * 11 {
                g.step(&r);
                let me = g.s.house.performers[0].id;
                let u = *g.s.units.iter().find(|u| u.id == me).unwrap();
                seen |= g.s.house.performers[0].act == Some(asked);
                hurt |= g.s.units.iter().any(|q| q.id != me && q.hit == g.s.step);
                if let Some((pose, _)) = g.s.deed_pose(&r, &u) {
                    let d = f.deed(g.s.house.performers[0].act.unwrap());
                    assert!(pose >= d.base && pose <= d.base + d.frames - 1., "{id} leaves its clip");
                    last = pose
                }
                g.s.scene(&r, &mut scene);
                ink.begin(u.pos.0, u.pos.1, DT);
                scene.draw(&r, 0.5, &mut ink);
                for row in ink.gobs.iter().chain(&ink.drops).chain(&ink.mists).chain(&ink.curtains).chain(&ink.threads)
                {
                    assert!(row.iter().all(|v| v.is_finite()), "{id} {asked:?} paints nonsense")
                }
                inked = inked.max(ink.gobs.len() + ink.drops.len() + ink.threads.len() + ink.domes.len());
            }
            assert!(seen && last >= 0., "{id} never plays {asked:?}");
            assert!(hurt || matches!(asked, Move::Veil), "{id} {asked:?} strikes nobody");
            assert!(inked > 0, "{id} {asked:?} is not painted");
        }
    }
}
#[test]
fn the_leviathan_strikes_the_lane_and_leaves_nothing_behind() {
    let (r, _) = setup();
    let mut g = staged(&r, who(&r, "QE"), Some(3));
    let (mut most, mut whale) = (0., false);
    let mut scene = Scene::default();
    let mut ink = Ink::default();
    for _ in 0..HZ * 8 {
        let before: Vec<_> = g.s.units.iter().map(|u| (u.id, u.hp)).collect();
        g.step(&r);
        for (id, hp) in before {
            if let Some(u) = g.s.units.iter().find(|u| u.id == id) {
                most = f32::max(most, hp - u.hp)
            }
        }
        g.s.scene(&r, &mut scene);
        ink.begin(0., 0., DT);
        scene.draw(&r, 0., &mut ink);
        whale |= ink.whale[5] > 0. && ink.whale[1] > 0.
    }
    assert!(whale && most > r.tide.depths.gulp * 0.4, "{most}");
}
#[test]
fn water_survives_a_save_and_runs_on_the_same() {
    let (r, _) = setup();
    let mut a = staged(&r, who(&r, "JA"), Some(0));
    for _ in 0..HZ * 2 {
        a.step(&r)
    }
    let text = serde_json::to_string(&a.s.house).unwrap();
    let back: House = serde_json::from_str(&text).unwrap();
    assert!(!back.casts.is_empty());
    assert_eq!(text, serde_json::to_string(&back).unwrap());
}
#[test]
fn the_veil_takes_wounds_for_its_bearer() {
    let (r, _) = setup();
    let mut g = staged(&r, who(&r, "QE"), Some(2));
    while g.s.units[0].condition.guard <= 0. {
        g.step(&r);
        assert!(g.s.step < HZ * 9)
    }
    let mut events = std::mem::take(&mut g.s.events);
    let u = &mut g.s.units[0];
    let (hp, guard) = (u.hp, u.condition.guard);
    u.damage(1, 100., &mut events);
    assert_eq!((u.hp, u.condition.guard), (hp, guard - 100.));
    u.damage(1, guard, &mut events);
    assert_eq!((u.hp, u.condition.guard), (hp - 100., 0.));
}
