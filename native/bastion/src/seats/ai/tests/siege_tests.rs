//! Locations, reserves and timing of extended sieges.
use super::*;
#[test]
fn siege_posts_require_intel_visible_land_and_a_paid_build_order() {
    let (r, mut g) = setup();
    let (me, target) = siege_town(&r, &mut g);
    let mut plan = Plan::default();
    let pace = Pace::for_level(3);
    let plan_build = |g: &Sim, plan: &mut Plan| {
        let v = View::gather(g, &r, &pace, plan).unwrap();
        let mut list = Proposals::default();
        list.domain = Domain::City;
        city::advise(&v, &mut list);
        list.allocate(&v).into_iter().find(|a| matches!(a.cmd, Order::Build { k: Building::CATAPULT, .. }))
    };
    assert!(!g.s.visible(target));
    assert!(plan_build(&g, &mut plan).is_none());
    let other = g.s.mode.seats[1].id;
    plan.intel.push(Intel { id: g.s.base(other).unwrap().id, p: target, base: true, armed: true, seen: HZ });
    let bid = plan_build(&g, &mut plan).unwrap();
    let Order::Build { k, p, vertical } = bid.cmd else { panic!() };
    assert!(g.s.visible(p) && p.dist2(target) < g.s.base(me).unwrap().p.dist2(target));
    assert!(g.placement(&r, k, p, vertical).is_ok());
    let gold = g.s.seats[me].gold;
    g.ai_order(&r, bid.cmd, bid.domain).unwrap();
    assert_eq!(g.s.seats[me].gold, gold - r.buildings[k].gold);
    assert!(plan_build(&g, &mut plan).is_none());
}
#[test]
fn exhausted_assaults_trigger_relief_only_in_a_committed_skirmish() {
    let (r, mut g) = setup();
    siege_town(&r, &mut g);
    let mut plan = Plan::default();
    let pace = Pace::for_level(3);
    g.s.step = r.siege.muster.relief_after * HZ;
    assert!(!View::gather(&g, &r, &pace, &mut plan).unwrap().relief());
    plan.missions[Task::Regroup as usize] = r.siege.push;
    assert!(View::gather(&g, &r, &pace, &mut plan).unwrap().relief());
    g.s.step -= 1;
    assert!(!View::gather(&g, &r, &pace, &mut plan).unwrap().relief());
}

#[test]
fn extension_needs_a_real_outpost_and_a_known_destination() {
    let (r, mut g) = crate::tests::setup();
    let (me, target) = siege_town(&r, &mut g);
    let home = g.s.base(me).unwrap().p;
    let war = &r.siege.muster;
    let pace = Pace::for_level(3);
    let mut plan = Plan::default();
    g.s.step = war.expand_after * HZ;
    let find = |g: &Sim, plan: &mut Plan| {
        let v = View::gather(g, &r, &pace, plan).unwrap();
        assert!(city::extension(&v, Building::TOWER).is_none());
        city::extension(&v, Building::HOUSE)
    };
    for j in 1..war.depots {
        let id = g.s.next();
        g.s.sites.push(Site {
            id,
            seat: me,
            k: Building::BARRACKS,
            p: home.offset(6.5 + j as f32 * 5., 6.5),
            hp: 800.,
            ..Default::default()
        });
    }
    assert!(find(&g, &mut plan).is_none());
    let other = g.s.mode.seats[1].id;
    plan.intel.push(Intel { id: g.s.base(other).unwrap().id, p: target, base: true, armed: true, seen: HZ });
    let at = find(&g, &mut plan).unwrap();
    assert!(at.dist2(home) <= math::square(war.outskirts));
    assert!(g.s.visible(at) && g.placement(&r, Building::HOUSE, at, false).is_ok());
    g.s.step -= 1;
    assert!(find(&g, &mut plan).is_none());
}

#[test]
fn expedition_counters_only_after_a_defense_and_before_the_window_closes() {
    let (mut r, mut g) = setup();
    let (me, target) = siege_town(&r, &mut g);
    let e = &mut r.siege.muster.expedition;
    e.span = g.s.width();
    e.launch = [80; 3];
    e.escort = [20; 3];
    g.s.step = (e.after + e.counter + 1) * HZ;
    let deadline = e.counter * HZ;
    let home = g.s.base(me).unwrap().p;
    let other = g.s.mode.seats[1].id;
    for i in 0..12 {
        let id = g.s.next();
        g.s.sites.push(Site {
            id,
            seat: me,
            k: Building::HOUSE,
            p: home.offset(3. * i as f32 - 20., -12.),
            hp: 350.,
            ..Default::default()
        });
        g.s.spawn(&r, me, UnitKind::RANGER, home.offset(5., i as f32 - 7.), false);
    }
    let mut plan = Plan::default();
    plan.intel.push(Intel { id: g.s.base(other).unwrap().id, p: target, base: true, armed: true, seen: HZ });
    let crosses = |r: &Rules, plan: &mut Plan| {
        let pace = Pace::for_level(3);
        let view = View::gather(&g, r, &pace, plan).unwrap();
        let mut asks = Proposals::default();
        asks.domain = Domain::Army;
        army::advise(&view, &mut asks);
        asks.allocate(&view).into_iter().any(|b| matches!(b.success, budget::Success::Mission(Task::Regroup, ..)))
    };
    assert!(!crosses(&r, &mut plan));
    plan.task = Task::Guard;
    plan.issued = g.s.step - deadline;
    assert!(!crosses(&r, &mut plan));
    plan.issued += 1;
    assert!(crosses(&r, &mut plan));
    r.siege.muster.expedition.span += 1;
    assert!(View::gather(&g, &r, &Pace::for_level(3), &mut plan).unwrap().campaign().is_none());
    r.siege.muster.expedition.launch = [18; 3];
    assert!(!r.siege.valid());
}

#[test]
fn breakthrough_requires_failed_offensives_and_a_valid_formation() {
    let (mut r, mut g) = setup();
    siege_town(&r, &mut g);
    let mut plan = Plan::default();
    let check = |r: &Rules, g: &Sim, plan: &mut Plan| {
        let pace = Pace::for_level(3);
        View::gather(g, r, &pace, plan).unwrap().charge().map(|c| c.staging)
    };
    g.s.step = HZ * r.siege.muster.attack.after;
    assert_eq!(check(&r, &g, &mut plan), None);
    plan.missions[Task::Regroup as usize] = r.siege.push;
    assert_eq!(check(&r, &g, &mut plan), Some(r.siege.muster.attack.staging));
    let m = &r.siege.muster;
    assert!(!m.rotate(m.relay_after - 1, true));
    assert!(m.rotate(m.relay_after, true));
    assert!(!m.rotate(m.relay_after, false));
    assert!(m.rotate(m.relay_after + m.relay_seconds - 1, true));
    assert!(!m.rotate(m.relay_after + m.relay_seconds, true));
    assert!(!m.rotate(m.rotation.after, true));
    assert!(m.rotate(m.rotation.after, false));
    let opening = g.s.step;
    let decide = |g: &Sim, r: &Rules, plan: &mut Plan| {
        let pace = Pace::for_level(3);
        View::gather(g, r, &pace, plan).unwrap().charge().map(|c| c.after)
    };
    g.s.step = HZ * r.siege.muster.rotation.after;
    assert_eq!(decide(&g, &r, &mut plan), Some(r.siege.muster.rotation.after));
    g.s.step -= 1;
    assert_eq!(decide(&g, &r, &mut plan), Some(r.siege.muster.attack.after));
    g.s.step += 1;
    r.siege.muster.expedition.span = g.s.width();
    assert_eq!(decide(&g, &r, &mut plan), Some(r.siege.muster.expedition.attack.after));
    g.s.step = opening;
    assert_eq!(check(&r, &g, &mut plan), Some(r.siege.muster.expedition.attack.staging));
    g.s.step -= 1;
    assert_eq!(check(&r, &g, &mut plan), None);
    assert!(r.siege.valid());
    r.siege.muster.expedition.attack.ranks[2] = 0;
    assert!(!r.siege.valid());
    r.siege.muster.expedition.attack.ranks[2] = 1;
    r.siege.muster.attack.volley = r.siege.muster.breach_force - 1;
    assert!(!r.siege.valid());
}
