//! Forge power grid and tower tests.
use super::*;
use crate::{lab::*, tests::setup};

fn shown(r: &Rules, id: Mech) -> Sim {
    let (_, mut g) = setup();
    let text = format!(r#"{{"site":{},"play":"attack"}}"#, r.sky.yard.plan(id).site.index());
    g.exhibit(r, serde_json::from_str::<Exhibit>(&text).unwrap()).unwrap();
    g
}
/// A finished machine of the player `off` metres from his keep.
fn raised(r: &Rules, g: &mut Sim, id: Mech, off: (f32, f32)) -> u32 {
    let k = r.sky.yard.plan(id).site;
    let (seat, n, p) = (g.s.acting, g.s.next(), g.s.keep_of(g.s.acting).offset(off.0, off.1));
    g.s.sites.push(Site { seat, id: n, k, p, hp: r.buildings[k].hp, ..Site::default() });
    n
}
fn run(g: &Sim, id: u32) -> bool {
    g.s.plant(id).unwrap().run
}
#[test]
fn every_tower_of_the_forge_strikes() {
    let (r, _) = setup();
    use Omen::*;
    let own: [(Mech, &[Omen]); 10] = [
        (T01, &[Muzzle, Boom]),
        (T02, &[Tracer]),
        (T03, &[Rail, Spark, Pock]),
        (T04, &[Fork]),
        (T05, &[Chain]),
        (T06, &[Lance]),
        (T07, &[Muzzle, Boom]),
        (T08, &[Muzzle, Boom]),
        (T09, &[Lift, Boom]),
        (T10, &[Doom, Nova]),
    ];
    for (id, wanted) in own {
        let mut g = shown(&r, id);
        let (mut seen, mut hurt) = (BTreeSet::new(), false);
        for _ in 0..HZ * 14 {
            g.step(&r);
            seen.extend(g.s.war_of_forge.notes.iter().map(|n| n.kind));
            hurt |= g.s.units.iter().any(|u| g.s.enemy(u.seat) && u.hit == g.s.step);
        }
        assert!(hurt, "{id:?} strikes nobody");
        for sign in wanted {
            assert!(seen.contains(sign), "{id:?} never shows {sign:?}")
        }
    }
}
#[test]
fn the_grid_feeds_shields_before_towers_and_spares_nobody_without_current() {
    let (r, mut g) = setup();
    let [gun, ward] = [raised(&r, &mut g, T01, (9., 0.)), raised(&r, &mut g, P06, (0., 12.))];
    g.step(&r);
    assert!(!run(&g, gun) && !run(&g, ward), "nothing gives current yet");
    let plant = raised(&r, &mut g, P01, (-10., 0.));
    let other = raised(&r, &mut g, P01, (-10., 6.));
    for _ in 0..HZ * 6 {
        g.step(&r)
    }
    let seat = g.s.acting;
    let need = -r.sky.yard.plan(P06).power - r.sky.yard.plan(T01).power;
    let made = 2 * r.sky.yard.plan(P01).power;
    assert_eq!(g.s.grid(&r, seat).made, made);
    assert_eq!(g.s.grid(&r, seat).asked, need);
    assert!(run(&g, ward) && run(&g, gun) == (need <= made));
    let more: Vec<u32> = (0..8).map(|k| raised(&r, &mut g, T01, (9., 4. + 4. * k as f32))).collect();
    g.step(&r);
    assert!(run(&g, ward), "the shield keeps its current");
    assert!(more.iter().any(|id| !run(&g, *id)), "somebody goes without");
    let cut = more.iter().find(|id| !run(&g, **id)).copied().unwrap();
    for id in more.iter().chain([&gun]).filter(|id| **id != cut) {
        g.switch(*id, false).unwrap()
    }
    assert!(g.switch(plant, false).is_err(), "a power plant has no switch");
    for _ in 0..HZ * 6 {
        g.step(&r)
    }
    assert!(run(&g, cut) && !run(&g, gun));
    g.s.sites.retain(|b| b.id != plant && b.id != other);
    g.step(&r);
    assert!(!run(&g, cut) && !run(&g, ward))
}
#[test]
fn a_shield_takes_all_of_a_blow_breaks_and_returns() {
    let (r, mut g) = setup();
    let ward = raised(&r, &mut g, P06, (3., 7.));
    for k in 0..2 {
        raised(&r, &mut g, P02, (-10., 5. * k as f32));
    }
    let d = r.sky.yard.ward.clone();
    for _ in 0..HZ * 3 {
        g.step(&r)
    }
    assert!(g.s.plant(ward).unwrap().shut());
    let keep = g.s.sites.iter().position(|b| b.k == CC).unwrap();
    let (before, mut out) = (g.s.sites[keep].hp, Events::default());
    let strike = |g: &mut Sim, power: f32, out: &mut Events| {
        let step = g.s.step;
        g.s.sites[keep].damage(step, power, out)
    };
    strike(&mut g, 100., &mut out);
    assert_eq!(g.s.sites[keep].hp, before);
    g.step(&r);
    assert!((g.s.plant(ward).unwrap().left - (d.bears - 100.)).abs() < 0.1);
    strike(&mut g, d.bears, &mut out);
    g.step(&r);
    assert!(g.s.plant(ward).unwrap().gone > 0. && g.s.war_of_forge.notes.iter().any(|n| n.kind == Omen::Burst));
    strike(&mut g, 100., &mut out);
    assert!(g.s.sites[keep].hp < before, "a broken shield covers nobody");
    for _ in 0..((d.down + d.close + 1.) * HZ as f32) as usize {
        g.step(&r)
    }
    assert!(g.s.plant(ward).unwrap().shut())
}
#[test]
fn a_station_mends_and_an_overloader_drives() {
    let (r, mut g) = setup();
    raised(&r, &mut g, P02, (-10., 0.));
    raised(&r, &mut g, P03, (9., 0.));
    let [post, gun] = [raised(&r, &mut g, P04, (9., 7.)), raised(&r, &mut g, T01, (12., 3.))];
    g.step(&r);
    let i = g.s.sites.iter().position(|b| b.id == gun).unwrap();
    g.s.sites[i].hp = 500.;
    for _ in 0..HZ * 5 {
        g.step(&r)
    }
    assert!(g.s.sites[i].hp > 540., "{}", g.s.sites[i].hp);
    g.overdrive(&r, post).unwrap();
    assert!(g.overdrive(&r, post).is_err(), "it has to cool down");
    g.step(&r);
    assert!(g.s.plant(gun).unwrap().over);
    for _ in 0..HZ * 11 {
        g.step(&r)
    }
    assert!(!g.s.plant(gun).unwrap().over)
}
#[test]
fn pylons_shock_whoever_stands_between_them() {
    let (r, _) = setup();
    let mut g = shown(&r, P05);
    let mut slowed = false;
    for _ in 0..HZ * 5 {
        g.step(&r);
        slowed |= g.s.units.iter().any(|u| u.condition.shocked > g.s.step)
    }
    assert_eq!(g.s.fences(&r).len(), 1);
    assert!(slowed && g.s.war_of_forge.notes.iter().any(|n| n.kind == Omen::Shock))
}
#[test]
fn machines_wait_for_the_works_and_survive_a_save() {
    let (r, g) = setup();
    for w in &r.sky.yard.works {
        assert!(g.s.contract_building(&r, w.site).is_err(), "{:?} is open to all", w.id);
        let cap = match w.id {
            P04 | P06 => 2,
            T10 => 1,
            _ => 0,
        };
        assert_eq!(r.buildings[w.site].cap, cap)
    }
    let mut g = shown(&r, T09);
    for _ in 0..HZ * 5 {
        g.step(&r)
    }
    let text = serde_json::to_string(&g.s.war_of_forge).unwrap();
    let back: War = serde_json::from_str(&text).unwrap();
    assert_eq!(serde_json::to_string(&back).unwrap(), text)
}
#[test]
fn a_machine_fells_the_trees_on_its_ground_and_a_house_does_not() {
    use crate::probe::Placement;
    let (r, mut g) = setup();
    let k = r.sky.yard.plan(T01).site;
    let size = r.buildings[k].dims(false);
    let home = g.s.keep_of(g.s.acting);
    let snap = |v: f32, w: i32| math::floor(v) + (w % 2) as f32 * 0.5;
    // The nearest free spot with a tree set on it.
    let open = |g: &Sim, p: P| g.ground_test(&r, k, p, false, false).is_ok();
    let spot = (4..16)
        .flat_map(|x| (-9..10).map(move |z| (x, z)))
        .map(|(x, z)| P(snap(home.0 + x as f32, size.0), snap(home.1 + z as f32, size.1)))
        .find(|p| open(&g, *p))
        .unwrap();
    let cell = crate::space::footprint(spot, size).next().unwrap();
    let tree = g.s.trees.len();
    g.s.trees.push(Tree { p: P::center(cell), stock: 9 });
    g.field.rebuild(&g.s, &r);
    assert!(open(&g, spot), "a tree is in its way");
    let small = r.buildings.iter().position(|d| !d.contract && d.dims(false) == (1, 1)).map(Building::at);
    if let Some(small) = small {
        assert!(g.ground_test(&r, small, P::center(cell), false, false).is_err(), "it stands on a tree")
    }
    let id = g.erect_free(&r, k, spot);
    assert_eq!((g.s.trees[tree].stock, g.field.cells[cell]), (0, id));
}
