use super::*;
use crate::gear::{Action, Action::*, Gear};
fn prepared(k: usize) -> (Rules, Sim) {
    let (r, mut g) = setup();
    g.trial(&r, UnitKind::HEROES[k]);
    g.s.units.truncate(1);
    g.near.rebuild(&g.s.units);
    g.gear(&r, Practice).unwrap();
    (r, g)
}
fn refuse(g: &mut Sim, r: &Rules, cmd: Action) {
    let before = g.save();
    assert!(g.gear(r, cmd).is_err());
    assert_eq!(before, g.save());
}
#[test]
fn six_slots_bag_and_all_four_collections() {
    for kind in 0..4 {
        let (r, mut g) = prepared(kind);
        let before = g.sheet.stats;
        refuse(&mut g, &r, Practice);
        assert_eq!(g.s.kit.drops.len(), 6);
        for &(s, j) in &[(0, 0), (1, 1), (2, 2)] {
            let mut d = g.s.kit.drops.iter().find(|d| d.gear.set == Some((kind, j))).unwrap().clone();
            d.p = g.s.leader.p;
            g.s.kit.drops[s] = d.clone();
        }
        g.gear(&r, Sweep { min: 3 }).unwrap();
        assert_eq!(g.s.kit.mods.sets[kind], 3);
        let saved = g.save();
        assert!(g.restore(&r, &saved));
        assert_eq!(g.s.kit.mods.sets[kind], 3);
        assert_eq!(g.save(), saved);
        for slot in 0..6 {
            if g.s.kit.slots[slot].is_some() {
                g.gear(&r, Discard { slot }).unwrap();
            }
        }
        assert_eq!(serde_json::to_value(g.sheet.stats).unwrap(), serde_json::to_value(before).unwrap());
        g.start(&r, 3, 1., false);
        assert!(!g.s.kit.sample);
        assert_eq!(g.s.kit.mats, [0; 12]);
        refuse(&mut g, &r, Practice);
    }
}
#[test]
fn slot_level_gems_reroll_choices_and_promotion() {
    let (r, mut g) = prepared(0);
    g.gear(&r, Sweep { min: 0 }).unwrap();
    assert!(g.s.kit.at(5).is_ok());
    refuse(&mut g, &r, Transfer { slot: 5, to: 2 });
    refuse(&mut g, &r, Inscribe { slot: 5, index: 0 });
    g.gear(&r, Inscribe { slot: 5, index: 1 }).unwrap();
    let saved = g.save();
    assert!(g.restore(&r, &saved));
    refuse(&mut g, &r, Inscribe { slot: 5, index: 1 });
    let (_, choices) = g.s.kit.at(5).unwrap().ink.unwrap();
    g.gear(&r, Decide { slot: 5, pick: Some(2) }).unwrap();
    assert_eq!(g.s.kit.at(5).unwrap().aff[1].v, choices[2].v);
    g.gear(&r, Promote { slot: 5, leg: None, sacrifice: None, confirmed: false }).unwrap();
    let leg = g.s.kit.at(5).unwrap().candidates(&r.stores, 0)[0];
    g.gear(&r, Promote { slot: 5, leg: Some(leg), sacrifice: None, confirmed: false }).unwrap();
    assert!(g.s.kit.mods.has(leg));
    let hp = g.sheet.stats.hp;
    g.gear(&r, Socket { slot: 5, hole: 0, jewel: Some(5) }).unwrap();
    assert_eq!(g.sheet.stats.hp, hp + r.stores.gems.trinket[0][2]);
    for _ in 0..r.stores.upgrade.max {
        g.gear(&r, Hammer { slot: 5 }).unwrap()
    }
    assert_eq!(g.s.kit.level[5], r.stores.upgrade.max);
    assert_eq!(g.s.kit.mats[0], 0);
    refuse(&mut g, &r, Hammer { slot: 5 });
    g.gear(&r, Keep { slot: 5 }).unwrap();
    refuse(&mut g, &r, Melt { slot: 5 });
    refuse(&mut g, &r, Trade { slot: 5 });
    g.gear(&r, Keep { slot: 5 }).unwrap();
    g.gear(&r, Melt { slot: 5 }).unwrap();
    assert_eq!(g.s.kit.mats[5], 2);
    assert_eq!(g.s.kit.level[5], r.stores.upgrade.max);
}
#[test]
fn random_rolls_and_storage_dont_change_battle_rng() {
    let (r, mut g) = prepared(2);
    let battle = g.s.rng;
    let d = &r.stores;
    let p = g.s.leader.p;
    for kind in 0..4 {
        for q in 0..=4 {
            for lv in 1..=10 {
                let a = g.s.kit.generate(&r, Some(kind), 0, lv, q);
                assert_eq!(a.q, q);
                let v: std::collections::HashSet<_> = a.aff.iter().map(|a| a.k).collect();
                assert_eq!(v.len(), a.aff.len());
                for x in &a.aff {
                    assert!(x.t >= d.best(lv))
                }
                if kind != 0 && a.slot(d) == 0 {
                    assert_eq!(Some(a.base), d.kinds[kind].weapon)
                }
                g.s.kit.put(d, a, p, 0, false);
            }
        }
    }
    assert_eq!(g.s.rng, battle);
    assert_eq!(g.s.kit.drops.len(), d.loot.drop_cap);
    assert!(g.s.kit.mats[0] > 100);
    let saved = g.save();
    assert!(g.restore(&r, &saved));
    g.s.kit.slots[3] = Some(Gear { base: usize::MAX, ..Gear::default() });
    assert!(!g.restore(&r, &g.save()));
}
#[test]
fn saved_offer_is_deterministic_and_wish_is_respected() {
    let (r, mut g) = prepared(0);
    let d = &r.stores;
    let leg = d.kinds[0].special[1];
    g.gear(&r, Wish { leg: Some(leg) }).unwrap();
    let p = g.s.leader.p;
    g.s.kit.loot_roll(&r, 6, (p, g.s.width()), 0, 9, Some(0));
    let a = g.s.kit.offers.last().unwrap();
    assert_eq!(a.keys[0], leg);
    let id = a.id;
    let saved = g.save();
    g.gear(&r, Claim { id, leg }).unwrap();
    let chosen = g.save();
    refuse(&mut g, &r, Claim { id, leg });
    assert!(g.restore(&r, &saved));
    g.gear(&r, Claim { id, leg }).unwrap();
    assert_eq!(chosen, g.save());
}
#[test]
fn ordered_pickup_is_cancelled_by_movement() {
    let (r, mut g) = prepared(1);
    let id = g.s.kit.drops[0].id;
    g.gear(&r, Pickup { id }).unwrap();
    assert_eq!(g.s.kit.pending, id);
    send(&mut g, &r, json!({"op":"move","p":[20,19]}));
    assert_eq!(g.s.kit.pending, 0);
    g.gear(&r, Pickup { id }).unwrap();
    run(&mut g, &r, 90);
    assert_eq!(g.s.kit.pending, 0);
    assert_eq!(g.s.kit.drops.len(), 5);
}
