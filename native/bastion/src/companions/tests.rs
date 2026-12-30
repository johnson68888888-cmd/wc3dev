//! Exercise only isolated summon groups, leaving the campaign's random stream and rules untouched.
use super::*;
fn owner() -> Owner {
    Owner { id: 91, at: P::default(), yaw: 0., max_hp: 500, power: 100, alive: true }
}

fn target(id: u32, role: Role, at: P) -> Contact {
    Contact { id, role, at, hp: 60, max_hp: 100 }
}

#[test]
fn stable_save_and_order() {
    let actor = owner();
    let mut g = Group::summon(Kind::Hunt, actor, Kind::Hunt.profile()).unwrap();
    let prey = [target(4, Role::Enemy, P(1., 0.)), target(2, Role::Enemy, P(-1., 0.))];
    let mut out = Vec::new();
    for _ in 0..23 {
        g.advance(actor, &prey, &mut out);
    }
    let mut save: Group = serde_json::from_str(&serde_json::to_string(&g).unwrap()).unwrap();
    let reverse = [prey[1], prey[0]];
    let mut forward = Vec::new();
    let mut backward = Vec::new();
    for _ in 0..97 {
        g.advance(actor, &prey, &mut forward);
        save.advance(actor, &reverse, &mut backward);
        assert_eq!(g, save);
    }
    assert_eq!(forward, backward);
    assert!(!forward.is_empty() && forward.iter().all(|i| i.victim == 2));
}

fn group(kind: Kind) -> Group {
    Group::summon(kind, owner(), kind.profile()).unwrap()
}

fn run(g: &mut Group, contacts: &[Contact], ticks: u16) -> Vec<Impact> {
    let mut hits = Vec::new();
    for _ in 0..ticks {
        g.advance(owner(), contacts, &mut hits);
    }
    hits
}

#[test]
fn inheritance_and_lifetime() {
    for k in Kind::ALL {
        let mut g = group(k);
        let tune = g.profile();
        assert_eq!(g.members().len(), usize::from(tune.count));
        assert_eq!(g.members()[0].max_hp, 5 * u32::from(tune.health_percent));
        assert_eq!(g.members()[0].power, u32::from(tune.attack_percent));
        assert!(g.command(Order::Follow));
        let set = [target(6, Role::Enemy, P(1., 0.)), target(7, Role::Missile, P(2., 3.))];
        assert!(run(&mut g, &set, tune.duration).is_empty());
        assert!(!g.finished() && g.members()[0].hp != 0);
        run(&mut g, &set, 1);
        assert!(!g.command(Order::Auto) && g.members()[0].hp == 0);
        assert_eq!(g.members()[0].pose, Pose::Die);
        run(&mut g, &set, RETIRE);
        assert!(g.finished() && g.members().iter().all(|m| !m.visible()));
        let tick = g.ticks();
        assert!(run(&mut g, &set, 50).is_empty());
        assert_eq!(g.ticks(), tick);
    }
}

#[test]
fn reject_corrupt_stats_and_locations() {
    let k = Kind::Sovereign;
    let p = k.profile();
    for bad in [
        Profile { count: 0, ..p },
        Profile { count: 9, ..p },
        Profile { speed: f32::NAN, ..p },
        Profile { range: p.sense + 1., ..p },
        Profile { sense: f32::INFINITY, ..p },
        Profile { duration: ARRIVE, ..p },
        Profile { recovery: 0, ..p },
        Profile { windup: u16::MAX, ..p },
        Profile { health_percent: 0, ..p },
    ] {
        assert!(Group::summon(k, owner(), bad).is_err());
    }
    let at = P(f32::NAN, 0.);
    assert!(Group::summon(k, Owner { at, ..owner() }, p).is_err());
    let mut g = Group::summon(k, Owner { power: u32::MAX, ..owner() }, p).unwrap();
    assert!(!g.command(Order::Guard(at)));
    assert!(!g.damage(8, 101) && !g.damage(0, 0));
    assert_eq!(g.members()[0].power, u32::MAX);
    for _ in 0..3 {
        assert!(g.claim(0));
    }
    assert!(!g.claim(0) && !group(Kind::Coil).claim(0));
    assert!(run(&mut g, &[target(4, Role::Enemy, at)], 60).is_empty());
}

#[test]
fn interruption_cancels_windup() {
    let mut g = group(Kind::Howdah);
    let set = [target(9, Role::Enemy, P(2., 0.))];
    let windup = g.profile().windup;
    assert!(run(&mut g, &set, ARRIVE + windup - 1).is_empty());
    assert_eq!(g.members()[0].pose, Pose::Attack);
    let mut dead = g.clone();
    let mut hits = Vec::new();
    dead.advance(Owner { alive: false, ..owner() }, &set, &mut hits);
    assert!(hits.is_empty() && dead.members()[0].hp == 0);
    assert!(g.damage(0, 1));
    assert!(run(&mut g, &set, 6).is_empty());
    assert_eq!(g.members()[0].pose, Pose::Hit);
    assert!(run(&mut g, &set, windup - 1).is_empty());
    assert!(g.command(Order::Follow));
    assert!(run(&mut g, &set, 5).is_empty());
    assert!(g.command(Order::Auto));
    let hit = run(&mut g, &set, windup + 3);
    assert_eq!(hit.len(), 1);
    assert_eq!(hit[0].contact, set[0].at);
    assert!(g.damage(0, u32::MAX));
    assert!(run(&mut g, &set, 75).is_empty() && g.finished());
}

#[test]
fn guard_and_pin_ignore_other_enemies() {
    let mut g = group(Kind::Bastion);
    let set = [target(5, Role::Enemy, P(1., 1.)), target(6, Role::Enemy, P(8., 0.))];
    assert!(g.command(Order::Guard(P(0., 0.))));
    assert!(run(&mut g, &set[1..], 72).is_empty());
    assert_eq!(g.members()[0].at, P(0., 0.));
    assert!(g.command(Order::Mark(6)));
    let hits = run(&mut g, &set, 75);
    assert!(!hits.is_empty() && hits.iter().all(|hit| hit.victim == 6 && hit.destination.0 > 8.));
    assert!(run(&mut g, &set[..1], 11).is_empty());
    assert!(g.command(Order::Auto));
    assert_eq!(run(&mut g, &set[..1], 61)[0].victim, 5);
}

#[test]
fn interception_and_triage() {
    let mut g = group(Kind::Swift);
    let mut c = [target(1, Role::Enemy, P(0., 1.)), target(2, Role::Missile, P(3., 3.))];
    let mut hits = vec![];
    // The world consumes an intercepted projectile in the same tick, before it builds the next query.
    for _ in 0..45 {
        g.advance(owner(), &c, &mut hits);
        if !hits.is_empty() {
            c[1].hp = 0;
        }
    }
    assert_eq!(hits.len(), 1);
    assert_eq!(hits[0].victim, 2);
    let mut g = group(Kind::Beacon);
    let mut set = [target(2, Role::Friend, P(1., 1.)), target(3, Role::Friend, P(6., 3.)), c[0]];
    set[1].max_hp = 150;
    assert_eq!(run(&mut g, &set, 49)[0].victim, 3);
    set[1].hp = 150;
    assert_eq!(run(&mut g, &set, 44)[0].victim, 2);
    set[0].hp = set[0].max_hp;
    assert!(run(&mut g, &set, 59).is_empty());
}

#[test]
fn carrier_and_passenger_return_together() {
    let mut g = group(Kind::Ark);
    let set = [target(5, Role::Friend, P(7.1, 1.))];
    let mut all = Vec::new();
    for _ in 0..60 {
        g.advance(owner(), &set, &mut all);
        if g.members()[0].passenger.is_some() {
            break;
        }
    }
    assert_eq!(g.members()[0].passenger, Some(5));
    assert!(all.is_empty());
    let mut lost = g.clone();
    assert!(lost.damage(0, u32::MAX));
    assert!(lost.members()[0].passenger.is_none() && run(&mut lost, &set, 43).is_empty());
    let mut recalled = g.clone();
    assert!(recalled.command(Order::Follow));
    assert!(recalled.members()[0].passenger.is_none() && run(&mut recalled, &set, 25).is_empty());
    let arrival = run(&mut g, &set, 24);
    assert_eq!(arrival.len(), 1);
    assert_eq!(arrival[0].origin, arrival[0].destination);
    assert!(arrival[0].destination.dist2(owner().at) < 7.);
}

#[test]
fn formation_has_one_lane_per_charger() {
    let mut g = group(Kind::Cavalry);
    let hits = run(&mut g, &[target(1, Role::Enemy, P(3., 0.))], 41);
    assert_eq!(hits.len(), 3);
    for (i, a) in hits.iter().enumerate() {
        assert!(hits[i + 1..].iter().all(|b| a.origin.dist2(b.origin) > 2.));
    }
}

#[test]
fn checkpoints_validate_members_and_preserve_every_pose() {
    for kind in Kind::ALL {
        let mut party = group(kind);
        let role = match kind {
            Kind::Ark | Kind::Beacon => Role::Friend,
            Kind::Swift => Role::Missile,
            _ => Role::Enemy,
        };
        let cells = [target(1, role, P(2., 1.)), target(2, role, P(-2., 3.))];
        for t in 0..400 {
            if t == 38 {
                party.damage(0, 2);
            }
            party.advance(owner(), &cells, &mut Vec::new());
            let json = serde_json::to_string(&party).unwrap();
            assert_eq!(party, serde_json::from_str(&json).unwrap());
        }
        assert!(party.finished());
        let mut corrupt = serde_json::to_value(&party).unwrap();
        corrupt["members"][0]["down"] = 65535.into();
        assert!(serde_json::from_value::<Group>(corrupt).is_err());
        let mut surplus = party.clone();
        surplus.members.resize(9, party.members[0].clone());
        assert!(serde_json::from_value::<Group>(serde_json::to_value(surplus).unwrap()).is_err());
    }
}

#[test]
fn arriving_rescuer_cannot_collect_an_existing_passenger() {
    let spec = Profile { count: 2, ..Kind::Ark.profile() };
    let mut party = Group::summon(Kind::Ark, owner(), spec).unwrap();
    let hurt = [target(17, Role::Friend, P(11., -1.))];
    for _ in 0..80 {
        party.damage(0, 1);
        party.advance(owner(), &hurt, &mut Vec::new());
        if party.members[1].passenger.is_some() {
            break;
        }
    }
    assert_eq!(party.members[1].passenger, Some(17));
    assert!(run(&mut party, &hurt, 6).is_empty());
    assert_eq!(party.members[0].target, None);
    assert_eq!(party.members[1].passenger, Some(17));
}

#[test]
fn a_fatal_blow_carries_through_without_damaging_a_second_victim() {
    let mut g = group(Kind::Sovereign);
    let foe = target(11, Role::Enemy, P(0., 0.1));
    let mut hits = Vec::new();
    for _ in 0..90 {
        g.advance(owner(), &[foe], &mut hits);
        if !hits.is_empty() {
            break;
        }
    }
    assert_eq!(hits.len(), 1);
    let length = hits[0].origin.dist2(foe.at);
    assert!((15.4..=17.5).contains(&length));
    assert!(run(&mut g, &[], 5).is_empty());
    let sample = g.figures().next().unwrap();
    assert!(sample.pose == Pose::Attack && sample.phase > 0.9 && sample.aim == foe.at);
    assert!(g.command(Order::Follow));
    assert!(run(&mut g, &[], 1).is_empty());
    assert_ne!(g.members()[0].pose, Pose::Attack);
}

#[test]
fn cancelled_spring_retracts_without_an_impact_after_reload() {
    let mut pack = group(Kind::Hunt);
    let prey = [target(37, Role::Enemy, P(4., 1.))];
    for _ in 0..51 {
        if pack.members()[0].strike + 1 == pack.profile().windup {
            break;
        }
        run(&mut pack, &prey, 1);
    }
    assert_eq!(pack.members()[0].strike + 1, pack.profile().windup);
    let phase = pack.figures().next().unwrap().phase;
    assert!(pack.command(Order::Follow));
    for age in 1..=5 {
        assert!(run(&mut pack, &prey, 1).is_empty());
        let m = pack.figures().next().unwrap();
        assert!(m.target.is_none());
        if age < 5 {
            let step = m.release.unwrap();
            assert_eq!(step.phase, phase);
            assert_eq!(step.age, age);
            pack = serde_json::from_str(&serde_json::to_string(&pack).unwrap()).unwrap();
        } else {
            assert!(m.release.is_none());
        }
    }
}
