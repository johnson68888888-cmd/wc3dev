//! Verify that the commander spends the right purse and yields to the player's orders.
use super::*;

fn install(g: &mut Sim, r: &Rules, k: Building, p: P) -> u32 {
    let id = g.erect_free(r, k, p);
    let b = g.s.sites.last_mut().unwrap();
    b.left = 0;
    b.hp = r.buildings[k].hp;
    id
}
fn settled(g: &mut Sim, r: &Rules) {
    let home = g.s.base(g.s.acting).unwrap().p;
    for (i, k) in [MILL, Building::BARRACKS, Building::BALLISTA, Building::CATAPULT].into_iter().enumerate() {
        let x = i as f32 * 6. - 9.;
        install(g, r, k, home.offset(x, 15.));
        install(g, r, Building::TOWER, home.offset(x, -15.));
    }
    hold(g, r, "sky-works", true);
}
fn bids(g: &Sim, r: &Rules) -> Vec<Bid> {
    let pace = Pace::for_level(3);
    let mut plan = Plan { turns: 1, ..Default::default() };
    let mut view = View::gather(g, r, &pace, &mut plan).unwrap();
    view.income[1] = r.siege.defenses.wood;
    let mut p = Proposals::default();
    p.domain = Domain::City;
    city::advise(&view, &mut p);
    p.allocate(&view)
}
fn project(g: &Sim, r: &Rules) -> Option<Bid> {
    bids(g, r).into_iter().find(|a| matches!(a.cmd,Order::Build{k,..} if r.wide(k)))
}
#[test]
fn a_building_grade_pays_from_the_city_purse_unless_the_player_has_a_plan() {
    let (r, mut g) = town();
    let me = g.s.acting;
    settled(&mut g, &r);
    for level in 1..=4 {
        g.command(&r, &json!({"op":"deputy","level":level,"on":true,"reserve":250}).to_string()).unwrap();
        assert_eq!(project(&g, &r).is_some(), level >= 3);
    }
    g.command(&r, r#"{"op":"deputy","level":3}"#).unwrap();
    let order = project(&g, &r).unwrap();
    let Order::Build { k, p, .. } = order.cmd else { unreachable!() };
    g.s.seats[me].gold = r.buildings[k].gold + 249;
    assert!(project(&g, &r).is_none());
    g.s.seats[me].gold = 5000;
    g.command(&r, r#"{"op":"blueprint","draft":{"action":"add","p":[6,6],"k":"core:barracks"}}"#).unwrap();
    assert!(project(&g, &r).is_none());
    g.command(&r, r#"{"op":"blueprint","draft":{"action":"remove","p":[6,6]}}"#).unwrap();
    g.ai_order(&r, order.cmd, order.domain).unwrap();
    assert_eq!(g.s.seats[me].gold, 5000 - r.buildings[k].gold);
    assert_eq!(g.s.sites.last().unwrap().p, p);
}
#[test]
fn allied_and_opposing_commanders_need_their_own_rights_and_pay_their_own_costs() {
    let (r, mut g) = setup();
    let mut mode = games::groups(&r, &[3, 3, 3]);
    mode.seats[0].controller = Controller::Human;
    mode.seats[1].team = mode.seats[0].team;
    mode.validate().unwrap();
    let ids = [mode.seats[1].id, mode.seats[2].id];
    g.begin_mode(&r, mode, 33, 1., false);
    let me = g.s.acting;
    let gold = g.s.seats[me].gold;
    for id in ids {
        g.as_seat(id, |g| {
            prepare(&r, g);
            settled(g, &r);
            hold(g, &r, "sky-works", false);
            assert!(project(g, &r).is_none());
            hold(g, &r, "sky-works", true);
            let order = project(g, &r).unwrap();
            let before = g.s.seats[id].gold;
            g.ai_order(&r, order.cmd, order.domain).unwrap();
            assert_eq!(g.s.sites.last().unwrap().seat, id);
            assert!(g.s.seats[id].gold < before);
        });
    }
    assert_eq!(g.s.seats[me].gold, gold);
}
#[test]
fn a_full_battery_saves_for_the_plant_but_a_blocked_plot_submits_nothing() {
    let (r, mut g) = town();
    settled(&mut g, &r);
    let d = &r.buildings[r.sky.yard.plan(Mech::P01).site];
    let mut cash = (d.gold - 1, d.wood);
    assert!(choose(&g, &r, 0, &mut cash).is_none());
    assert_eq!(cash, (0, 0));
    hold(&mut g, &r, "arcane-college", true);
    g.field.cells.fill(u32::MAX);
    for i in 0..60 {
        assert!(next(&g, &r, i).is_none());
    }
    assert!(project(&g, &r).is_none());
}
#[test]
fn threatened_gate_gets_the_first_gun_but_the_road_stays_open() {
    let (r, mut g) = town();
    hold(&mut g, &r, "sky-works", true);
    hold(&mut g, &r, "sky-shrine", true);
    let pace = Pace::for_level(3);
    let mut plan = Plan::default();
    let mut v = View::gather(&g, &r, &pace, &mut plan).unwrap();
    v.danger = Some(v.home.offset(35., 0.));
    let plot = city::works::choose(&v, &mut (5000, 5000)).unwrap();
    assert_eq!(v.side(plot.p), v.side(v.danger.unwrap()));
    assert!((plot.p.1 - v.home.1).abs() > r.buildings[plot.k].width as f32 * 0.5);
}
#[test]
fn the_sixth_gun_is_a_rain_battery_before_the_emperor_falls() {
    use Mech::*;
    let (r, mut g) = town();
    g.s.difficulty = r.levels[4].v;
    hold(&mut g, &r, "sky-works", true);
    hold(&mut g, &r, "sky-shrine", true);
    let home = g.s.base(g.s.acting).unwrap().p;
    for (i, id) in [P02, P03, T02, T05, T01, T07, T04].into_iter().enumerate() {
        let p = home.offset(i as f32 * 8. - 24., -24.);
        install(&mut g, &r, r.sky.yard.plan(id).site, p);
    }
    let next = (0..30).find_map(|turn| next(&g, &r, turn * 3)).unwrap();
    assert_eq!(next.k, r.sky.yard.plan(T08).site);
}
fn rush(g: &Sim, r: &Rules) -> Option<Bid> {
    bids(g, r).into_iter().find(|a| matches!(a.cmd, Order::Overload { .. }))
}
#[test]
fn rush_requires_current_and_two_firing_guns_and_respects_control_and_cooldown() {
    let (r, mut g) = setup();
    let home = g.s.base(g.s.acting).unwrap().p;
    let plant = |id| r.sky.yard.plan(id).site;
    let id = install(&mut g, &r, plant(Mech::P04), home.offset(8., 6.));
    install(&mut g, &r, plant(Mech::P02), home.offset(8., 11.));
    for x in [4., 12.] {
        install(&mut g, &r, plant(Mech::T01), home.offset(x, 6.));
    }
    g.step(&r);
    prepare(&r, &mut g);
    hold(&mut g, &r, "sky-works", true);
    g.command(&r, r#"{"op":"deputy","level":3,"on":true,"delay":"never"}"#).unwrap();
    assert!(rush(&g, &r).is_none());
    for w in &mut g.s.war_of_forge.plants {
        if let Some(gun) = &mut w.gun {
            gun.since = 0.;
        }
    }
    assert!(rush(&g, &r).is_some());
    let supply = g.s.sites.iter().position(|b| b.k == plant(Mech::P02)).unwrap();
    g.s.sites[supply].hp = 0.;
    assert!(rush(&g, &r).is_none());
    g.s.sites[supply].hp = r.buildings[plant(Mech::P02)].hp;
    hold(&mut g, &r, "sky-works", false);
    assert!(rush(&g, &r).is_none());
    hold(&mut g, &r, "sky-works", true);
    let me = g.s.acting;
    g.submit(&r, me, Order::Power { sites: vec![id], on: false }).unwrap();
    assert!(rush(&g, &r).is_none());
    g.submit(&r, me, Order::Power { sites: vec![id], on: true }).unwrap();
    assert!(!g.deputy_accepts(&Order::Overload { site: id }));
    assert!(rush(&g, &r).is_none());
    g.command(&r, &json!({"op":"control","sites":[id],"ai":true}).to_string()).unwrap();
    let order = rush(&g, &r).unwrap();
    g.ai_order(&r, order.cmd, order.domain).unwrap();
    assert!(rush(&g, &r).is_none());
    assert!(g.s.war_of_forge.plants.iter().any(|w| w.site == id && w.rush > 0.));
}
