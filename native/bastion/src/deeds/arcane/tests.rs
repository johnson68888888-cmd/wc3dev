use super::*;
use crate::{lab::*, tests::setup};

fn staged(r: &Rules, kin: &Kin, slot: Option<usize>) -> Sim {
    let (_, mut g) = setup();
    let play = if slot.is_some() { "cast" } else { "attack" };
    let text = format!(r#"{{"unit":{},"play":"{play}","slot":{}}}"#, kin.unit.index(), slot.unwrap_or(0));
    g.exhibit(r, serde_json::from_str::<Exhibit>(&text).unwrap()).unwrap();
    g
}
#[test]
fn every_mage_casts_every_spell() {
    let (r, _) = setup();
    for kin in &r.arcane.kin {
        for slot in (0..kin.moves.len() - 1).map(Some).chain([None]) {
            let mut g = staged(&r, kin, slot);
            let asked = kin.moves[slot.map_or(0, |k| k + 1)].act;
            let (mut seen, mut hurt, mut mended, mut signs) = (false, false, false, BTreeSet::new());
            for _ in 0..HZ * 14 {
                let before: BTreeMap<u32, f32> = g.s.units.iter().map(|u| (u.id, u.hp)).collect();
                g.step(&r);
                let m = &g.s.realm.mages[0];
                let u = *g.s.units.iter().find(|u| u.id == m.id).unwrap();
                seen |= m.act == Some(asked);
                hurt |= g.s.units.iter().any(|q| g.s.teams.hostile(u.seat, q.seat) && q.hit == g.s.step);
                mended |=
                    g.s.units.iter().any(|q| q.seat == u.seat && before.get(&q.id).is_some_and(|hp| q.hp > hp + 1.));
                signs.extend(g.s.realm.notes.iter().map(|n| n.kind));
                if let Some((pose, _)) = g.s.deed_pose(&r, &u) {
                    let c = kin.clip(m.act.unwrap());
                    assert!(pose >= c.base && pose <= c.base + c.frames - 1., "{:?} leaves its clip", kin.id)
                }
                assert!(u.pos.0.is_finite() && g.s.realm.notes.iter().all(|n| n.p.0.is_finite()))
            }
            assert!(seen, "{:?} never casts {asked:?}", kin.id);
            assert!(!signs.is_empty(), "{:?} {asked:?} leaves nothing to see", kin.id);
            let peaceful = kin.id == Id::Dawn
                || (kin.id, asked) == (Id::Weaver, Verse::Ultimate)
                || matches!(asked, Verse::Law | Verse::Mirror | Verse::Call)
                || (kin.id, asked) == (Id::Rune, Verse::Skill);
            assert!(hurt || peaceful, "{:?} {asked:?} strikes nobody", kin.id);
            let mends = kin.id == Id::Dawn || (kin.id, asked) == (Id::Weaver, Verse::Ultimate);
            assert!(mended || !mends, "{:?} {asked:?} mends nobody", kin.id)
        }
    }
}
fn guest(r: &Rules, id: Id, off: f32) -> (Sim, u32) {
    let (_, mut g) = setup();
    let p = g.s.units[0].pos.offset(0., off);
    let seat = g.s.raider();
    g.s.spawn(r, seat, r.arcane.of(id).unit, p, false);
    let id = g.s.units.last().unwrap().id;
    (g, id)
}
fn strike(g: &mut Sim, id: u32, by: f32) -> Body {
    let i = g.s.units.iter().position(|u| u.id == id).unwrap();
    let (mut u, t) = (g.s.units[i], g.s.step);
    u.damage(t, by, &mut g.s.events);
    g.s.units[i] = u;
    u
}
#[test]
fn the_master_goes_through_all_three_forms() {
    let (r, _) = setup();
    let (mut g, id) = guest(&r, Id::Witch, 20.);
    let mut forms = vec![];
    for n in 0..HZ * 40 {
        if n % (6 * HZ) == 2 * HZ && forms.len() < 3 {
            assert!(strike(&mut g, id, 1e6).alive(), "a single blow skips a form")
        }
        g.step(&r);
        let Some(u) = g.s.units.iter().find(|u| u.id == id) else { break };
        let form = r.arcane.mage(u.k).unwrap().id;
        if forms.last() != Some(&form) {
            forms.push(form)
        }
    }
    assert_eq!(forms, [Id::Witch, Id::Goddess, Id::Empress]);
    assert!(!strike(&mut g, id, 1e9).alive(), "her last form can fall")
}
#[test]
fn a_wall_of_light_holds_back_most_of_a_wound() {
    let (r, _) = setup();
    let (mut g, id) = guest(&r, Id::Archon, 20.);
    for _ in 0..12 {
        g.step(&r)
    }
    let u = *g.s.units.iter().find(|u| u.id == id).unwrap();
    g.raise_ward(&u, 3.4, 1., 3., 9);
    g.step(&r);
    let hp = g.s.units.iter().find(|u| u.id == id).unwrap().hp;
    let u = strike(&mut g, id, 100.);
    assert!((hp - u.hp - 40.).abs() < 0.01, "{}", hp - u.hp);
    g.step(&r);
    assert!(g.s.realm.wards[0].held >= 60.)
}
#[test]
fn images_fade_with_their_maker() {
    let (r, _) = setup();
    let mut g = staged(&r, r.arcane.of(Id::Weaver), Some(0));
    let count = |g: &Sim| g.s.realm.mages.iter().filter(|m| m.ghost.is_some()).count();
    let mut most = 0;
    for _ in 0..HZ * 30 {
        g.step(&r);
        most = most.max(count(&g));
    }
    assert!((2..=echo::MOST).contains(&most), "{most} images");
    let maker = g.s.realm.mages.iter().find(|m| m.ghost.is_none()).unwrap().id;
    strike(&mut g, maker, 1e9);
    for _ in 0..4 {
        g.step(&r)
    }
    assert_eq!(count(&g), 0)
}
#[test]
fn a_hired_master_goes_through_her_forms_in_the_players_pay() {
    let (r, _) = setup();
    let hired = r.arcane.of(Id::Witch).hire.unwrap();
    for id in [Id::Goddess, Id::Empress] {
        let k = r.arcane.of(id).hire.unwrap();
        assert_eq!(r.arcane.first(k), Some(hired));
        assert!(r.units[k].contract && r.units[k].pop == r.units[hired].pop)
    }
    let (_, mut g) = setup();
    let seat = g.s.acting;
    let p = g.s.units[0].pos.offset(0., 20.);
    g.s.spawn(&r, seat, hired, p, false);
    let id = g.s.units.last().unwrap().id;
    for n in 0..HZ * 32 {
        if [2 * HZ, 16 * HZ].contains(&n) {
            assert!(strike(&mut g, id, 1e6).alive(), "a single blow skips a form")
        }
        g.step(&r)
    }
    let u = g.s.units.iter().find(|u| u.id == id).unwrap();
    assert_eq!((Some(u.k), u.seat), (r.arcane.of(Id::Empress).hire, seat));
}
