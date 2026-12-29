//! Replay multiplayer orders, verify outcomes and isolate defeated towns.
use super::*;
use crate::{digest, game::Sim, tests::setup};
use serde_json::json;
const A: SeatId = SeatId(0);
const B: SeatId = SeatId(1);
const C: SeatId = SeatId(2);
fn new_slot(master: &Slot, id: u8, controller: Controller, x: f32, team: u8) -> Slot {
    Slot { id: SeatId(id), controller, team, spawn: P(x, 0.5), color: [id * 17, 20, 100], ..master.clone() }
}
fn coop(r: &mut Rules) {
    let m = &mut r.mode;
    m.key = "tests:coalition".into();
    let base = m.seats[0].clone();
    for (n, x) in [(3, -24.5), (4, 25.5)] {
        m.seats.push(new_slot(&base, n, Controller::Ai, x, base.team));
    }
    m.validate().unwrap()
}
fn melee(r: &mut Rules) {
    let m = &mut r.mode;
    m.key = "tests:three".into();
    let base = m.seats[0].clone();
    m.seats = [-34.5, 0.5, 34.5]
        .into_iter()
        .enumerate()
        .map(|(i, x)| new_slot(&base, i as u8, Controller::Human, x, i as u8 + 1))
        .collect();
    m.waves.clear();
    m.guards = None;
    m.treaties.clear();
    m.victory = Victory::LastTeam;
    m.validate().unwrap()
}
fn start(r: &Rules) -> Sim {
    let mut sim = Sim::default();
    sim.start(r, 20261227, 1., false);
    sim
}
fn scripted(g: &mut Sim, r: &Rules) {
    let troops = |seat| g.s.units.iter().filter(|u| u.seat == seat && u.alive()).map(|u| u.id).collect::<Vec<_>>();
    let (b, c) = (troops(B), troops(C));
    let mut play =
        |id, o: serde_json::Value| g.player(r, id, &o.to_string()).unwrap_or_else(|e| panic!("{id:?} {o} {e}"));
    match r.mode.victory {
        Victory::LastTeam => {
            play(A, json!({"op":"build","k":"core:barracks","p":[-29,0]}));
            play(B, json!({"op":"hold","units":b}));
            play(C, json!({"op":"move","p":[5,6],"kind":"assault","units":c}));
        }
        Victory::SurviveWaves => {
            play(A, json!({"op":"build","k":"core:house","p":[6.5,0.5]}));
            play(A, json!({"op":"all"}));
            play(A, json!({"op":"hold"}));
            play(A, json!({"op":"skip"}));
        }
    }
}
fn push(g: &mut Sim, r: &Rules) {
    if g.s.step == 245 {
        let barracks = g.s.sites.iter().find(|b| b.seat == A && b.k == Building::BARRACKS).unwrap().id;
        for _ in 0..4 {
            g.player(r, A, &json!({"op":"train","site":barracks,"k":"core:ranger-unit"}).to_string()).unwrap();
        }
    }
    let dest = match g.s.step {
        1200 => [-6., 4.],
        5200 => [28., 4.],
        _ => return,
    };
    g.player(r, A, r#"{"op":"all"}"#).unwrap();
    g.player(r, A, &json!({"op":"move","p":dest,"kind":"assault"}).to_string()).unwrap()
}
fn play(r: &Rules) {
    let mut g = start(r);
    scripted(&mut g, r);
    let mut points = vec![];
    while g.s.end == 0 && g.s.step < 60000 {
        if r.mode.victory == Victory::LastTeam {
            push(&mut g, r)
        }
        g.step(r);
        if g.s.step.is_multiple_of(250) || g.s.end != 0 {
            points.push((g.s.step, digest::full(&g.s)))
        }
        if g.s.step == 720 {
            let mut restored = Sim::default();
            restored.load(r, &g.save()).unwrap();
            assert_eq!(digest::full(&restored.s), digest::full(&g.s));
            g = restored;
        }
    }
    verify_outcome(&g, r, points.len());
    let record = g.recording().unwrap();
    let mut replay = Sim::default();
    let mut actual = vec![];
    replay
        .replay(r, &record, |g| {
            if g.s.step.is_multiple_of(250) || g.s.end != 0 {
                actual.push((g.s.step, digest::full(&g.s)))
            }
        })
        .unwrap();
    assert_eq!(actual, points);
    assert_eq!(replay.recording().unwrap(), record);
    assert_eq!(replay.s.winner, g.s.winner);
}
#[test]
fn current_defense_replay() {
    let (r, _) = setup();
    play(&r)
}
#[test]
fn one_human_two_ai_vs_director() {
    let (mut r, _) = setup();
    coop(&mut r);
    play(&r)
}
#[test]
fn three_hostile_commanders() {
    let (mut r, _) = setup();
    melee(&mut r);
    play(&r)
}
#[path = "checks.rs"]
mod checks;
#[test]
fn commands_sort_by_step_sequence_and_seat_not_arrival() {
    let (mut r, _) = setup();
    melee(&mut r);
    let mut g = start(&r);
    scripted(&mut g, &r);
    let mut batch = g.history.orders.clone();
    for cmd in &mut batch {
        cmd.sequence = 1;
    }
    batch.reverse();
    let mut replay = start(&r);
    replay.playback(&r, &mut batch).unwrap();
    assert_eq!(digest::full(&g.s), digest::full(&replay.s));
    assert_eq!(batch.iter().map(|c| c.seat).collect::<Vec<_>>(), [A, B, C]);
    let mut stale = batch[1].clone();
    assert!(replay.playback(&r, std::slice::from_mut(&mut stale)).is_err());
    stale.step += 1;
    assert!(replay.playback(&r, &mut [stale]).is_err());
    assert_eq!(digest::full(&g.s), digest::full(&replay.s));
}

#[test]
fn a_defeated_owner_cannot_release_live_troops_or_block_an_opponent() {
    let (mut r, _) = setup();
    melee(&mut r);
    let mut g = start(&r);
    let slot = g.s.units.iter().position(|u| u.seat == B).unwrap();
    let soldier = g.s.units.remove(slot);
    let cc = g.s.sites.iter_mut().find(|b| b.seat == B).unwrap();
    cc.crew.push(soldier);
    cc.hp = 0.;
    g.step(&r);
    assert_eq!(g.s.end, 0);
    assert!(g.s.seats[B].eliminated);
    assert!(g.s.units.iter().all(|u| u.seat != B || !u.alive()));
    assert_eq!(g.s.seats[B].deaths, r.preset.start_rangers as u32);
    assert_eq!(g.s.units.iter().find(|u| u.id == soldier.id).unwrap().age, 1);
    let save = g.save();
    g.load(&r, &save).unwrap();
    g.step(&r);
    assert_eq!(g.s.seats[B].deaths, r.preset.start_rangers as u32);
}

#[test]
fn casualties_reduce_camp_strength_even_without_a_surviving_commander_to_pay() {
    let (mut r, mut g) = setup();
    r.mode.treaties.clear();
    g.expedition(&r, 0, r.maps[0].home, 1., true, 0).unwrap();
    let source = g.s.raider();
    assert!(g.s.teams.hostile(source, g.s.guards()));
    let camp = g.s.camps.iter().position(|c| c.left > 0).unwrap();
    let gold = g.s.seats[A].gold;
    for u in &mut g.s.units {
        if u.camp as usize == camp + 1 {
            u.credit = Some(source);
            u.hp = 0.;
        }
    }
    g.step(&r);
    assert_eq!(g.s.camps[camp].left, 0);
    assert_eq!(g.s.seats[A].gold, gold);
    assert_eq!(g.s.seats[A].leader.xp, 0);
    let saved = g.save();
    g.load(&r, &saved).unwrap();
    assert_eq!(g.save(), saved);
}

#[test]
fn the_horde_is_a_foe_although_it_holds_no_town() {
    let (_, g) = setup();
    assert!(g.s.foes() >> g.s.raider().0 & 1 == 1);
    assert!(g.s.foes() >> g.s.acting.0 & 1 == 0);
}
fn verify_outcome(g: &Sim, r: &Rules, checks: usize) {
    let result: Vec<_> =
        g.s.mode
            .seats
            .iter()
            .map(|slot| {
                let a = &g.s.seats[slot.id];
                (slot.id.0, a.eliminated, a.ai.actions, a.kills, a.deaths, g.s.base(slot.id).map(|b| b.hp))
            })
            .collect();
    println!(
        "{} at step {} wave {} winner {:?}, {} inputs, {} checks, actors {result:?}",
        r.mode.key,
        g.s.step,
        g.s.phase().number,
        g.s.winner,
        g.history.orders.len(),
        checks
    );
    assert_ne!(g.s.end, 0);
    assert!(g.s.winner.is_some());
    if r.mode.victory == Victory::LastTeam {
        assert_eq!(g.s.live_seats().count(), 1);
        assert_eq!(g.s.phase().number, 0);
    }
    for ai in members(g.s.teams.ai) {
        assert!(g.s.seats[ai].ai.actions >= 4)
    }
    assert!(g.history.orders.iter().all(|cmd| r.mode.slot(cmd.seat).controller == Controller::Human));
}
