//! Release-mode checks run against the same table consumed by Godot.
use crate::{game::Sim, model::*, view::View};
#[path = "war/tests.rs"]
mod catastrophe;
#[path = "hero/tests.rs"]
mod champion;
#[path = "climate/tests.rs"]
mod climate_cases;
#[path = "frontier/tests.rs"]
mod frontier_cases;
#[path = "world/tests.rs"]
mod geography;
#[path = "gear/tests.rs"]
mod inventory;
#[path = "gear/relic_tests.rs"]
mod legendary;
#[path = "tactics/tests.rs"]
mod maneuvers;
#[path = "research/tests.rs"]
mod projects;
#[path = "frontier/hire_tests.rs"]
mod recruitment;
#[path = "local/group_tests.rs"]
mod building_orders;
#[path = "city/repairs.rs"]
mod repairs;
#[path = "hero/traits.rs"]
mod traits;
#[path = "gear/smith.rs"]
mod workshop;
use serde_json::json;
pub(crate) fn setup() -> (Rules, Sim) {
    preset("core:standard")
}
fn preset(key: &str) -> (Rules, Sim) {
    let c = crate::Catalog::configure(
        std::path::Path::new("data"),
        std::path::Path::new("target/empty-mod-list"),
        key,
        crate::Options::default(),
    )
    .expect("native core data");
    let r = std::sync::Arc::try_unwrap(c.rules).ok().unwrap();
    let mut g = Sim::default();
    g.start(&r, 3, 1., false);
    (r, g)
}
pub fn run(g: &mut Sim, r: &Rules, n: u32) {
    for _ in 0..n {
        g.step(r)
    }
}
fn send(g: &mut Sim, r: &Rules, j: serde_json::Value) {
    g.command(r, &j.to_string()).unwrap()
}
#[test]
fn build_train_refund_and_save() {
    let (r, mut g) = setup();
    assert_eq!(g.population(&r), (4, 10));
    let order = json!({"op":"build","k":"core:barracks","p":[6,1]});
    send(&mut g, &r, order.clone());
    let before = g.save();
    assert!(g.command(&r, &order.to_string()).is_err());
    assert_eq!(before, g.save());
    assert_eq!((g.s.seats[g.s.acting].gold, g.s.seats[g.s.acting].wood), (180, 120));
    run(&mut g, &r, 240);
    assert_eq!(g.s.seats[g.s.acting].gold, 200);
    send(&mut g, &r, json!({"op":"train","k":"core:ranger-unit"}));
    send(&mut g, &r, json!({"op":"train","k":"core:guardsman"}));
    assert_eq!(g.population(&r), (6, 10));
    send(&mut g, &r, json!({"op":"cancel"}));
    assert!(g.command(&r, r#"{"op":"train","k":"core:sniper"}"#).is_err());
    run(&mut g, &r, 40);
    let snapshot = g.save();
    let mut other = Sim::default();
    assert!(other.restore(&r, &snapshot));
    assert_eq!(snapshot, other.save());
    run(&mut g, &r, 160);
    run(&mut other, &r, 160);
    assert_eq!(g.s.soldier_count(), 5);
    assert_eq!(g.save(), other.save());
    assert!(!g.restore(&r, "broken"));
    assert_eq!(g.save(), other.save());
}
#[test]
fn command_log_and_replay() {
    let (r, mut g) = setup();
    send(&mut g, &r, json!({"op":"all"}));
    send(&mut g, &r, json!({"op":"move","p":[5,9]}));
    run(&mut g, &r, 50);
    assert!(g.s.units[0].pos.1 > 5.);
    send(&mut g, &r, json!({"op":"skip"}));
    run(&mut g, &r, 1000);
    assert!(g.s.seats[g.s.acting].kills > 0 && g.s.waves[0].number == 1);
    let mut replay = Sim::default();
    replay.start(&r, 3, 1., false);
    for cmd in &g.history.orders {
        while replay.s.step + 1 < cmd.step {
            replay.step(&r)
        }
        replay.playback(&r, &mut [cmd.clone()]).unwrap()
    }
    while replay.s.step < g.s.step {
        replay.step(&r)
    }
    assert_eq!(crate::digest::full(&g.s), crate::digest::full(&replay.s));
    assert_ne!(g.ui, replay.ui);
    replay.ui.clone_from(&g.ui);
    assert_eq!(g.save(), replay.save());
}
#[test]
fn end_state_stops_and_king_arrives() {
    let (r, mut g) = setup();
    g.s.waves[0].number = 8;
    g.s.waves[0].next = 1;
    run(&mut g, &r, 162);
    assert!(g.s.units.iter().any(|u| u.k == KING));
    g.s.sites[0].hp = 0.;
    g.step(&r);
    let t = g.s.step;
    g.step(&r);
    assert_eq!((g.s.end, g.s.step), (-1, t));
}
#[test]
fn idle_and_stress() {
    let (r, mut g) = setup();
    run(&mut g, &r, 2399);
    assert_eq!(g.s.waves[0].number, 0);
    g.step(&r);
    assert_eq!(g.s.waves[0].count, 100);
    g.start(&r, 3, 1., true);
    assert_eq!(g.s.units.len(), 14000);
    let mut v = View::default();
    v.pack(&g, &r);
    assert_eq!(v.batches.iter().map(Vec::len).sum::<usize>(), 14000 * 16);
    let start = std::time::Instant::now();
    for _ in 0..120 {
        g.step(&r);
        v.pack(&g, &r);
    }
    assert_eq!(g.s.step, 120);
    assert!(g.s.seats[g.s.acting].kills > 0);
    println!("14k sim + render packets: {:?}/step", start.elapsed() / 120);
}
#[test]
fn hero_limit_and_ordered_queue() {
    let (r, mut g) = setup();
    send(&mut g, &r, json!({"op":"build","k":"core:altar","p":[6.5,0.5]}));
    run(&mut g, &r, 320);
    g.s.seats[g.s.acting].gold = 500;
    g.s.seats[g.s.acting].wood = 300;
    send(&mut g, &r, json!({"op":"train","k":"core:iron-guard"}));
    assert!(g.command(&r, r#"{"op":"train","k":"core:ranger"}"#).is_err());
    run(&mut g, &r, 200);
    assert_eq!(g.s.seats[g.s.acting].hero, Some(UnitKind::IRON_GUARD));
    let before = g.history.orders.len();
    send(&mut g, &r, json!({"op":"hero"}));
    assert_eq!(before, g.history.orders.len());
    let picked: Vec<_> = g.s.units.iter().filter(|u| g.marked(u)).collect();
    assert_eq!(picked.len(), 1);
    assert_eq!(picked[0].k, UnitKind::IRON_GUARD);
    send(&mut g, &r, json!({"op":"hold"}));
    assert!(g.s.units.iter().find(|u| u.hero()).unwrap().hold);
    assert_eq!(g.history.orders.len(), 3);
    assert!(
        matches!(&g.history.orders[2].input,crate::orders::Order::Hold{units} if units==&[g.s.seats[g.s.acting].leader.id])
    );
}
#[test]
fn finite_forest_releases_cells_and_invalid_load_is_atomic() {
    let (mut r, mut g) = setup();
    r.preset.wood_per_tree = 60;
    g.forest = (0..8).map(|i| P(12.5, i as f32 - 3.5)).collect();
    g.start(&r, 3, 1., false);
    send(&mut g, &r, json!({"op":"build","k":"core:saw","p":[8.5,0.5]}));
    run(&mut g, &r, 300);
    assert_eq!(g.s.sites[1].trees.len(), 8);
    let i = g.s.sites[1].trees[0];
    let p = g.s.trees[i].p;
    g.s.trees[i].stock = 1;
    g.s.seats[g.s.acting].wood = 0;
    run(&mut g, &r, 100);
    assert_eq!(g.s.seats[g.s.acting].wood, 7);
    assert!(g.field.free(p));
    let good = g.save();
    let mut bad: serde_json::Value = serde_json::from_str(&good).unwrap();
    bad["state"]["units"][0]["k"] = json!(1000);
    assert!(!g.restore(&r, &bad.to_string()));
    assert_eq!(good, g.save());
    send(&mut g, &r, json!({"op":"remove"}));
    assert!(g.restore(&r, &good));
    assert!(g.field.free(p));
}
#[test]
fn clear_last_wave_and_stop() {
    let (r, mut g) = setup();
    g.s.waves[0].number = r.waves;
    g.s.waves[0].king_at = 4;
    g.s.units.retain(|u| u.seat == g.s.acting);
    run(&mut g, &r, 4);
    assert_eq!(g.s.end, 0);
    let king = g.s.units.iter_mut().find(|u| u.k == KING).unwrap();
    king.hp = 0.;
    run(&mut g, &r, 40);
    assert_eq!((g.s.step, g.s.end, g.s.seats[g.s.acting].kills), (5, 1, 1));
    assert!(g.command(&r, r#"{"op":"skip"}"#).is_err());
}
#[test]
fn crowded_splash_does_not_drop_targets() {
    let (r, mut g) = setup();
    g.s.units.clear();
    for _ in 0..151 {
        g.s.spawn(&r, g.s.raider(), UnitKind::WALKER, P(10., 10.), false)
    }
    g.s.shots.push(Missile {
        seat: g.s.acting,
        src: P(2., 2.),
        dst: P(10., 10.),
        high: 2.,
        arc: 3.,
        due: 1,
        fired: 0,
        damage: 1000.,
        attack: DamageKind::SIEGE,
        id: 0,
        splash: 3.,
        kind: Projectile::Unit(GHOUL),
        critical: false,
        shooter: 0,
    });
    run(&mut g, &r, 1);
    assert_eq!(g.s.seats[g.s.acting].kills, 151);
}
