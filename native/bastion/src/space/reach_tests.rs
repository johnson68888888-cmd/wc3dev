//! A blow lands at rule range plus the target's body, and never from further off.
use super::*;
use crate::tests::setup;
const KEEP: P = P(24.5, 0.5);
/// Whoever strikes the ordinary blow for a player. The ghoul's numbers come from his master's spell.
fn fighters(r: &Rules) -> Vec<UnitKind> {
    (0..r.units.len())
        .map(UnitKind::at)
        .filter(|&k| {
            let own = r.tide.fighter(k).is_some() || r.sky.machine(k).is_some() || r.arcane.mage(k).is_some();
            let d = &r.units[k];
            d.enlisted(k) && !own && !d.wild.active() && d.damage > 0.
        })
        .collect()
}
/// Whether `k`, who may not walk, strikes at a pinned `foe` this far off.
fn strikes(r: &Rules, k: UnitKind, foe: UnitKind, far: f32) -> bool {
    let (_, mut g) = setup();
    g.s.units.clear();
    let (own, seat) = (g.s.acting, g.s.raider());
    g.s.spawn(r, own, k, KEEP, false);
    g.s.spawn(r, seat, foe, KEEP.offset(far, 0.), false);
    if is_hero(k) {
        g.hero_spawned(r, k)
    }
    for _ in 0..12 {
        for (i, u) in g.s.units.iter_mut().enumerate() {
            u.pos = KEEP.offset(far * i as f32, 0.);
            u.prev = u.pos;
            u.hp = u.max;
            u.hold = true;
            if i == 1 {
                u.stun = u32::MAX
            }
        }
        g.step(r);
        if g.s.units[0].swing > 0 {
            return true;
        }
    }
    false
}
#[test]
fn a_blow_reaches_to_the_body_and_no_further() {
    let (r, _) = setup();
    let all = fighters(&r);
    assert!(all.len() >= 16, "{}", all.len());
    for k in all {
        let d = &r.units[k];
        for foe in [UnitKind::WALKER, UnitKind::FATTY, UnitKind::KING] {
            let edge = d.range + Reach::of(d, d.range).body(&r, foe);
            assert!(strikes(&r, k, foe, edge - 0.05), "{k:?} misses {foe:?} at {edge}");
            assert!(!strikes(&r, k, foe, edge + 0.1), "{k:?} hits {foe:?} beyond {edge}");
            if d.min > 0. {
                let near = d.min + Reach::of(d, d.range).body(&r, foe);
                assert!(strikes(&r, k, foe, near + 0.05) && !strikes(&r, k, foe, near - 0.1), "{k:?} {foe:?}")
            }
        }
    }
}
#[test]
fn an_arm_reaches_the_widest_enemy_at_body_contact() {
    let (r, _) = setup();
    let wide = |k: &UnitKind| r.units[*k].body;
    let foe = (0..r.units.len())
        .map(UnitKind::at)
        .filter(|k| UnitKind::BASE.get(k.index()).is_some_and(|n| n.contains("visitor")));
    let foe = foe.chain([UnitKind::KING]).max_by(|a, b| wide(a).total_cmp(&wide(b))).unwrap();
    assert!(wide(&foe) > r.units[UnitKind::KING].body);
    for k in fighters(&r).into_iter().filter(|k| r.units[*k].hand_to_hand()) {
        assert!(strikes(&r, k, foe, r.units[k].body + wide(&foe)), "{k:?} cannot reach {foe:?}")
    }
}
#[test]
fn a_raider_claws_at_the_outside_of_a_giant() {
    let (r, g) = setup();
    let guests = (0..r.units.len()).map(UnitKind::at).filter(|k| r.units[*k].contract || r.units[*k].wild.active());
    for k in guests {
        let u = Body { k, ..Default::default() };
        let d = &r.units[UnitKind::WALKER];
        assert!(g.claws(&r, d, &u) >= d.body + r.units[k].body, "{k:?} is out of reach")
    }
}
#[test]
fn a_blast_catches_whoever_it_touches() {
    let (r, _) = setup();
    let wounded = |far: f32| {
        let (_, mut g) = setup();
        g.s.units.clear();
        let seat = g.s.raider();
        g.s.spawn(&r, seat, UnitKind::KING, KEEP, false);
        g.s.units[0].stun = u32::MAX;
        let blast = Missile {
            seat: g.s.acting,
            src: KEEP,
            dst: KEEP.offset(far, 0.),
            high: 0.,
            arc: 0.,
            fired: g.s.step,
            id: 0,
            shooter: 0,
            critical: false,
            attack: DamageKind::SIEGE,
            due: g.s.step + 1,
            splash: 2.,
            damage: 50.,
            kind: Projectile::Mortar,
        };
        g.s.shots.push(blast);
        g.step(&r);
        g.s.units[0].hit > 0
    };
    let edge = 2. + r.units[UnitKind::KING].body;
    assert!(wounded(edge - 0.1) && !wounded(edge + 0.1));
}
/// Where a mortar without orders gets to in four seconds, and whether it fired, with pinned foes this far off.
fn pressed(r: &Rules, k: UnitKind, foes: &[f32], hold: bool) -> (f32, bool) {
    let (_, mut g) = setup();
    g.s.units.clear();
    let (own, seat) = (g.s.acting, g.s.raider());
    g.s.spawn(r, own, k, KEEP, false);
    g.s.units[0].hold = hold;
    for far in foes {
        g.s.spawn(r, seat, UnitKind::WALKER, KEEP.offset(*far, 0.), false);
    }
    for _ in 0..ticks(4.) {
        for u in &mut g.s.units {
            u.hp = u.max;
            if u.seat == seat {
                u.stun = u32::MAX
            }
        }
        g.step(r)
    }
    (math::sqrt(g.s.units[0].pos.dist2(KEEP)), g.s.units[0].swing > 0)
}
#[test]
fn an_idle_mortar_makes_room_for_its_shells() {
    let (r, _) = setup();
    let all: Vec<_> = fighters(&r).into_iter().filter(|k| r.units[*k].min > 0.).collect();
    assert!(all.len() > 1);
    for k in all {
        let (gone, fired) = pressed(&r, k, &[2.5], false);
        assert!(gone > 3. && fired, "{k:?} went {gone} and fired: {fired}");
        // Somebody else is in reach, or it was told to stay.
        let (gone, fired) = pressed(&r, k, &[2.5, 12.], false);
        assert!(gone < 0.5 && fired, "{k:?} went {gone} and fired: {fired}");
        let (gone, fired) = pressed(&r, k, &[2.5], true);
        assert!(gone < 0.5 && !fired, "{k:?} went {gone} and fired: {fired}");
    }
}
