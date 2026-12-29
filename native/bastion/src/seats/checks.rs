//! Seat authority, shared sight, staggered decisions and elimination checks.
use super::*;
#[test]
fn no_cross_team_control_and_revocable_grants() {
    let (mut r, _) = setup();
    melee(&mut r);
    r.mode.seats[B.index()].team = r.mode.slot(A).team;
    let mut g = start(&r);
    let guest = g.s.units.iter().find(|u| u.seat == B).unwrap().id;
    let target = g.s.units.iter().find(|u| u.seat == C).unwrap().id;
    let hold = json!({"op":"hold","units":[guest]}).to_string();
    let give = json!({"op":"send_resources","to":B,"gold":65,"wood":15}).to_string();
    assert!(g.player(&r, A, &hold).is_err());
    assert!(g.player(&r, C, &give).is_err());
    assert!(g.player(&r, A, r#"{"op":"send_resources","to":1,"gold":-1,"wood":4}"#).is_err());
    let grant = |enabled| json!({"op":"authorize","seat":A,"enabled":enabled}).to_string();
    assert!(g.player(&r, C, &grant(true)).is_err());
    g.player(&r, B, &grant(true)).unwrap();
    g.player(&r, A, &give).unwrap();
    assert_eq!((g.s.seats[A].gold, g.s.seats[B].gold, g.s.seats[C].gold), (235, 365, 300));
    assert_eq!((g.s.seats[A].wood, g.s.seats[B].wood, g.s.seats[C].wood), (165, 195, 180));
    let prev = g.save();
    assert!(g.player(&r, A, &json!({"op":"hold","units":[guest,target]}).to_string()).is_err());
    assert_eq!(prev, g.save());
    g.player(&r, A, &hold).unwrap();
    g.player(&r, B, &grant(false)).unwrap();
    assert!(g.player(&r, A, &hold).is_err());
    assert!(g.player(&r, C, &hold).is_err());
    assert!(g.player(&r, SeatId(23), &hold).is_err());
}
#[test]
fn same_unit_can_fight_every_opponent() {
    let (mut r, _) = setup();
    melee(&mut r);
    let mut g = start(&r);
    let mut ids = vec![];
    for seat in [A, B, C] {
        let j = g.s.units.iter().position(|u| u.seat == seat).unwrap();
        g.s.units[j].pos = P(4. * seat.0 as f32, 21.);
        ids.push(g.s.units[j].id);
    }
    g.near.rebuild(&g.s.units);
    for (i, id) in [A, B, C].into_iter().enumerate() {
        for adv in [A, B, C] {
            if adv != id {
                assert!(g.s.teams.hostile(id, adv));
                let q = json!({"op":"attack","id":ids[adv.index()],"units":[ids[i]]}).to_string();
                g.player(&r, id, &q).unwrap()
            }
        }
    }
    g.step(&r);
    for id in [A, B, C] {
        let m = g.s.shots.iter().find(|m| m.seat == id).unwrap();
        let enemy = g.s.units.iter().find(|u| u.id == m.id).unwrap();
        assert!(g.s.teams.hostile(id, enemy.seat))
    }
}
fn plains() -> (crate::tests::Book, Sim, Vec<P>) {
    let (mut r, mut g) = setup();
    melee(&mut r);
    let board = g.board_for(&r, 5).unwrap();
    let mut bases = vec![r.maps[5].home];
    for i in 0..board.n * board.n {
        let q = P::from_tile(i, board.n);
        if board.found(q) && bases.iter().all(|p| p.dist2(q) > 100. * 100.) {
            bases.push(q);
            if bases.len() == 3 {
                break;
            }
        }
    }
    assert_eq!(bases.len(), 3);
    for (slot, p) in r.mode.seats.iter_mut().zip(&bases) {
        slot.spawn = *p;
    }
    g.expedition(&r, 5, bases[0], 1., true, 0).unwrap();
    (r, g, bases)
}
#[test]
fn fog_is_owned_and_shared_only_by_agreement() {
    let (mut r, mut g, bases) = plains();
    for seat in [A, B, C] {
        for (i, &p) in bases.iter().enumerate() {
            assert_eq!(g.as_seat(seat, |g| g.s.visible(p)), i == seat.index());
        }
    }
    r.mode.seats[1].team = r.mode.slot(A).team;
    g.expedition(&r, 5, bases[0], 1., true, 0).unwrap();
    assert_eq!(g.s.seats[A].eyes.mask, g.s.seats[B].eyes.mask);
    assert!(g.s.visible(bases[1]));
    assert!(!g.s.visible(bases[2]));
    assert!(!g.as_seat(C, |g| g.s.visible(bases[0])));
    let summary: serde_json::Value = serde_json::from_str(&g.summary(&r)).unwrap();
    let seen = summary["sites"].as_array().unwrap();
    assert_eq!(seen.len(), 2);
    assert_eq!(seen.iter().filter(|b| b["own"] == true).count(), 1);
    let save = g.save();
    g.load(&r, &save).unwrap();
    assert_eq!(g.save(), save);
}
#[test]
fn configuration_not_roster_controls_authority_and_wave_cost() {
    let (mut r, _) = setup();
    let source = r.mode.waves.first().unwrap().seat;
    let mut g = start(&r);
    assert!(!g.s.teams.guided(source));
    assert!(g.s.can_arrive(&r, source, UnitKind::WALKER));
    assert!(!g.s.teams.hostile(source, g.s.guards()));
    for controller in [Controller::Ai, Controller::Human] {
        let slot = &mut r.mode.seats[source.index()];
        slot.controller = controller;
        slot.free_waves = false;
        slot.subsidy = Resources { gold: 37, wood: 6 };
        let mut g = start(&r);
        assert!(g.s.teams.guided(source));
        assert!(!g.s.can_arrive(&r, source, UnitKind::WALKER));
        for _ in 0..HZ * r.income {
            g.step(&r)
        }
        assert_eq!((g.s.seats[source].gold, g.s.seats[source].wood), (37, 6));
        assert!(g.s.can_arrive(&r, source, UnitKind::WALKER));
        assert_eq!(g.s.seats[source].gold, 36);
        if controller == Controller::Human {
            let id = g.s.units.iter().find(|u| u.seat == source).unwrap().id;
            let order = json!({"op":"move","units":[id],"p":[3.5,16.5]}).to_string();
            assert!(g.player(&r, A, &order).is_err());
            g.player(&r, source, &order).unwrap();
            assert!(g.s.tactics.active(id));
            assert!(!g.s.units.iter().find(|u| u.id == id).unwrap().asleep);
        }
    }
}
#[test]
fn ai_thinks_on_distinct_steps_for_its_own_town() {
    let (mut r, _) = setup();
    coop(&mut r);
    let mut g = start(&r);
    let ais: Vec<_> = members(g.s.teams.ai).collect();
    let selected = g.ui.site;
    let mut pending = Vec::new();
    for _ in 0..800 {
        let due = ais.iter().filter(|&&i| g.s.seats[i].ai.next == g.s.step + 1).count();
        assert!(due <= 1);
        if due > 0 {
            pending.push(g.s.step)
        }
        g.step(&r);
    }
    assert!(pending.len() > 20);
    assert!(g.history.orders.is_empty());
    assert_eq!(selected, g.ui.site);
    for &id in &ais {
        assert!(g.s.sites.iter().any(|b| b.seat == id && b.k == Building::HOUSE && b.ready()));
        assert!(g.as_seat(id, |g| g.population(&r).0) > 4);
        assert!(g.s.seats[id].gold < g.s.seats[A].gold)
    }
    // A town's men chase the first raiders before they come home to stand guard, each town in its own time.
    let mut guarded = vec![false; ais.len()];
    for _ in 0..1600 {
        g.step(&r);
        for (held, &id) in guarded.iter_mut().zip(&ais) {
            *held |= g.s.units.iter().any(|u| u.seat == id && u.hold)
        }
    }
    assert!(guarded.iter().all(|&held| held), "{guarded:?}");
}
#[test]
fn loss_of_one_base_does_not_end_the_team() {
    let (mut r, _) = setup();
    coop(&mut r);
    let mut g = start(&r);
    let base = g.s.sites.iter_mut().find(|b| b.seat == A).unwrap();
    base.hp = 0.;
    g.step(&r);
    assert_eq!(g.s.end, 0);
    assert_eq!(g.s.live_seats().count(), 2);
    assert!(g.s.seats[A].eliminated);
    assert!(g.player(&r, A, r#"{"op":"skip"}"#).is_err());
    let save = g.save();
    g.load(&r, &save).unwrap();
    for cc in g.s.sites.iter_mut().filter(|b| b.k == CC) {
        cc.hp = 0.
    }
    g.step(&r);
    assert_eq!(g.s.end, -1);
    assert_eq!(g.s.winner, Some(r.mode.slot(g.s.raider()).team))
}
#[test]
fn eight_commanders_plus_two_sources_and_invalid_saves() {
    let (mut r, _) = setup();
    for i in 3..10 {
        let slot = new_slot(&r.mode.seats[0], i, Controller::Ai, 10. * (i - 2) as f32 + 0.5, i + 1);
        r.mode.seats.push(slot);
    }
    r.mode.seats.reverse();
    r.mode.validate().unwrap();
    let mut g = start(&r);
    let original = g.save();
    assert_eq!(g.s.sites.len(), 8);
    assert_eq!(g.s.mode.seats.len(), 10);
    for field in ["units", "sites"] {
        let mut data: serde_json::Value = serde_json::from_str(&original).unwrap();
        data["state"][field][0]["seat"] = json!(30);
        assert!(g.load(&r, &data.to_string()).is_err());
        assert_eq!(original, g.save())
    }
    r.mode.seats[B.index()].base = true;
    assert!(r.mode.validate().is_err());
    r.mode.seats[B.index()].base = false;
    r.mode.seats[B.index()].id = C;
    assert!(r.mode.validate().is_err())
}
#[test]
fn own_hero_tech_inventory_and_income_survive_storage() {
    let (mut r, _) = setup();
    melee(&mut r);
    let mut g = start(&r);
    for (id, hero) in [(A, UnitKind::IRON_GUARD), (B, HERO)] {
        g.as_seat(id, |g| {
            let pos = g.s.centre().offset(0., -6.);
            g.s.spawn(&r, id, hero, pos, false);
            g.hero_spawned(&r, hero);
            g.s.seats[id].kit.mats[0] = id.0 as u32 + 1;
        });
    }
    g.s.seats[B].tech.levels[0] = 1;
    g.s.seats[B].tech.refresh(&r);
    let saved = g.save();
    g.load(&r, &saved).unwrap();
    assert_eq!(g.s.seats[B].tech.levels[0], 1);
    assert_eq!(g.s.seats[A].tech.levels[0], 0);
    assert_eq!(g.s.seats[C].hero, None);
    assert_eq!(g.s.seats[A].kit.mats[0], 1);
    assert_eq!(g.s.seats[B].kit.mats[0], 2);
    assert_ne!(g.s.seats[A].leader.id, g.s.seats[B].leader.id);
    assert_eq!(g.s.seats[A].hero, Some(UnitKind::IRON_GUARD));
    assert_eq!(g.s.seats[B].hero, Some(HERO));
    assert_ne!(g.s.seats[B].sheet.stats.hp, g.s.seats[A].sheet.stats.hp)
}
#[test]
fn lost_seat_releases_landmarks_but_never_respawns_a_collected_cache() {
    use crate::frontier::defs::Kind;
    let (r, mut g, _) = plains();
    let sites = &r.maps[5].layer.sites;
    let mine = sites.iter().position(|v| v.kind == Kind::Mine).unwrap();
    let cache = sites.iter().position(|v| v.kind == Kind::Cache).unwrap();
    let point = g.approach(&r, sites[mine].p()).unwrap();
    for i in [mine, cache] {
        let claim = &mut g.s.seats[B].frontier.claims[i];
        claim.own = true;
        claim.progress = 1.;
    }
    g.s.sites.iter_mut().find(|b| b.seat == B).unwrap().hp = 0.;
    g.step(&r);
    assert!(g.s.seats[B].eliminated);
    assert!(!g.s.claimed(mine));
    assert!(g.s.claimed(cache));
    let soldier = g.s.units.iter_mut().find(|u| u.seat == A).unwrap();
    soldier.pos = point;
    soldier.prev = point;
    soldier.hold = true;
    for _ in 0..ticks(r.frontier.take_t) + r.frontier.every {
        g.step(&r)
    }
    assert!(g.s.seats[A].frontier.claims[mine].own);
    let save = g.save();
    g.load(&r, &save).unwrap();
    assert!(g.s.claimed(cache));
    assert_eq!(g.save(), save);
}
