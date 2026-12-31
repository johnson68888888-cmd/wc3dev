//! The three guns: what their shots do besides the damage, and where the colony puts them.
use super::*;
use crate::kinds::Projectile;

/// A gun with a clear view, and guards at the given distances from the first one it aims at.
fn range(r: &Rules, k: Building, gaps: &[f32]) -> (Sim, Vec<u32>) {
    let mut g = land(r, 1);
    alone(&mut g);
    let me = g.s.acting;
    let city = g.s.base(me).unwrap().p;
    g.s.sites.retain(|b| b.k == CC || nest(b.k));
    let open = |p: P| (0..8).all(|j| g.field.free(city.along(p.0, 14. + j as f32)));
    let angle = (0..60).map(|j| j as f32 * 0.1).find(|&a| open(P(a, 0.))).unwrap();
    let gun = city.along(angle, 21.);
    let mark = city.along(angle, 16.);
    stand(&mut g, r, k, gun);
    let side = angle + std::f32::consts::FRAC_PI_2;
    let ids = gaps
        .iter()
        .map(|&d| {
            g.s.spawn(r, me, UnitKind::GUARD, mark.along(side, d), false);
            let u = g.s.units.last_mut().unwrap();
            (u.max, u.hp, u.hold) = (1e5, 1e5, true);
            u.id
        })
        .collect();
    g.near.rebuild(&g.s.units);
    (g, ids)
}
fn shoot(g: &mut Sim, r: &Rules) -> Missile {
    for _ in 0..HZ * 6 {
        quiet(g, r, 1);
        if let Some(m) = g.s.shots.iter().find(|m| matches!(m.kind, Projectile::Camp(_))) {
            return *m;
        }
    }
    panic!("no shot")
}
fn loss(g: &Sim, id: u32) -> f32 {
    1e5 - g.s.units.iter().find(|u| u.id == id).unwrap().hp
}
#[test]
fn a_blast_does_half_to_those_beside_its_mark() {
    let (r, _) = setup();
    for k in [B::SPEWER, B::HURLER] {
        let (mut g, ids) = range(&r, k, &[0., 1.2, 9.]);
        let m = shoot(&mut g, &r);
        assert_eq!(m.kind, Projectile::Camp(k));
        g.s.units.iter_mut().for_each(|u| u.hp = u.max);
        g.as_seat(m.seat, |g| {
            g.s.shots.clear();
            g.s.shots.push(Missile { due: g.s.step, id: ids[0], dst: m.dst, ..m });
            let p = g.s.units.iter().find(|u| u.id == ids[0]).unwrap().pos;
            g.s.shots[0].dst = p;
            g.impacts(&r)
        });
        let [mark, beside, far] = [0, 1, 2].map(|i| loss(&g, ids[i]));
        assert!(mark > 0. && far == 0., "{mark} {beside} {far}");
        assert!((beside * 2. - mark).abs() < 1e-2, "{mark} {beside}");
    }
}
#[test]
fn the_binder_slows_its_mark_for_two_seconds() {
    let (r, _) = setup();
    let (mut g, ids) = range(&r, B::BINDER, &[0.]);
    let free = g.driven(&r, &g.s.units[0]);
    let m = shoot(&mut g, &r);
    while loss(&g, ids[0]) == 0. {
        quiet(&mut g, &r, 1);
        assert!(g.s.step <= m.due + 1)
    }
    let struck = g.s.step;
    assert_eq!(g.driven(&r, &g.s.units[0]), free * r.legion.ail.bind);
    g.s.sites.retain(|b| b.k != B::BINDER);
    quiet(&mut g, &r, 2 * HZ);
    assert_eq!(r.buildings[B::BINDER].bind, 2.);
    assert_eq!(g.driven(&r, &g.s.units[0]), free, "{struck}");
}
#[test]
fn guns_stand_apart_beside_the_gate_up_to_the_number_of_the_level() {
    let (r, _) = setup();
    let mut g = land(&r, 1);
    for k in [B::BONE, B::SOUL] {
        settle(&mut g, &r, k);
    }
    alone(&mut g);
    let (id, l) = (g.s.raider(), line(&mut g));
    enclose(&mut g, &r, &l);
    let armed = |g: &Sim| -> Vec<P> {
        g.s.sites.iter().filter(|b| b.seat == id && r.buildings[b.k].range > 0.).map(|b| b.p).collect()
    };
    let tier = r.horde_tier(1.);
    colony(&mut g).goods = [r.outworks.guns.stock[tier] + r.colony.plot(B::BINDER).unwrap().goods[0] - 1, 300, 90];
    g.as_seat(id, |g| g.defend(&r, Some(&l)));
    assert!(armed(&g).is_empty(), "the reserve of the guns stays");
    for turn in 0..60 {
        g.s.step += r.outworks.wall.retry * HZ;
        colony(&mut g).goods = [440, 200, 90];
        g.as_seat(id, |g| g.defend(&r, Some(&l)));
        g.s.sites.iter_mut().for_each(|b| b.left = 0);
        g.field.rebuild(&g.s, &r);
        assert!(turn > 0 || armed(&g).len() == 1);
    }
    let guns = armed(&g);
    assert_eq!(guns.len(), r.outworks.guns.max[tier]);
    for (i, p) in guns.iter().enumerate() {
        assert!(guns[..i].iter().all(|q| p.dist2(*q) >= math::square(r.outworks.guns.clearance)));
        assert!(!l.claims(*p, (2, 2), &r.outworks.wall));
    }
    colony(&mut g).goods = [640, 290, 90];
    let full = colony(&mut g).goods;
    for _ in 0..12 {
        g.s.step += r.outworks.wall.retry * HZ;
        colony(&mut g).goods = full;
        g.as_seat(id, |g| g.defend(&r, None));
    }
    assert!(armed(&g).len() > r.outworks.guns.max[tier], "full stores pay for more");
}
#[test]
fn a_blast_of_a_gun_leaves_the_neighbours_of_a_building_alone() {
    let (r, _) = setup();
    let (mut g, _) = range(&r, B::HURLER, &[]);
    let (me, foe) = (g.s.acting, g.s.raider());
    let p = g.s.base(me).unwrap().p.offset(-20., 0.);
    let ids: Vec<u32> = [0., 1.]
        .iter()
        .map(|x| {
            let id = g.s.next();
            g.s.sites.push(Site { seat: me, id, k: B::WOOD, p: p.offset(*x, 0.), hp: 500., ..Default::default() });
            id
        })
        .collect();
    let d = &r.buildings[B::HURLER];
    let now = g.s.step;
    let shell = Missile {
        seat: foe,
        shooter: 0,
        src: p,
        dst: p,
        high: d.high,
        arc: d.arc,
        due: now,
        fired: now,
        damage: d.damage,
        attack: d.attack,
        id: ids[0],
        splash: d.splash,
        kind: Projectile::Camp(B::HURLER),
        critical: false,
    };
    g.as_seat(foe, |g| {
        g.s.shots = vec![shell];
        g.impacts(&r)
    });
    let hp = |id| g.s.sites.iter().find(|b| b.id == id).unwrap().hp;
    assert!(hp(ids[0]) < 500. && hp(ids[1]) == 500.)
}
