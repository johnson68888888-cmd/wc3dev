//! Disciplines and rites, the choice of a road, and the four bosses from the first payment to the grave.
use super::camp::{ALL, colony, rich, stand};
use super::expansion::rites::{Discipline, Task};
use super::*;
use serde_json::json;

fn act(g: &mut Sim, r: &Rules, cmd: Action) -> Result<(), &'static str> {
    let id = g.s.raider();
    g.direct_horde(r, id, cmd)
}
/// The camp alone, `seconds` on.
fn wait(g: &mut Sim, r: &Rules, seconds: u32) {
    for _ in 0..seconds * HZ {
        g.s.step += 1;
        let id = g.s.raider();
        let mut c = g.s.seats[id].colony.take().unwrap();
        c.goods = [650, 300, 160];
        g.expansion_step(r, id, &mut c);
        g.s.seats[id].colony = Some(c);
    }
}
fn boss(r: &Rules, j: usize) -> UnitKind {
    r.colony.recipe(r.rites.branches[j].temple).unwrap().product
}
fn living(g: &Sim, k: UnitKind) -> Vec<Body> {
    g.s.units.iter().filter(|u| u.k == k && u.alive()).copied().collect()
}
/// A camp that knows all, with the temple of road `j` on ground the director found for it.
fn temple(r: &Rules, j: usize) -> (Sim, u32) {
    let (mut g, id) = rich(r);
    colony(&mut g).expansion.rites.known = ALL.to_vec();
    let road = &r.rites.branches[j];
    stand(&mut g, r, road.support);
    let site = g.as_seat(id, |g| {
        let land = g.prospect(r, 0).unwrap();
        land.homes.iter().find_map(|h| land.lot(h, road.temple)).unwrap()
    });
    g.direct_horde(r, id, site).unwrap();
    let b = g.s.sites.last_mut().unwrap();
    (b.left, b.hp) = (0, r.buildings[road.temple].hp);
    let site = b.id;
    g.field.rebuild(&g.s, r);
    (g, site)
}
fn fall(g: &mut Sim, r: &Rules, site: u32) {
    g.s.sites.iter_mut().find(|b| b.id == site).unwrap().hp = 0.;
    g.losses(r);
}
fn kill(g: &mut Sim, r: &Rules, k: UnitKind) {
    for u in g.s.units.iter_mut().filter(|u| u.k == k) {
        u.hp = 0.
    }
    g.losses(r);
}
fn round_trip(g: &mut Sim, r: &Rules) {
    let save = g.save();
    let before = digest::full(&g.s);
    g.load(r, &save).unwrap();
    assert_eq!(digest::full(&g.s), before);
}

#[test]
fn a_discipline_is_paid_for_once_takes_its_time_and_outlives_the_laboratory() {
    let (r, _) = setup();
    for (d, k) in r.rites.disciplines.iter().zip(ALL) {
        let (mut g, _) = rich(&r);
        let lab = stand(&mut g, &r, d.lab);
        let order = Action::Study { lab, kind: k };
        assert_eq!(act(&mut g, &r, order), Err("需要先完成前置建筑"), "{k:?}");
        let need = stand(&mut g, &r, d.need);
        let before = colony(&mut g).goods;
        act(&mut g, &r, order).unwrap();
        assert_eq!([0, 1, 2].map(|i| before[i] - colony(&mut g).goods[i]), d.price);
        assert!(colony(&mut g).busy(lab));
        assert!(act(&mut g, &r, order).is_err());
        let other = stand(&mut g, &r, d.lab);
        assert_eq!(act(&mut g, &r, Action::Study { lab: other, kind: k }), Err("已经研究过这一项"));
        fall(&mut g, &r, need);
        round_trip(&mut g, &r);
        wait(&mut g, &r, d.seconds - 1);
        assert!(!colony(&mut g).expansion.rites.knows(k));
        wait(&mut g, &r, 1);
        assert!(colony(&mut g).expansion.rites.knows(k) && !colony(&mut g).busy(lab));
        fall(&mut g, &r, lab);
        assert!(colony(&mut g).expansion.rites.knows(k));
        assert_eq!(act(&mut g, &r, Action::Study { lab: other, kind: k }), Err("已经研究过这一项"));
    }
}

#[test]
fn losing_the_laboratory_ends_the_study_and_the_payment_is_gone() {
    let (r, _) = setup();
    let (mut g, _) = rich(&r);
    let kind = Discipline::Blood;
    let d = &r.rites.disciplines[kind as usize];
    stand(&mut g, &r, d.need);
    let lab = stand(&mut g, &r, d.lab);
    act(&mut g, &r, Action::Study { lab, kind }).unwrap();
    let left = colony(&mut g).goods;
    wait(&mut g, &r, d.seconds - 1);
    colony(&mut g).goods = left;
    fall(&mut g, &r, lab);
    assert_eq!(colony(&mut g).goods, left);
    wait(&mut g, &r, 2);
    assert!(!colony(&mut g).expansion.rites.knows(kind) && colony(&mut g).emptied());
    let lab = stand(&mut g, &r, d.lab);
    colony(&mut g).goods = [d.price[0] - 1, 300, 160];
    assert_eq!(act(&mut g, &r, Action::Study { lab, kind }), Err("储备不足"));
    colony(&mut g).goods = d.price;
    act(&mut g, &r, Action::Study { lab, kind }).unwrap();
}

#[test]
fn every_temple_raises_its_boss_before_its_door() {
    let (r, _) = setup();
    for j in 0..4 {
        let (mut g, site) = temple(&r, j);
        let f = r.colony.recipe(r.rites.branches[j].temple).unwrap();
        let before = colony(&mut g).goods;
        colony(&mut g).expansion.rites.known.retain(|&k| k != r.rites.branches[j].rite);
        assert!(act(&mut g, &r, Action::Brood { temple: site }).is_err());
        colony(&mut g).expansion.rites.known.push(r.rites.branches[j].rite);
        act(&mut g, &r, Action::Brood { temple: site }).unwrap();
        assert_eq!([0, 1, 2].map(|i| before[i] - colony(&mut g).goods[i]), f.price);
        assert!(act(&mut g, &r, Action::Brood { temple: site }).is_err());
        wait(&mut g, &r, f.seconds - 1);
        assert!(living(&g, f.product).is_empty() && colony(&mut g).busy(site));
        round_trip(&mut g, &r);
        wait(&mut g, &r, 1);
        let [u] = living(&g, f.product)[..] else { panic!("one boss of road {j}") };
        assert!(!colony(&mut g).busy(site));
        let share = r.colony.enlisted * g.s.difficulty;
        assert!((u.hp - r.units[f.product].hp * share).abs() < 0.1 && u.hp == u.max);
        let b = g.s.sites.iter().find(|b| b.id == site).unwrap();
        let out = math::sqrt(b.p.dist2(u.pos)) - r.buildings[b.k].width as f32 * 0.5;
        assert!((0. ..=r.rites.branches[j].apron as f32 + 1.5).contains(&out), "{out}");
        assert!(g.field.free(u.pos) && g.field.dist[u.pos.cell()] != u16::MAX);
        round_trip(&mut g, &r);
    }
}

#[test]
fn a_boss_lives_once_and_returns_later_and_dearer() {
    let (r, _) = setup();
    let (mut g, temple) = temple(&r, 0);
    let k = boss(&r, 0);
    let f = r.colony.recipe(r.rites.branches[0].temple).unwrap();
    let brood = Action::Brood { temple };
    for tax in [1., 1.5, 2., 2.5, 2.5] {
        colony(&mut g).goods = [5000; 3];
        act(&mut g, &r, brood).unwrap();
        assert_eq!(colony(&mut g).goods, f.price.map(|n| 5000 - math::round(n as f32 * tax) as i32));
        wait(&mut g, &r, f.seconds);
        assert_eq!(living(&g, k).len(), 1);
        assert_eq!(act(&mut g, &r, brood), Err("这位首领还不能培育"));
        kill(&mut g, &r, k);
        assert_eq!(act(&mut g, &r, brood), Err("这位首领还不能培育"));
        round_trip(&mut g, &r);
        wait(&mut g, &r, r.rites.cooldown - 1);
        assert_eq!(act(&mut g, &r, brood), Err("这位首领还不能培育"));
        wait(&mut g, &r, 1);
    }
}

#[test]
fn razing_the_temple_ends_him_unborn_but_not_once_he_is_out() {
    let (r, _) = setup();
    let k = boss(&r, 3);
    let seconds = r.colony.recipe(r.rites.branches[3].temple).unwrap().seconds;
    let (mut g, site) = temple(&r, 3);
    act(&mut g, &r, Action::Brood { temple: site }).unwrap();
    wait(&mut g, &r, seconds - 1);
    let paid = colony(&mut g).goods;
    fall(&mut g, &r, site);
    assert!(colony(&mut g).emptied() && colony(&mut g).goods == paid);
    wait(&mut g, &r, 30);
    assert!(living(&g, k).is_empty());
    let (mut g, site) = temple(&r, 3);
    act(&mut g, &r, Action::Brood { temple: site }).unwrap();
    wait(&mut g, &r, seconds);
    let id = living(&g, k)[0].id;
    fall(&mut g, &r, site);
    for b in g.s.sites.iter_mut().filter(|b| b.k == B::HIVE) {
        b.hp = 0.
    }
    g.losses(&r);
    wait(&mut g, &r, 1);
    assert_eq!(living(&g, k)[0].id, id);
    round_trip(&mut g, &r);
}

#[test]
fn a_shut_doorway_holds_him_back_without_a_second_payment() {
    let (r, _) = setup();
    let (mut g, site) = temple(&r, 1);
    let k = boss(&r, 1);
    act(&mut g, &r, Action::Brood { temple: site }).unwrap();
    let b = g.s.sites.iter().find(|b| b.id == site).unwrap().clone();
    let cells = g.field.cells.clone();
    let half = r.buildings[b.k].width / 2 + 3;
    for i in crate::space::footprint(b.p, (half * 2 + 1, half * 2 + 1)) {
        g.field.cells[i] = site
    }
    wait(&mut g, &r, 120);
    assert!(living(&g, k).is_empty() && colony(&mut g).busy(site) && !colony(&mut g).emptied());
    assert_eq!(colony(&mut g).expansion.rites.work_at(site).unwrap().task, Task::Brood(1));
    // The last wave drops what is unfinished. He is ready, so the match waits for him.
    g.s.waves[0].number = g.s.wave_limit(&r);
    wait(&mut g, &r, 5);
    assert!(!colony(&mut g).emptied());
    g.field.cells = cells;
    // Nobody in his way keeps him inside.
    let id = g.s.raider();
    for i in 0..96 {
        let p = b.p.along(i as f32 * 0.2618, (half + i / 24) as f32);
        g.s.spawn(&r, id, UnitKind::WALKER, p, true)
    }
    wait(&mut g, &r, 1);
    let [u] = living(&g, k)[..] else { panic!("he is out") };
    assert!(colony(&mut g).emptied());
    let about = living(&g, UnitKind::WALKER);
    assert!(about.iter().any(|w| !w.asleep) && about.iter().all(|w| w.asleep || w.pos.dist2(u.pos) > 1.));
}

#[test]
fn the_last_wave_drops_studies_and_the_unborn() {
    let (r, _) = setup();
    let (mut g, site) = temple(&r, 2);
    colony(&mut g).expansion.rites.known.retain(|&k| k != Discipline::Blood);
    stand(&mut g, &r, B::FLESH);
    let lab = stand(&mut g, &r, r.rites.disciplines[0].lab);
    act(&mut g, &r, Action::Study { lab, kind: Discipline::Blood }).unwrap();
    act(&mut g, &r, Action::Brood { temple: site }).unwrap();
    wait(&mut g, &r, 10);
    g.s.waves[0].number = g.s.wave_limit(&r);
    wait(&mut g, &r, 1);
    assert!(colony(&mut g).emptied());
    assert!(act(&mut g, &r, Action::Brood { temple: site }).is_err());
}

#[test]
fn a_forged_study_boss_or_guard_is_refused() {
    let (r, _) = setup();
    let (mut g, site) = temple(&r, 0);
    act(&mut g, &r, Action::Brood { temple: site }).unwrap();
    round_trip(&mut g, &r);
    let good = serde_json::to_value(&colony(&mut g).expansion.rites).unwrap();
    let save = g.save();
    let lies = [
        ("/work/0/task", json!({"brood": 1})),
        ("/work/0/task", json!({"brood": 9})),
        ("/work/0/task", json!({"study": good["known"][0]})),
        ("/work/0/site", json!(1)),
        ("/work/0/end", json!(4_000_000)),
        ("/route", json!(4)),
        ("/fear/0", json!(-1.)),
        ("/reigns/0/id", json!(1)),
        ("/reigns/1/fell", json!(4_000_000)),
        ("/reigns/2/guards", json!([4_000_000])),
    ];
    for (at, lie) in lies {
        g.load(&r, &save).unwrap();
        let mut told = good.clone();
        *told.pointer_mut(at).unwrap() = lie;
        colony(&mut g).expansion.rites = serde_json::from_value(told).unwrap();
        let forged = g.save();
        assert!(g.load(&r, &forged).is_err(), "{at}");
    }
}

#[test]
fn the_card_of_a_works_tells_what_it_does_and_for_how_long() {
    let (r, _) = setup();
    let (mut g, site) = temple(&r, 1);
    let seconds = r.colony.recipe(r.rites.branches[1].temple).unwrap().seconds;
    let now = |g: &mut Sim| {
        let step = g.s.step;
        colony(g).rite_at(&r, site, step)
    };
    assert!(now(&mut g).is_none());
    act(&mut g, &r, Action::Brood { temple: site }).unwrap();
    wait(&mut g, &r, 10);
    let card = now(&mut g).unwrap();
    assert_eq!(card["boss"], boss(&r, 1).index());
    assert_eq!((&card["left"], &card["seconds"]), (&((seconds - 10) * HZ).into(), &seconds.into()));
    let lab = stand(&mut g, &r, r.rites.disciplines[0].lab);
    stand(&mut g, &r, r.rites.disciplines[0].need);
    colony(&mut g).expansion.rites.known.clear();
    act(&mut g, &r, Action::Study { lab, kind: ALL[0] }).unwrap();
    let step = g.s.step;
    let card = colony(&mut g).rite_at(&r, lab, step).unwrap();
    assert!(card["boss"].is_null() && card["study"] == 0);
}
