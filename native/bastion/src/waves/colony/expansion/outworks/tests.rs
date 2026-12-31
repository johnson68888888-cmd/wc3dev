//! The outworks in real expeditions with the switch on. Whatever another part of the camp would have to raise first is
//! simply set down.
use super::super::rites::Discipline;
use super::line::Line;
use super::*;
use crate::tests::{Book, setup};
mod guns;
mod marshal;
mod supply;
mod walls;
mod ways;

fn wide() -> Book {
    let (mut r, _) = setup();
    r.colony.expansion = true;
    r
}
/// A land with a rich colony that knows both disciplines and has the works that walls wait for.
fn land(r: &Rules, key: usize) -> Sim {
    let mut g = Sim { data: "out/data".into(), ..Default::default() };
    g.expedition(r, key, r.maps[key].home, 1., true, 0).unwrap();
    g.step(r);
    colony(&mut g).goods = [600, 300, 160];
    colony(&mut g).expansion.rites.known = vec![Discipline::Blood, Discipline::Armour];
    g
}
fn colony(g: &mut Sim) -> &mut Colony {
    let id = g.s.raider();
    g.s.seats[id].colony.as_mut().unwrap()
}
fn line(g: &mut Sim) -> Line {
    colony(g).expansion.outworks.line.expect("a court")
}
fn own(g: &Sim, k: Building) -> Vec<&Site> {
    let id = g.s.raider();
    g.s.sites.iter().filter(|b| b.seat == id && b.k == k && b.hp > 0.).collect()
}
/// A finished building of the camp, whatever is there.
fn stand(g: &mut Sim, r: &Rules, k: Building, p: P) -> u32 {
    let (seat, id) = (g.s.raider(), g.s.next());
    g.s.sites.push(Site { seat, id, k, p, hp: r.buildings[k].hp, ..Default::default() });
    if r.buildings[k].zone > 0. {
        let size = r.buildings[k].zone;
        colony(g).rot.push(Claim { owner: id, p, size, grown: size, since: 0, lost: 0 })
    }
    g.field.rebuild(&g.s, r);
    id
}
/// The same on ground that the colony would choose for it.
fn settle(g: &mut Sim, r: &Rules, k: Building) -> u32 {
    let seat = g.s.raider();
    let spot = g.as_seat(seat, |g| {
        let land = g.prospect(r, 0).unwrap();
        land.homes.iter().find_map(|h| land.lot(h, k))
    });
    let Some(Action::Grow { p, .. }) = spot else { panic!("no ground for {}", r.site_key(k)) };
    stand(g, r, k, p)
}
/// All sides of the wall at once.
fn enclose(g: &mut Sim, r: &Rules, line: &Line) {
    let all: Vec<_> = (0..line.sides()).flat_map(|k| line.pieces(k, &r.outworks.wall, &g.field)).collect();
    for o in all {
        let (seat, id) = (g.s.raider(), g.s.next());
        let hp = r.buildings[o.k].hp;
        g.s.sites.push(Site { seat, id, k: o.k, p: o.p, hp, vertical: o.vertical, ..Default::default() })
    }
    g.field.rebuild(&g.s, r)
}
fn alone(g: &mut Sim) {
    g.s.units.clear();
    g.s.wilderness.clear();
    g.s.camps.iter_mut().for_each(|c| c.left = 0);
    g.near.rebuild(&g.s.units)
}
fn quiet(g: &mut Sim, r: &Rules, steps: u32) {
    for _ in 0..steps {
        g.step(r);
        g.s.events.rows.clear()
    }
}
/// The first boss begins to grow in a temple that is set down at `p`.
fn breed(g: &mut Sim, r: &Rules, p: P) {
    let road = &r.rites.branches[0];
    let temple = stand(g, r, road.temple, p);
    let c = colony(g);
    c.expansion.rites.known.push(road.rite);
    c.goods = [600, 300, 200];
    g.direct_horde(r, g.s.raider(), Action::Brood { temple }).unwrap()
}
