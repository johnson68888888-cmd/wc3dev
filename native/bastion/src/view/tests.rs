//! Walk the full roster, then sample the laboratory's fights, casts, wounds and falls from packed draw rows.
use super::*;
use crate::{
    lab::{Exhibit, Play},
    tests::setup,
    war,
};
use meter::Meter;
use std::sync::Arc;
mod contact;
mod continuity;
mod meter;
mod picture;

fn slots(r: &Rules, k: UnitKind, book: &Value) -> Vec<usize> {
    let alias = if let Some(m) = r.legion.kin(k) {
        m.unit
    } else if let Some(m) = r.arcane.mage(k) {
        m.unit
    } else if let Some(m) = r.sky.machine(k) {
        m.unit
    } else if let Some(m) = r.tide.fighter(k) {
        m.unit
    } else {
        k
    };
    if r.units[k].wild.active() {
        return (0..3).collect();
    }
    let items = book
        .as_array()
        .unwrap()
        .iter()
        .flat_map(|p| p["groups"].as_array().unwrap())
        .flat_map(|g| g["items"].as_array().unwrap());
    items
        .filter(|item| item["unit"] == r.keys.units[alias.index()])
        .flat_map(|item| item["moves"].as_array().into_iter().flatten())
        .filter(|m| m.get("missing").is_none())
        .filter_map(|m| m["slot"].as_u64().map(|i| i as usize))
        .filter(|&i| !is_hero(k) || i >= 5 || !r.champion.spells[k.hero_slot() * 5 + i].passive)
        .collect()
}
fn slope(g: &Sim, r: &Rules) -> Arc<crate::world::Board> {
    let mut b = g.board_for(r, 0).unwrap();
    let width = b.n + 1;
    for (i, h) in b.corner.iter_mut().enumerate() {
        *h = ((i % width) as f32 - (i / width) as f32) * 0.3
    }
    Arc::new(b)
}
fn crowd(g: &mut Sim, r: &Rules) {
    let center = g.s.units[0].pos;
    for i in 1..60 {
        let p = center.offset((i % 10) as f32 * 0.56 - 2.8, (i / 10) as f32 * 0.56 - 1.45);
        g.s.spawn(r, g.s.acting, UnitKind::GUARD, p, false);
        g.s.units.last_mut().unwrap().goal = Some(p.offset(25., 0.))
    }
    assert_eq!(g.s.units.len(), 60);
}
fn steer_lord(g: &mut Sim, r: &Rules, goal: Option<P>) {
    let Some(mut lord) = g.s.war.actors.first().copied() else { return };
    let mut body = g.s.units[0];
    lord.prev = body.pos;
    lord.old_yaw = lord.yaw;
    if let Some(p) = goal {
        let seat = g.s.raider();
        let target = &mut g.s.sites[0];
        target.seat = seat;
        target.p = p;
        lord.mark = target.id;
        lord.look = u32::MAX;
        lord.next = u32::MAX;
        g.decide(r, &mut lord, &mut body, 1);
    } else {
        lord.clip = war::IDLE;
    }
    lord.last = body.pos;
    g.s.units[0] = body;
    g.s.war.actors[0] = lord
}
fn road(g: &mut Sim, r: &Rules, k: UnitKind, m: &mut Meter, b: &Arc<crate::world::Board>) {
    g.exhibit(r, Exhibit { unit: Some(k.index()), ..Default::default() }).unwrap();
    g.board = Some(b.clone());
    g.s.units[0].pos = P(0.5, 0.5);
    g.s.units[0].prev = g.s.units[0].pos;
    let mut v = View::default();
    m.start();
    for step in 1..=115 {
        if step == 60 {
            crowd(g, r)
        }
        if step == 100 {
            g.s.units.truncate(1);
        }
        g.s.step = step;
        let u = &mut g.s.units[0];
        let goal = match step {
            10..=34 => Some(P(0.5, 60.5)),
            35..=99 => Some(P(60., u.pos.1)),
            _ => None,
        };
        u.goal = goal;
        g.near.rebuild(&g.s.units);
        steer_lord(g, r, goal);
        g.march(r);
        v.pack(g, r);
        m.step(g, r, &g.s.units[0], &v, true)
    }
    if !war::lord(k) {
        // Cross the large-army cutoff on a fresh walk, keeping the same 60-body test above.
        let u = &mut g.s.units[0];
        u.goal = Some(P(60., u.pos.1));
        g.s.step += 1;
        g.near.rebuild(&g.s.units);
        g.march(r);
        let u = &g.s.units[0];
        v.batches[k.index()].clear();
        v.blend.begin(14_000, g.s.step);
        v.actor(g, r, u, 0.);
        m.step(g, r, u, &v, true);
    }
}
#[derive(Clone, Copy)]
enum Trial {
    Stand,
    Flee,
    Push,
    Hurt,
    Fall,
    Cast(usize),
}
fn trial(g: &mut Sim, r: &Rules, k: UnitKind, m: &mut Meter, trial: Trial) {
    let play = match trial {
        Trial::Hurt => Play::Hurt,
        Trial::Fall => Play::Die,
        Trial::Cast(_) => Play::Cast,
        _ => Play::Attack,
    };
    let slot = if let Trial::Cast(i) = trial { i } else { 0 };
    let live = matches!(trial, Trial::Flee);
    let once = play != Play::Attack;
    let foes = if play == Play::Attack { 1 } else { 0 };
    g.exhibit(r, Exhibit { unit: Some(k.index()), play, slot, live, once, foes, ..Default::default() }).unwrap();
    let id = g.s.units[0].id;
    let mut v = View::default();
    let mut shown = false;
    m.start();
    for t in 0..match trial {
        Trial::Cast(_) => 220,
        Trial::Hurt => 40,
        _ => 100,
    } {
        let Some(i) = g.s.units.iter().position(|a| a.id == id) else { break };
        if live {
            for foe in g.s.units.iter_mut().filter(|a| a.seat != g.s.acting) {
                foe.stun = t + 5;
                foe.max = 1e6;
                foe.hp = foe.max;
                if t > 8 {
                    foe.pos.1 += r.units[k].speed * DT * 0.5;
                }
            }
        }
        if matches!(trial, Trial::Push) && t % 12 == 5 {
            let mut u = g.s.units[i];
            g.shove(&mut u, 1.57, 0.1);
            g.s.units[i] = u;
        }
        if matches!(trial, Trial::Fall) && t < 3 {
            g.s.units[i].goal = Some(P(0., 10.));
        }
        g.s.events.rows.clear();
        g.step(r);
        v.pack(g, r);
        shown |= g.lab.as_ref().is_some_and(|l| l.spent());
        if let Some(u) = g.s.units.iter().find(|a| a.id == id) {
            m.step(g, r, u, &v, false)
        }
    }
    assert!(play != Play::Cast || shown, "{k:?} slot {slot} never began");
}
#[test]
fn roster_motion_at_144_hz() {
    let (r, g) = setup();
    let book: Value = serde_json::from_str(include_str!("../../client/lab/catalog.json")).unwrap();
    let b = slope(&g, &r);
    let kinds: Vec<_> = (0..r.units.len()).filter(|i| UnitKind::at(*i) != UnitKind::COFFIN).collect();
    let mut rows = crate::tests::abreast(&kinds, |&i| {
        let k = UnitKind::at(i);
        let mut g = setup().1;
        let mut m = Meter::default();
        road(&mut g, &r, k, &mut m, &b);
        for scene in [Trial::Stand, Trial::Flee, Trial::Push, Trial::Hurt, Trial::Fall] {
            trial(&mut g, &r, k, &mut m, scene)
        }
        let moves = slots(&r, k, &book);
        for &slot in &moves {
            trial(&mut g, &r, k, &mut m, Trial::Cast(slot))
        }
        let s = m.score;
        assert!(s.frames > 1000, "{k:?} {s:?}");
        assert_eq!(s.slope, 0, "{k:?} {s:?}");
        (s.fields().iter().sum::<u32>(), i, moves.len(), s)
    });
    rows.sort_by_key(|q| std::cmp::Reverse(q.0));
    assert_eq!(rows.len() + 1, r.units.len());
    for (_, i, n, s) in rows {
        println!("MOTION {} {n} {} {} {} {:.5} {:?}", r.keys.units[i], s.frames, s.hits, s.shots, s.worst, s.fields());
        if s.boosted > 0 {
            println!("BOOST {} {}", r.keys.units[i], s.boosted)
        }
    }
}
