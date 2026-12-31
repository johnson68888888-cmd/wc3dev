//! The dead of a night event need ground from which the town can be reached.
use super::*;
#[test]
fn the_night_puts_nobody_into_a_pocket_without_a_way_out() {
    let (r, mut g) = setup();
    front(&mut g, &r, 2, 3);
    let p = g.field.lanes.row(0)[0];
    let count = |g: &mut Sim| {
        g.s.units.clear();
        for _ in 0..60 {
            g.night_unit(&r, g.s.raider(), UnitKind::WALKER, p, 3)
        }
        (g.s.units.len(), g.s.units.iter().filter(|u| u.pos.0 > p.0).count())
    };
    let open = count(&mut g);
    assert!(open.1 > 0 && open.0 > open.1);
    let east = |i: usize| P::center(i).0 > p.0 - 0.6;
    g.field.dist.iter_mut().enumerate().filter(|(i, _)| east(*i)).for_each(|(_, d)| *d = u16::MAX);
    let road = p.cell();
    g.field.dist[road] = 1;
    let shut = count(&mut g);
    assert!(shut.0 > 0);
    assert!(g.s.units.iter().all(|u| u.pos.cell() == road || !east(u.pos.cell())));
    g.field.dist.fill(u16::MAX);
    assert!(count(&mut g).1 > 0, "a town behind closed walls still has its night");
}
