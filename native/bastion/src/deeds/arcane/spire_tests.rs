//! Court tower targeting and resource tests.
use super::*;
use crate::{lab::*, tests::setup};

fn shown(r: &Rules, id: Tower) -> Sim {
    let (_, mut g) = setup();
    let text = format!(r#"{{"site":{},"play":"attack"}}"#, r.arcane.plan(id).site.index());
    g.exhibit(r, serde_json::from_str::<Exhibit>(&text).unwrap()).unwrap();
    g
}
/// A finished tower of the player `off` metres from his keep.
fn raised(r: &Rules, g: &mut Sim, id: Tower, off: (f32, f32)) -> u32 {
    let k = r.arcane.plan(id).site;
    let (seat, n, p) = (g.s.acting, g.s.next(), g.s.keep_of(g.s.acting).offset(off.0, off.1));
    g.s.sites.push(Site { seat, id: n, k, p, hp: r.buildings[k].hp, ..Site::default() });
    n
}
fn spire(g: &Sim, id: Tower) -> &Spire {
    g.s.realm.spires.iter().find(|s| s.kind == id).unwrap()
}
#[test]
fn every_tower_of_the_court_strikes() {
    let (r, _) = setup();
    use Sign::*;
    let own: [(Tower, &[Sign]); 5] = [
        (Tower::Ember, &[CastT02, Breath]),
        (Tower::Storm, &[CastT03, StormEye, SkyBolt]),
        (Tower::Rime, &[CastT04, Comet, Glacier]),
        (Tower::Lance, &[CastT05, Scar, Swelling, Upheaval]),
        (Tower::Doom, &[CastT07, Omen, Doom, Cataclysm]),
    ];
    for (id, wanted) in own {
        let mut g = shown(&r, id);
        let (mut seen, mut hurt) = (BTreeSet::new(), false);
        let whole = if id == Tower::Doom { 60 } else { 12 };
        for _ in 0..HZ * whole {
            g.step(&r);
            seen.extend(g.s.realm.notes.iter().map(|n| n.kind));
            hurt |= g.s.units.iter().any(|u| g.s.enemy(u.seat) && u.hit == g.s.step);
        }
        assert!(hurt, "{id:?} strikes nobody");
        for sign in wanted {
            assert!(seen.contains(sign), "{id:?} never shows {sign:?}")
        }
    }
}
#[test]
fn a_spring_hands_frost_to_lightning_and_feeds_the_high_tower() {
    let (r, _) = setup();
    let mut g = shown(&r, Tower::Spring);
    let mut most = 0;
    for _ in 0..HZ * 30 {
        g.step(&r);
        most = most.max(spire(&g, Tower::Spring).fed)
    }
    assert!(most > 0, "no pairing ever fed the spring");
    let (_, mut g) = setup();
    let high = raised(&r, &mut g, Tower::Doom, (12., 0.));
    raised(&r, &mut g, Tower::Spring, (20., 0.));
    g.step(&r);
    g.s.realm.spires.iter_mut().find(|s| s.kind == Tower::Spring).unwrap().fed = 2;
    g.step(&r);
    assert_eq!(spire(&g, Tower::Spring).fed, 0);
    let (joined, full) = g.s.spire_note(&r, high).unwrap();
    assert!(joined == 1 && (0.5..0.6).contains(&full), "{joined} {full}")
}
#[test]
fn a_barrier_covers_the_town_breaks_and_returns() {
    let (r, _) = setup();
    let (_, mut g) = setup();
    let id = raised(&r, &mut g, Tower::Barrier, (9., 0.));
    g.step(&r);
    g.step(&r);
    let (step, mut out) = (g.s.step, Events::default());
    let keep = g.s.sites.iter().position(|b| b.k == CC).unwrap();
    let before = g.s.sites[keep].hp;
    g.s.sites[keep].damage(step, 100., &mut out);
    assert!((before - g.s.sites[keep].hp - 100. * (1. - HOLDS)).abs() < 0.1);
    g.step(&r);
    assert!((g.s.spire_note(&r, id).unwrap().1 - (dome::BEARS - 100. * HOLDS)).abs() < 0.1);
    g.s.realm.wards[0].held = dome::BEARS;
    g.step(&r);
    g.step(&r);
    assert!(g.s.realm.wards.is_empty(), "it breaks");
    assert!(g.s.realm.notes.iter().any(|n| n.kind == Sign::Backlash));
    for _ in 0..(dome::BACK * HZ as f32) as usize {
        g.step(&r)
    }
    assert_eq!(g.s.realm.wards.len(), 1, "it returns");
    g.s.sites.retain(|b| b.id != id);
    g.step(&r);
    assert!(g.s.realm.wards.is_empty() && g.s.realm.spires.is_empty(), "it falls with its tower")
}
#[test]
fn the_towers_wait_for_the_college() {
    let (r, g) = setup();
    for t in &r.arcane.towers {
        assert!(g.s.contract_building(&r, t.site).is_err(), "{:?} is open to all", t.id);
        assert_eq!(
            r.buildings[t.site].cap,
            [0, 2, 1][(t.id == Tower::Barrier) as usize + 2 * (t.id == Tower::Doom) as usize]
        )
    }
}
