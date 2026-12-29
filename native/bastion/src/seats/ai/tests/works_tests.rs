//! Run the actual priority list with a funded city, advancing only the supply built by each order.
use super::*;
use crate::{
    deeds::{arcane::Tower, sky::Mech},
    seats::deputy::Plot,
    tests::setup,
};
mod orders_tests;
mod replay_tests;

fn town() -> (crate::tests::Book, Sim) {
    let (r, mut g) = setup();
    prepare(&r, &mut g);
    (r, g)
}
fn prepare(r: &Rules, g: &mut Sim) {
    g.s.step = 1;
    g.s.trip = Some(r.maps[5].trip(5, false, 0));
    let seat = g.s.acting;
    let a = &mut g.s.seats[seat];
    a.gold = 30000;
    a.wood = 30000;
    for city in &mut g.s.seats.0 {
        city.frontier.claims.resize(r.maps[5].layer.sites.len(), Default::default());
    }
    g.s.camps.resize(r.maps[5].layer.camps.len(), Default::default());
    g.s.trees.clear();
    g.field.rebuild(&g.s, r);
}
fn hold(g: &mut Sim, r: &Rules, skin: &str, own: bool) {
    let i = r.maps[5].layer.sites.iter().position(|d| d.skin == skin).unwrap();
    g.s.seats[g.s.acting].frontier.claims[i].own = own;
}
fn defeat(g: &mut Sim, r: &Rules, lord: &str) {
    let i = r.maps[5].layer.camps.iter().position(|d| d.id.as_deref() == Some(lord)).unwrap();
    g.s.camps[i].chief = 1;
    g.s.camps[i].left = 0;
}
fn choose(g: &Sim, r: &Rules, cursor: u32, cash: &mut (i32, i32)) -> Option<Plot> {
    let pace = Pace::for_level(3);
    let mut plan = Plan { turns: cursor + 1, ..Default::default() };
    let mut view = View::gather(g, r, &pace, &mut plan).unwrap();
    view.income[1] = r.siege.defenses.wood;
    city::works::choose(&view, cash)
}
fn next(g: &Sim, r: &Rules, cursor: u32) -> Option<Plot> {
    choose(g, r, cursor, &mut (5000, 5000))
}
fn build(g: &mut Sim, r: &Rules, plot: Plot) {
    let a = &g.s.seats[g.s.acting];
    let d = &r.buildings[plot.k];
    let expected = (a.gold - d.gold, a.wood - d.wood);
    g.build(r, plot.k, plot.p, false).unwrap();
    let a = &g.s.seats[g.s.acting];
    assert_eq!((a.gold, a.wood), expected);
    let site = g.s.sites.last_mut().unwrap();
    site.left = 0;
    site.hp = d.hp;
}
fn sequence(g: &mut Sim, r: &Rules, phase: u32) -> Vec<Building> {
    let mut result = vec![];
    for turn in 0..80 {
        if let Some(plot) = next(g, r, turn * 3 + phase) {
            build(g, r, plot);
            result.push(plot.k);
        }
    }
    result
}
#[test]
fn every_forge_step_counts_great_guns_and_leaves_spare_current() {
    use Mech::*;
    let (r, mut g) = town();
    g.s.difficulty = r.levels[4].v;
    hold(&mut g, &r, "sky-works", true);
    hold(&mut g, &r, "sky-shrine", true);
    defeat(&mut g, &r, "sky-emperor");
    let mut power = r.sky.yard.shrine;
    let ids: Vec<_> = sequence(&mut g, &r, 0)
        .iter()
        .map(|&k| {
            let w = r.sky.yard.work(k).unwrap();
            power += w.power;
            assert!(power >= 4);
            w.id
        })
        .collect();
    // The second reactor misses its first plot. A smaller gun fits and keeps the reserve.
    assert_eq!(ids, [T02, T05, P02, P03, T01, P06, T07, T04, P02, T10, P04, T09, T02, P02, T05, T01]);
}
#[test]
fn basic_forge_filters_the_rotation_and_never_uses_the_shrine_without_the_works() {
    use Mech::*;
    let (r, mut g) = town();
    hold(&mut g, &r, "sky-shrine", true);
    assert!(next(&g, &r, 0).is_none());
    hold(&mut g, &r, "sky-shrine", false);
    hold(&mut g, &r, "sky-works", true);
    let ids: Vec<_> = sequence(&mut g, &r, 0).iter().map(|&k| r.sky.yard.work(k).unwrap().id).collect();
    assert_eq!(ids, [P01, T02, T01, P01, P03, T07, P01, T03, T02]);
}
#[test]
fn court_well_barrier_and_doom_are_unique_and_the_master_is_required() {
    use Tower::*;
    let (r, mut g) = town();
    g.s.difficulty = r.levels[4].v;
    hold(&mut g, &r, "arcane-college", true);
    let ids: Vec<_> = sequence(&mut g, &r, 1).iter().map(|&k| r.arcane.tower(k).unwrap().id).collect();
    assert_eq!(ids, [Rime, Spring, Storm, Ember, Barrier, Lance, Rime, Storm]);
    let well = &r.arcane.plan(Spring);
    let p = g.s.sites.iter().find(|b| b.k == well.site).unwrap().p;
    assert!(g.s.sites.iter().any(|b| b.k == r.arcane.plan(Rime).site && p.dist2(b.p) <= math::square(well.ground)));
    defeat(&mut g, &r, "arcane-lord");
    assert_eq!(sequence(&mut g, &r, 1), [r.arcane.plan(Doom).site]);
}
#[test]
fn counts_use_wave_and_horde_tier_independent_of_commander_level() {
    let (mut r, _) = town();
    let d = &r.siege.defenses;
    for tier in 0..5 {
        let tier = r.horde_tier(r.levels[tier].v);
        for wave in 0..=12 {
            assert_eq!(d.machines.target(tier, wave), [4, 5, 6, 8, 10][tier] + wave as usize / 3);
            assert_eq!(d.spires.target(tier, wave), [2, 3, 4, 5, 6][tier] + wave as usize / 4);
        }
    }
    r.siege.defenses.machines.grow = 0;
    assert!(r.verify().is_err());
    r.siege.defenses.machines.grow = 3;
    r.siege.defenses.spires.line[0] = Building::HOUSE;
    assert!(r.verify().is_err());
}
#[test]
fn wait_for_power_then_replace_a_lost_plant_and_stop_after_loss_of_the_site() {
    let (r, mut g) = town();
    for cursor in 0..9 {
        assert!(next(&g, &r, cursor).is_none());
    }
    hold(&mut g, &r, "sky-works", true);
    let plant = next(&g, &r, 0).unwrap();
    assert_eq!(plant.k, r.sky.yard.plan(Mech::P01).site);
    g.build(&r, plant.k, plant.p, false).unwrap();
    for cursor in 1..10 {
        assert!(next(&g, &r, cursor).is_none());
    }
    g.s.sites.last_mut().unwrap().left = 0;
    let gun = next(&g, &r, 12).unwrap();
    build(&mut g, &r, gun);
    g.s.sites.retain(|b| b.k != plant.k);
    g.field.rebuild(&g.s, &r);
    assert_eq!(next(&g, &r, 15).unwrap().k, plant.k);
    hold(&mut g, &r, "sky-works", false);
    assert!(next(&g, &r, 15).is_none());
    hold(&mut g, &r, "arcane-college", true);
    assert!(next(&g, &r, 16).is_some());
    hold(&mut g, &r, "arcane-college", false);
    assert!(next(&g, &r, 16).is_none());
}
