//! All parts of the camp in one ordinary match that nobody helps: troops, disciplines, a boss, walls, guns and supply.
use super::camp::colony;
use super::*;
use crate::seats::{Lobby, lobby::Town};
use std::collections::BTreeSet;

/// A commander of the third grade defends the city against a director of the hard level.
fn contest(r: &Rules, key: usize) -> Sim {
    let lobby = Lobby {
        key,
        p: r.maps[key].home,
        level: r.levels[2].v,
        sky: 0,
        fog: true,
        waves: true,
        split: false,
        rivals: false,
        towns: vec![Town { team: 1, human: false, level: 3, color: [255, 100, 0], start: 0 }],
    };
    let mut g = Sim { data: "out/data".into(), ..Default::default() };
    let mode = lobby.assemble(r).unwrap();
    g.enter_map(r, mode, lobby.key, lobby.level, lobby.fog, lobby.sky).unwrap();
    g
}
/// What the camp has shown so far.
#[derive(Default)]
struct Seen {
    troops: BTreeSet<UnitKind>,
    sites: BTreeSet<Building>,
    boss: Option<Body>,
}
impl Seen {
    fn look(&mut self, g: &Sim, r: &Rules) {
        let id = g.s.raider();
        for u in g.s.units.iter().filter(|u| u.seat == id && u.alive() && r.colony.trains(u.k)) {
            if r.temple_of(u.k).is_some() { self.boss = Some(*u) } else { self.troops.extend([u.k]) }
        }
        self.sites.extend(g.s.sites.iter().filter(|b| b.seat == id && b.ready()).map(|b| b.k));
    }
}
/// Whoever leaves a works or a temple can walk to the city, whatever walls went up.
fn doors_lead_out(g: &mut Sim, r: &Rules) {
    let c = colony(g).clone();
    let id = g.s.raider();
    for b in g.s.sites.iter().filter(|b| b.seat == id && b.ready() && r.colony.recipe(b.k).is_some()) {
        let q = g.doorstep(r, &c, b);
        let i = q.cell();
        assert!(g.field.cells[i] != 0 || g.field.dist[i] != u16::MAX, "{} is shut in at {q:?}", r.site_key(b.k));
    }
}
#[test]
fn troops_rites_and_walls_share_one_camp_and_the_match_goes_on_the_same_from_a_save() {
    let (r, _) = setup();
    let mut g = contest(&r, 0);
    let mut seen = Seen::default();
    let mut half = String::new();
    while g.s.end == 0 && g.s.step < 1000 * HZ {
        g.step(&r);
        g.s.events.rows.clear();
        if g.s.step == 700 * HZ {
            half = g.save();
        }
        if g.s.step.is_multiple_of(HZ) {
            seen.look(&g, &r);
            doors_lead_out(&mut g, &r);
        }
    }
    let camp = r.colony.plots.iter().map(|p| p.site).filter(|k| seen.sites.contains(k)).count();
    println!("end={} step={} troops={} buildings={camp}", g.s.end, g.s.step, seen.troops.len());
    // Most of what the camp can have, bought with what it earns itself.
    assert!(camp >= 24 && seen.troops.len() >= 8 && seen.boss.is_some());
    let parts = [B::RAMPART, B::MAW, B::SALVAGE, B::ROSTRUM];
    assert!(parts.iter().all(|k| seen.sites.contains(k)) && colony(&mut g).known().len() >= 2);
    let mut other = Sim { data: "out/data".into(), ..Default::default() };
    other.load(&r, &half).unwrap();
    while other.s.step < g.s.step && other.s.end == 0 {
        other.step(&r);
        other.s.events.rows.clear();
    }
    assert_eq!(digest::full(&other.s), digest::full(&g.s));
}
