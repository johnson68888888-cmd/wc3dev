//! Reinforcement timing, safe approaches and loss of sight.
use super::*;

#[test]
fn infer_the_approach_only_from_sightings_and_abandon_an_explored_start() {
    let (mut r, mut g) = setup();
    let (me, _) = siege_town(&r, &mut g);
    let home = g.s.base(me).unwrap().p;
    let far = P(61.5, 20.5);
    let edge = P(6.5, 4.5);
    let inner = far.offset(-12., -3.);
    r.maps[0].n = g.s.width();
    r.maps[0].starts = vec![home, far];
    g.s.trip = Some(r.maps[0].trip(0, true, 0));
    let mut plan = Plan::default();
    plan.missions[Task::Regroup as usize] = r.siege.push;
    g.s.step = r.siege.muster.relief_after * HZ - 1;
    let objective = |g: &Sim, plan: &mut Plan| {
        let pace = Pace::for_level(3);
        View::gather(g, &r, &pace, plan).unwrap().objective().map(|b| b.p)
    };
    // Public information never creates a target, even with the keep in the world.
    assert_eq!(objective(&g, &mut plan), None);
    for p in [edge, inner] {
        plan.intel.push(Intel { id: g.s.next(), p, base: false, armed: false, seen: g.s.step });
    }
    assert_eq!(objective(&g, &mut plan), Some(edge));
    g.s.step += 1;
    assert_eq!(objective(&g, &mut plan), Some(inner));
    let eyes = &mut g.s.seats[me].eyes;
    let cell = r.region.vision.cell as f32;
    let index = |x: f32| (x / cell + eyes.n as f32 * 0.5) as usize;
    eyes.mask[index(far.1) * eyes.n + index(far.0)] = 255;
    assert_eq!(objective(&g, &mut plan), Some(edge));
    assert_eq!(plan.intel.len(), 2);
    g.s.step += 300 * HZ;
    assert_eq!(objective(&g, &mut plan), None);
    // A short observation of the terrain can expire between two decisions.
    // One outpost on that ground is insufficient. A cluster points to the interior.
    g.s.seats[me].eyes.mask.fill(92);
    g.s.step = r.siege.muster.rotation.after * HZ;
    plan.intel.push(Intel { id: g.s.next(), p: edge, base: false, armed: false, seen: g.s.step });
    plan.intel.push(Intel { id: g.s.next(), p: inner, base: false, armed: false, seen: g.s.step });
    assert_eq!(objective(&g, &mut plan), Some(edge));
    for i in 1..r.siege.screen {
        let p = inner.offset(-(i as f32), 0.);
        plan.intel.push(Intel { id: g.s.next(), p, base: false, armed: true, seen: g.s.step });
    }
    assert_eq!(objective(&g, &mut plan), Some(inner));
}

#[test]
fn a_committed_column_sends_local_help_before_turning_back() {
    let (mut r, mut g) = setup();
    let (me, target) = siege_town(&r, &mut g);
    let e = &mut r.siege.muster.expedition;
    e.span = g.s.width();
    let duration = e.attack.delay * HZ;
    let start = e.attack.after * HZ;
    g.s.step = start + duration;
    let cc = g.s.sites.iter_mut().find(|b| b.k == CC && b.seat == me).unwrap();
    cc.hit = g.s.step;
    let home = cc.p;
    for i in 0..e.attack.minimum {
        g.s.spawn(&r, me, UnitKind::RANGER, home.offset(0., i as f32), false);
    }
    let defense = |rally| {
        let mut plan = Plan {
            rally,
            point: target,
            task: Task::Advance,
            scout_due: g.s.step + 1,
            army_due: g.s.step + 1,
            ..Plan::default()
        };
        plan.missions[Task::Regroup as usize] = r.siege.push;
        let pace = Pace::for_level(3);
        let mut view = View::gather(&g, &r, &pace, &mut plan).unwrap();
        view.danger = Some(home.offset(16., 0.));
        let mut asks = Proposals::default();
        asks.domain = Domain::Army;
        army::advise(&view, &mut asks);
        asks.allocate(&view).into_iter().find_map(|bid| match bid.cmd {
            Order::Move { units, kind: Intent::Assault, .. } => {
                Some((matches!(bid.success, budget::Success::Mission(Task::Guard, ..)), units.len()))
            }
            _ => None,
        })
    };
    assert_eq!(defense(start + 1), Some((false, 3)));
    assert!(matches!(defense(start), Some((true,n)) if n>3));
}

#[test]
fn only_a_remembered_distant_keep_changes_the_escort_size() {
    let (mut r, mut g) = setup();
    let (id, target) = siege_town(&r, &mut g);
    let home = g.s.base(id).unwrap().p;
    let m = &mut r.siege.muster;
    g.s.step = m.relief_after * HZ;
    m.relay_force = [m.sortie; 3];
    m.relief_force = [m.sortie + 20; 3];
    let (far, near) = (m.relay_force[0], m.relief_force[0]);
    let mut plan = Plan::default();
    plan.missions[Task::Regroup as usize] = r.siege.push;
    let size = |plan: &mut Plan| {
        let pace = Pace::for_level(3);
        View::gather(&g, &r, &pace, plan).unwrap().relief_force()
    };
    assert_eq!(size(&mut plan), near);
    plan.intel.push(Intel { id: 1, p: target, base: false, armed: true, seen: g.s.step });
    assert_eq!(size(&mut plan), near);
    plan.intel[0].base = true;
    plan.intel[0].p = home.offset(2. * r.siege.reach, 0.);
    assert_eq!(size(&mut plan), near);
    plan.intel[0].p = target;
    assert_eq!(size(&mut plan), far);
    r.siege.muster.relay_force[1] = r.siege.muster.sortie - 1;
    assert!(!r.siege.valid());
}

#[test]
fn rush_a_battery_only_to_a_breach_the_vanguard_can_still_see() {
    let (mut r, mut g) = setup();
    let (me, target) = siege_town(&r, &mut g);
    let home = g.s.base(me).unwrap().p;
    let keep = g.s.base(g.s.mode.seats[1].id).unwrap().id;
    let m = &mut r.siege.muster;
    let (age, begin) = (m.relay_seconds * HZ, m.rotation.after * HZ);
    m.relay_force = [m.sortie; 3];
    muster(&mut g, &r, me, home);
    let sent = |g: &Sim, r: &Rules, timer| marching(g, r, timer, target, age, keep);
    g.s.step = begin;
    assert!(!sent(&g, &r, age));
    g.s.seats[me].eyes.mask.fill(255);
    assert!(!sent(&g, &r, age - 1));
    assert!(sent(&g, &r, age));
    let n = g.s.seats[me].eyes.n;
    let halfway = (n / 2) * n + n / 2;
    g.s.seats[me].eyes.mask[halfway] = 92;
    assert!(!sent(&g, &r, age));
    g.s.seats[me].eyes.mask[halfway] = 255;
    g.s.step -= 1;
    assert!(!sent(&g, &r, age));

    // An interrupted line of sight still needs the whole battery and an escort.
    g.s.step = begin;
    g.s.seats[me].eyes.mask[halfway] = 92;
    let battery = r.siege.battery;
    let m = &mut r.siege.muster;
    m.relay_force = [m.limit; 3];
    let delay = m.attack.delay * HZ;
    let guns = m.mortars - battery;
    let escort = m.rotation.guards;
    for _ in g.s.soldier_count()..escort {
        g.s.spawn(&r, me, UnitKind::GUARD, home.offset(-2., 0.), false);
    }
    assert!(!sent(&g, &r, delay));
    for i in 0..guns {
        g.s.spawn(&r, me, UnitKind::MORTAR, home.offset(-2., i as f32), false);
    }
    assert!(!sent(&g, &r, delay - 1));
    assert!(sent(&g, &r, delay));
}
fn muster(g: &mut Sim, r: &Rules, me: SeatId, home: P) {
    for i in 0..r.siege.muster.sortie {
        let kind = if i < r.siege.battery { UnitKind::MORTAR } else { UnitKind::GUARD };
        g.s.spawn(r, me, kind, home.offset(-4., i as f32 % 12.), false);
    }
    // A small town would attack immediately on reaching its ordinary population goal.
    for i in 0..16 {
        let id = g.s.next();
        g.s.sites.push(Site {
            id,
            seat: me,
            k: Building::HOUSE,
            p: home.offset(i as f32 * 3. - 24., -10.),
            hp: 350.,
            ..Default::default()
        });
    }
}
fn marching(g: &Sim, r: &Rules, timer: u32, target: P, age: u32, keep: u32) -> bool {
    let t = g.s.step;
    let mut plan = Plan {
        task: Task::Advance,
        point: target,
        issued: t - age,
        rally: t - timer,
        scout_due: t + 1,
        ..Plan::default()
    };
    plan.missions[Task::Regroup as usize] = r.siege.push;
    plan.intel.push(Intel { id: keep, p: target, seen: t - 1, base: true, armed: true });
    let pace = Pace::for_level(3);
    let mut v = View::gather(g, r, &pace, &mut plan).unwrap();
    v.pop = (v.men.len() as i32, 500);
    let mut asks = Proposals::default();
    asks.domain = Domain::Army;
    army::advise(&v, &mut asks);
    asks.allocate(&v).into_iter().any(|b| matches!(b.success, budget::Success::Mission(Task::Regroup, ..)))
}
