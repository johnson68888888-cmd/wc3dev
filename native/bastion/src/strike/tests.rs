//! The frame that strikes is shown on the step that hurts, for whoever strikes the ordinary blow.
use super::*;
use crate::lab::{Exhibit, Play};
use crate::tests::setup;
fn frame(r: &Rules, k: UnitKind) -> f32 {
    20. + 19. * contact(r, k)
}
/// The first step at which `k` strikes in the laboratory, and the match right after it.
fn struck(r: &Rules, k: UnitKind, haste: bool) -> Sim {
    let (_, mut g) = setup();
    g.exhibit(r, Exhibit { unit: Some(k.index()), play: Play::Attack, ..Default::default() }).unwrap();
    if haste {
        let seat = g.s.acting;
        g.s.seats[seat].kit.haste = u32::MAX
    }
    for _ in 0..200 {
        // Nobody falls: a round is about the clock alone.
        for u in g.s.units.iter_mut().filter(|u| u.k != k) {
            u.max = 1e7;
            u.hp = 1e7
        }
        g.step(r);
        if me(&g, k).swing == g.s.step {
            return g;
        }
    }
    panic!("{k:?} never strikes")
}
fn me(g: &Sim, k: UnitKind) -> Body {
    *g.s.units.iter().find(|u| u.k == k && g.s.teams.guided(u.seat)).unwrap()
}
fn wounds(g: &Sim) -> bool {
    let t = g.s.step;
    g.s.shots.iter().any(|m| m.fired == t) || g.s.units.iter().any(|u| u.hit == t && !g.s.teams.guided(u.seat))
}
#[test]
fn soldiers_and_heroes_strike_on_the_contact_frame() {
    let (r, _) = setup();
    let hires = ["hammer-guard", "dwarf-gunner", "dwarf-mortar", "woodland-pikeman", "net-hunter", "colossus"]
        .map(|k| UnitKind::at(UnitKind::BASE.iter().position(|b| *b == format!("core:hire-{k}")).unwrap()));
    for k in UnitKind::HEROES.into_iter().chain(UnitKind::SOLDIERS).chain(hires) {
        for haste in [false, true] {
            let mut g = struck(&r, k, haste);
            for round in 0..3 {
                let u = me(&g, k);
                let pose = g.strike_pose(&r, &u).unwrap();
                assert!(pose.lands && (pose.at - frame(&r, k)).abs() < 1e-3, "{k:?} {round}: {}", pose.at);
                // An evading target is still struck at.
                assert!(round > 0 || wounds(&g) || r.units[k].evade > 0., "{k:?} hurts nobody");
                let (period, mut last) = (u.cool - u.swing, pose.at);
                for step in 1..period {
                    g.step(&r);
                    let u = me(&g, k);
                    let pose = g.strike_pose(&r, &u).unwrap_or_else(|| panic!("{k:?} idles in step {step}"));
                    assert!(!pose.lands && u.swing < g.s.step);
                    let gone = (pose.at - last + if pose.at < last { 19. } else { 0. }).abs();
                    assert!((gone - pose.pace).abs() < 1e-3, "{k:?} jumps by {gone} in step {step} of {period}");
                    last = pose.at
                }
                g.step(&r);
                assert_eq!(me(&g, k).swing, g.s.step, "{k:?} waits for more than its period")
            }
        }
    }
}
#[test]
fn the_swing_ends_and_no_other_begins_when_nobody_is_left() {
    let (r, _) = setup();
    let k = UnitKind::GUARD;
    let mut g = struck(&r, k, false);
    g.lab = None;
    g.s.units.retain(|u| u.k == k);
    let mut shown = 0;
    let period = me(&g, k).cool - me(&g, k).swing;
    for _ in 0..period * 2 {
        g.step(&r);
        let u = me(&g, k);
        match g.strike_pose(&r, &u) {
            Some(pose) => {
                assert!(pose.at > frame(&r, k), "wound up for nobody");
                shown += 1
            }
            None => assert!(shown > 0),
        }
    }
    assert!(shown > 4 && shown < period / 2 + 1)
}
#[test]
fn whoever_walks_away_walks() {
    let (r, _) = setup();
    let k = UnitKind::RANGER;
    let mut g = struck(&r, k, false);
    g.lab = None;
    let i = g.s.units.iter().position(|u| u.k == k).unwrap();
    g.s.units[i].goal = Some(g.s.units[i].pos.offset(0., -9.));
    g.step(&r);
    let u = me(&g, k);
    assert!(u.cool > g.s.step && g.strike_pose(&r, &u).is_none());
}
#[test]
fn raiders_land_their_blow_on_the_contact_frame() {
    let (r, _) = setup();
    for k in [UnitKind::WALKER, UnitKind::RUNNER, UnitKind::FATTY, ELITE, SPITTER] {
        let (_, mut g) = setup();
        g.s.units.clear();
        let (seat, own) = (g.s.raider(), g.s.acting);
        let p = P(24.5, 0.5);
        g.s.spawn(&r, own, UnitKind::GUARD, p, false);
        g.s.spawn(&r, seat, k, p.offset(r.units[k].body + 0.5, 0.), false);
        let raider = g.s.units[1].id;
        let (mut blows, mut last) = (0, 0.);
        for _ in 0..200 {
            for u in &mut g.s.units {
                u.hp = u.max;
                if u.id != raider {
                    u.stun = g.s.step + 9
                }
            }
            g.step(&r);
            let u = *g.s.units.iter().find(|u| u.id == raider).unwrap();
            let Some(pose) = g.strike_pose(&r, &u) else { continue };
            assert!(pose.at >= 20. && pose.at < 39., "{k:?} {}", pose.at);
            assert!(pose.at >= last || u.swing == g.s.step, "{k:?} goes back");
            last = pose.at;
            if pose.lands {
                // Half a step of rounding at most.
                assert!((pose.at - frame(&r, k)).abs() <= pose.pace * 0.51, "{k:?} {}", pose.at);
                assert!(g.s.units[0].hit == g.s.step || g.s.shots.iter().any(|m| m.fired == g.s.step), "{k:?}");
                blows += 1
            }
        }
        assert!(blows >= 3, "{k:?} {blows}")
    }
}
#[test]
fn a_shot_leaves_the_hand_and_still_meets_its_target() {
    let (r, _) = setup();
    for k in [UnitKind::RANGER, UnitKind::MORTAR, UnitKind::PRIEST, UnitKind::SCOUT] {
        let g = struck(&r, k, false);
        let u = me(&g, k);
        let mut view = crate::view::View::default();
        view.pack(&g, &r);
        let m = g.s.shots.iter().find(|m| m.fired == g.s.step).unwrap();
        let row = &view.tracers[..16];
        let (x, z) = (row[3] - u.pos.0, row[11] - u.pos.1);
        let ahead = x * math::sin(u.yaw) + z * math::cos(u.yaw);
        assert!(ahead > 0.6 && ahead < 1.6, "{k:?} {ahead}");
        assert!(row[3] != m.src.0 || row[11] != m.src.1);
    }
    // A bullet has no arrow. Its ray starts at the muzzle too.
    for k in [UnitKind::SNIPER, UnitKind::GUNNER] {
        let g = struck(&r, k, false);
        let mut view = crate::view::View::default();
        view.pack(&g, &r);
        assert!(view.tracers.is_empty());
        let m = g.s.shots.iter().find(|m| m.fired == g.s.step).unwrap();
        let (p, high) = crate::view::release::muzzle(&r, k, m.src, m.dst, 0.).unwrap();
        let ahead = math::sqrt(p.dist2(m.src));
        assert!(ahead > 0.6 && ahead < 1.8 && high > 0.6 && high < 1.9, "{k:?} {ahead} {high}");
    }
}

/// A repeated ram starts on the draw and never drops its log to idle between impacts.
/// A single blow ends after the same recovery. Both throw chips on contact.
#[test]
fn the_beam_and_its_splinters_land_together() {
    for once in [true, false] {
        let (r, mut g) = setup();
        let k = r.legion.crowd.ram.unit;
        let show = Exhibit { unit: Some(k.index()), play: Play::Attack, once, ..Default::default() };
        g.exhibit(&r, show).unwrap();
        let mut strikes = Vec::new();
        let mut returned = false;
        let period = ticks(r.units[k].rate);
        for step in 1..period * 3 {
            g.step(&r);
            let u = me(&g, k);
            let pose = g.strike_pose(&r, &u);
            let chips = g.s.band.rabble.scars.iter().any(|s| s.at == g.s.step);
            assert_eq!(chips, u.swing == g.s.step, "step {step}");
            if chips {
                assert!(wounds(&g));
                strikes.push(step)
            }
            let recovery = (1. - contact(&r, k)) * period as f32;
            if once && !strikes.is_empty() && (step - strikes[0]) as f32 >= recovery {
                assert!(pose.is_none());
                returned = true;
                continue;
            }
            let pose = pose.unwrap_or_else(|| panic!("Idle at {step}"));
            assert_eq!(chips, pose.lands);
            if chips {
                assert!((pose.at - frame(&r, k)).abs() < 1e-3)
            } else if strikes.is_empty() {
                assert!(pose.at < frame(&r, k))
            }
        }
        assert_eq!(strikes.len(), if once { 1 } else { 3 });
        assert_eq!(returned, once);
        assert!(strikes[0] > 1)
    }
}
