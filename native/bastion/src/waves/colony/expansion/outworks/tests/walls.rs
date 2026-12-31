//! What a wall costs, in which order it goes up, and how a breach is filled.
use super::super::line::{Piece, REAR, YARD};
use super::*;
use crate::digest;

/// A court with a yard and the bone yard that walls wait for.
fn ready(r: &Rules) -> Sim {
    let mut g = land(r, 1);
    settle(&mut g, r, B::BONE);
    alone(&mut g);
    assert!(line(&mut g).yard);
    g
}
/// The next look of the colony at its walls.
fn look(g: &mut Sim, r: &Rules) {
    let id = g.s.raider();
    g.s.step = g.s.step.max(colony(g).expansion.outworks.look);
    g.as_seat(id, |g| g.fortify(r))
}
fn finish(g: &mut Sim, r: &Rules) {
    g.s.sites.iter_mut().for_each(|b| b.left = 0);
    g.field.rebuild(&g.s, r)
}
fn stock(g: &mut Sim) -> Goods {
    colony(g).goods
}
#[test]
fn the_wall_goes_up_side_by_side_and_every_piece_is_paid() {
    let (r, _) = setup();
    let mut g = ready(&r);
    let l = line(&mut g);
    let keep = r.colony.stock[r.horde_tier(1.)];
    for side in 0..=YARD {
        let pieces = l.pieces(side, &r.outworks.wall, &g.field);
        let price = |k: Building| r.colony.plot(k).unwrap().goods;
        let cost = [0, 1, 2].map(|i| pieces.iter().map(|o| price(o.k)[i]).sum::<i32>());
        let floor = keep + if side == YARD { r.outworks.wall.reserve } else { 0 };
        colony(&mut g).goods = [cost[0] + floor - 1, cost[1], 0];
        look(&mut g, &r);
        assert_eq!(line(&mut g).paid(), side, "nothing on credit, nothing by halves");
        assert!(pieces.iter().all(|o| g.field.pass(o.p, g.s.acting)));
        let before = g.s.sites.len();
        colony(&mut g).goods = [cost[0] + floor, cost[1] + 2, 9];
        look(&mut g, &r);
        assert_eq!(stock(&mut g), [floor, 2, 9]);
        assert_eq!((g.s.sites.len() - before, line(&mut g).paid()), (pieces.len(), side + 1));
        for (b, o) in g.s.sites[before..].iter().zip(&pieces) {
            assert_eq!((Piece { k: b.k, p: b.p, vertical: b.vertical }, b.ready()), (*o, false))
        }
        finish(&mut g, &r);
    }
    assert_eq!((own(&g, B::MAW).len(), REAR + 2), (3, YARD + 1));
}
#[test]
fn a_breach_stays_open_for_a_while_and_is_then_filled_even_after_a_reload() {
    let (r, _) = setup();
    let mut g = ready(&r);
    let l = line(&mut g);
    enclose(&mut g, &r, &l);
    colony(&mut g).expansion.outworks.line.as_mut().unwrap().court.as_mut().unwrap().paid = l.sides();
    let gate = g.s.sites.iter().position(|b| b.p == l.p).unwrap();
    g.s.sites[gate].hp = 0.;
    quiet(&mut g, &r, 2);
    assert!(g.field.pass(l.p, g.s.acting), "the breach is open to everybody");
    colony(&mut g).goods = [600, 300, 100];
    look(&mut g, &r);
    let since = g.s.step;
    assert_eq!(colony(&mut g).expansion.outworks.mend, since + r.outworks.wall.rebuild * HZ);
    let save = g.save();
    let mut other = land(&r, 1);
    other.load(&r, &save).unwrap();
    assert_eq!(digest::full(&other.s), digest::full(&g.s));
    for g in [&mut g, &mut other] {
        while !own(g, B::MAW).iter().any(|b| b.p == l.p) {
            look(g, &r);
            assert!(g.s.step < since + HZ * 120, "never filled")
        }
        assert!(g.s.step >= since + r.outworks.wall.rebuild * HZ);
    }
    assert_eq!(digest::full(&other.s), digest::full(&g.s));
    let mut forged = colony(&mut g).clone();
    forged.expansion.outworks.line.as_mut().unwrap().out = 3;
    *colony(&mut g) = forged;
    assert!(other.load(&r, &g.save()).is_err());
}
#[test]
fn the_dead_step_aside_and_soldiers_hold_the_ground() {
    let (r, _) = setup();
    let mut g = ready(&r);
    let (id, me, l) = (g.s.raider(), g.s.acting, line(&mut g));
    let spot = l.at(0, 3);
    for p in [spot, spot.offset(0.3, -0.2), l.p] {
        g.s.spawn(&r, id, UnitKind::WALKER, p, true)
    }
    g.s.spawn(&r, me, UnitKind::GUARD, l.at(1, 2), false);
    look(&mut g, &r);
    assert_eq!(line(&mut g).paid(), 0);
    g.s.units.retain(|u| u.seat == id);
    look(&mut g, &r);
    assert_eq!(line(&mut g).paid(), 1);
    assert!(g.s.units.iter().all(|u| g.field.free(u.pos) && u.pos.dist2(l.p) < 40.));
}
#[test]
fn nothing_else_is_built_on_the_court_or_before_its_gate() {
    let (r, _) = setup();
    let mut g = land(&r, 1);
    let (id, l) = (g.s.raider(), line(&mut g));
    let home = l.court.unwrap().nest;
    let k = B::FLESH;
    let half = r.buildings[k].width as f32 * 0.5;
    for angle in 0..48 {
        let spot = g.as_seat(id, |g| {
            let nest = g.s.sites.iter().find(|b| b.id == home).unwrap();
            g.prospect(&r, 0).unwrap().lot(nest, k)
        });
        let Some(Action::Grow { p, .. }) = spot else {
            assert!(angle > 1, "the court left no room for the works");
            break;
        };
        let c = l.court.unwrap().p;
        assert!((p.0 - c.0).abs().max((p.1 - c.1).abs()) >= l.wing as f32 + 2.5 + half);
        stand(&mut g, &r, k, p);
    }
    let c = colony(&mut g);
    assert!(!c.takes(&r, k, l.at(4, 0)) && !c.takes(&r, k, l.at(-3, 0)));
    let order = Action::Grow { site: k, p: l.at(4, 0), home };
    assert!(g.direct_horde(&r, id, order).is_err());
}
#[test]
fn a_lost_nest_takes_its_court_along_and_another_is_marked_out() {
    let (r, _) = setup();
    let mut g = ready(&r);
    let nest = line(&mut g).court.unwrap().nest;
    colony(&mut g).expansion.outworks.mend = 77;
    g.s.sites.iter_mut().find(|b| b.id == nest).unwrap().hp = 0.;
    quiet(&mut g, &r, 2);
    let o = &colony(&mut g).expansion.outworks;
    assert!(o.mend == 0 && o.line.is_none_or(|l| l.court.unwrap().nest != nest));
    assert!(o.look > g.s.step)
}
#[test]
fn without_room_for_a_court_a_gate_with_two_wings_stands_before_a_nest() {
    let (r, _) = setup();
    let mut g = ready(&r);
    colony(&mut g).expansion.outworks.line = None;
    let id = g.s.raider();
    look(&mut g, &r);
    assert!(own(&g, B::MAW).is_empty(), "only while a boss is bred or out");
    // Somewhere that no wall wants.
    let p = g.s.base(g.s.acting).unwrap().p.offset(20., 0.);
    breed(&mut g, &r, p);
    colony(&mut g).goods = [600, 300, 100];
    for _ in 0..12 {
        look(&mut g, &r);
        if colony(&mut g).expansion.outworks.line.is_some() {
            break;
        }
    }
    let l = line(&mut g);
    let wing = r.outworks.wall.wing[r.horde_tier(1.)];
    assert!(l.court.is_none() && l.wing == wing);
    assert_eq!((own(&g, B::MAW).len(), own(&g, B::RAMPART).len()), (1, 2 * wing as usize));
    let mut walls = g.s.sites.iter().filter(|b| b.seat == id && b.k.wall());
    assert!(walls.all(|b| g.field.cells[b.p.cell()] == b.id || g.changed));
}
