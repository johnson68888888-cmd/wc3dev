//! Every building and troop of the camp can be had by the ordinary orders.
use super::expansion::rites::Discipline;
use super::*;

/// The camp of the web game (COLONY_KEYS and FACTORIES in games/bastion3d/src/data/horde-sites.ts).
const WORKS: &str = "S01 S03 S05 B01 B02 B03 B04 B05 B06 E01 E03 E05 F01 F03 F05 F07";
const OTHERS: &str = "R01 R02 R03 R04 R05 R06 T01 T02 T03 T04 T05 D01 D02 D03 D04 D05";
const TROOPS: &str = "S02 S04 S06 U01 U02 U03 U04 U05 U06 E02 E04 E06 F02 F04 F06 F08";
pub(super) const ALL: [Discipline; 6] = [
    Discipline::Blood,
    Discipline::Armour,
    Discipline::Crown,
    Discipline::Silk,
    Discipline::Dragon,
    Discipline::Chains,
];
/// All that rises beside the nests.
fn raised(r: &Rules) -> Vec<Building> {
    r.colony.plots.iter().map(|p| p.site).filter(|&k| !nest(k)).collect()
}
pub(super) fn rich(r: &Rules) -> (Sim, SeatId) {
    let mut g = start(r, 0, 1.);
    let id = g.s.raider();
    colony(&mut g).goods = [5000; 3];
    (g, id)
}
pub(super) fn colony(g: &mut Sim) -> &mut Colony {
    let id = g.s.raider();
    g.s.seats[id].colony.as_mut().unwrap()
}
/// A finished building beside the hive, without the ground it would need.
pub(super) fn stand(g: &mut Sim, r: &Rules, k: Building) -> u32 {
    let seat = g.s.raider();
    let p = g.s.sites.iter().find(|b| b.seat == seat && b.k == B::HIVE).unwrap().p;
    let id = g.s.next();
    g.s.sites.push(Site { seat, id, k, p, hp: r.buildings[k].hp, ..Default::default() });
    id
}
fn lot(g: &mut Sim, r: &Rules, k: Building) -> Option<Action> {
    let id = g.s.raider();
    g.as_seat(id, |g| {
        let land = g.prospect(r, 0).unwrap();
        land.homes.iter().find_map(|h| land.lot(h, k))
    })
}

#[test]
fn the_camp_has_its_32_buildings_and_16_troops() {
    let (r, _) = setup();
    let short = |k: &Building| r.site_key(*k).trim_start_matches("core:").to_owned();
    let keys: Vec<_> = raised(&r).iter().map(short).collect();
    let missing: Vec<_> =
        WORKS.split_whitespace().chain(OTHERS.split_whitespace()).filter(|k| !keys.iter().any(|q| q == k)).collect();
    assert!(missing.is_empty(), "{missing:?}");
    let f = &r.colony.factories;
    assert_eq!(f.iter().map(|f| short(&f.at)).collect::<Vec<_>>().join(" "), WORKS);
    let names: Vec<_> = f.iter().map(|f| r.keys.units[f.product.index()].trim_start_matches("core:horde-")).collect();
    assert_eq!(names.join(" "), TROOPS);
    assert!(f.iter().all(|f| r.colony.trains(f.product)));
    assert_eq!(f.iter().filter(|f| r.workshop(f.at).is_some()).count(), 12);
}

#[test]
fn every_building_rises_once_all_it_waits_for_is_there() {
    let (r, _) = setup();
    for k in raised(&r) {
        let name = &r.keys.buildings[k.index()];
        let p = r.colony.plot(k).unwrap();
        let (mut g, id) = rich(&r);
        let order = lot(&mut g, &r, k).unwrap_or_else(|| panic!("no ground for {name}"));
        let waits = !p.tech.is_empty() || !p.any.is_empty() || !r.buildings[k].needs.is_empty();
        if waits {
            assert_eq!(g.direct_horde(&r, id, order), Err("需要先完成前置建筑"), "{name}");
        }
        for &n in r.buildings[k].needs.iter().chain(p.any.first()) {
            stand(&mut g, &r, n);
        }
        if !p.tech.is_empty() {
            assert!(g.direct_horde(&r, id, order).is_err(), "{name} without its discipline");
            colony(&mut g).expansion.rites.known.push(p.tech[0]);
        }
        let before = colony(&mut g).goods;
        g.direct_horde(&r, id, order).unwrap_or_else(|why| panic!("{name} {why}"));
        let after = colony(&mut g).goods;
        assert_eq!([0, 1, 2].map(|i| before[i] - after[i]), p.goods, "{name}");
        let b = g.s.sites.last().unwrap();
        assert!(b.k == k && b.left > 0 && !b.ready());
        let d = &r.buildings[k];
        let rim = |t: &crate::model::Tree| {
            (t.p.0 - b.p.0).abs() < d.width as f32 * 0.5 + 1. && (t.p.1 - b.p.1).abs() < d.depth as f32 * 0.5 + 1.
        };
        assert!(!p.fells || !g.s.trees.iter().any(|t| t.stock > 0 && rim(t)), "{name} stands among trees");
    }
}

#[test]
fn no_city_can_raise_a_building_of_the_camp() {
    let (r, _) = setup();
    let (mut g, _) = rich(&r);
    let me = g.s.acting;
    let home = g.s.base(me).unwrap().p;
    for k in raised(&r) {
        let mine = Order::Build { k, p: home.offset(12., 0.), vertical: false };
        assert!(g.submit(&r, me, mine).is_err());
    }
}

#[test]
fn every_workshop_trains_its_troop_and_a_temple_takes_no_such_order() {
    let (r, _) = setup();
    for f in r.colony.factories.iter() {
        let (mut g, id) = rich(&r);
        let home = super::muster::raise(&mut g, &r, f.at);
        let train = Action::Train { home };
        if r.rites.branch_of(f.at).is_some() {
            assert_eq!(g.direct_horde(&r, id, train), Err("无效的作坊"));
            continue;
        }
        let before = colony(&mut g).goods;
        g.direct_horde(&r, id, train).unwrap();
        assert!(colony(&mut g).busy(home));
        assert_eq!([0, 1, 2].map(|i| before[i] - colony(&mut g).goods[i]), f.price);
        let h = colony(&mut g).hatch.last_mut().unwrap();
        assert_eq!((h.kind, h.at), (f.product, f.seconds * HZ));
        h.at = 1;
        h.batch = 1;
        g.s.step = 1;
        let mut c = g.s.seats[id].colony.take().unwrap();
        g.hatch(&r, id, &mut c);
        assert!(c.hatch.is_empty());
        assert_eq!(g.s.units.last().unwrap().k, f.product);
    }
}

#[test]
fn the_picture_opens_the_gate_follows_the_gun_and_sees_the_work() {
    let (r, _) = setup();
    let (mut g, id) = rich(&r);
    let hive = g.s.sites.iter().find(|b| b.seat == id && b.k == B::HIVE).unwrap().p;
    let sites = [B::MAW, B::HURLER, B::STITCH].map(|k| stand(&mut g, &r, k));
    let panel = |g: &mut Sim, site: u32, field: &str| -> serde_json::Value {
        let text = g.as_seat(id, |g| g.summary(&r));
        let page: serde_json::Value = serde_json::from_str(&text).unwrap();
        page["sites"].as_array().unwrap().iter().find(|b| b["id"] == site).unwrap()[field].clone()
    };
    g.s.units.clear();
    g.near.rebuild(&g.s.units);
    assert_eq!(sites.map(|b| panel(&mut g, b, "open")), [false; 3]);
    g.s.spawn(&r, id, UnitKind::RUNNER, hive, false);
    g.near.rebuild(&g.s.units);
    assert_eq!(sites.map(|b| panel(&mut g, b, "open")), [true, false, false]);
    assert_eq!(panel(&mut g, sites[2], "making"), false);
    g.direct_horde(&r, id, Action::Train { home: sites[2] }).unwrap();
    assert_eq!(panel(&mut g, sites[2], "making"), true);
    let me = g.s.acting;
    let open = |p: &P| g.field.free(*p) && g.clear_shot(&r, hive, *p);
    let goal = (0..16).map(|j| hive.along(j as f32 * 0.4, 9.)).find(open).unwrap();
    g.s.spawn(&r, me, UnitKind::GUARD, goal, false);
    for _ in 0..HZ * 5 {
        if !g.s.shots.is_empty() {
            break;
        }
        g.step(&r)
    }
    let shot = g.s.shots.iter().find(|m| m.src == hive).expect("the thrower lets go");
    let way = (shot.dst.0 - hive.0, shot.dst.1 - hive.1, shot.fired);
    assert_eq!(panel(&mut g, sites[1], "aim"), serde_json::json!(way));
    let mut v = crate::view::View::default();
    g.as_seat(id, |g| v.pack(g, &r));
    assert!(v.tracers.is_empty(), "the gun draws its own shot");
}

#[test]
fn the_altar_waits_for_a_discipline() {
    let (r, _) = setup();
    let (mut g, id) = rich(&r);
    stand(&mut g, &r, B::SOUL);
    let ready = |g: &mut Sim| g.as_seat(id, |g| g.prospect(&r, 0).unwrap().can(B::FORBIDDEN));
    assert!(!ready(&mut g));
    colony(&mut g).expansion.rites.known.push(Discipline::Armour);
    assert!(ready(&mut g));
}

#[test]
fn what_a_colony_has_learnt_is_saved_and_forgeries_are_refused() {
    let (r, _) = setup();
    let (mut g, _) = rich(&r);
    let plain = digest::full(&g.s);
    colony(&mut g).expansion.rites.known = ALL.to_vec();
    assert_ne!(digest::full(&g.s), plain);
    let save = g.save();
    let mut other = start(&r, 0, 1.);
    other.load(&r, &save).unwrap();
    assert_eq!(digest::full(&other.s), digest::full(&g.s));
    assert!(ALL.iter().all(|&k| colony(&mut other).expansion.rites.knows(k)));
    colony(&mut g).expansion.rites.known.push(Discipline::Silk);
    assert!(other.load(&r, &g.save()).is_err());
}
