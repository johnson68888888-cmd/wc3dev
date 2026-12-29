//! Profile transitions and deterministic battle inputs are deliberately tested separately.
mod trials;
use super::*;
use crate::tests::{run, setup};

fn roll(r: &Rules, g: &mut Sim, level: u8) -> Gear {
    g.s.seats[g.s.acting].kit.loot.roll_item(r, 0, 3, 3, level)
}

fn memory(r: &Rules, g: &mut Sim) -> Gear {
    roll(r, g, 10).vault_copy(r).unwrap()
}

#[test]
fn a_win_and_a_loss_use_complete_nights_boss_and_kill_bands() {
    let (r, mut g) = setup();
    let mut a = Archive::default();
    let id = g.s.acting;
    g.s.end = -1;
    g.s.waves[0].number = 4;
    g.s.seats[id].kills = 299;
    g.s.journey.king = true;
    let table = Ledger::read(&g.s, &r).unwrap();
    a.apply(&r, Request::Settle, Some(&table)).unwrap();
    assert_eq!((a.profile.shards, a.profile.trial), (59, 0));
    a.apply(&r, Request::Settle, Some(&table)).unwrap();
    assert_eq!(a.profile.shards, 59);
    a.apply(&r, Request::Begin, None).unwrap();
    g.s.end = 1;
    g.s.difficulty = 2.2;
    g.s.seats[id].kills = 1000;
    g.s.seats[id].record.run.items = vec![0, 0, 0, 0, 1];
    let table = Ledger::read(&g.s, &r).unwrap();
    a.apply(&r, Request::Settle, Some(&table)).unwrap();
    assert_eq!((a.profile.shards, a.profile.trial), (59 + 185, 1));
    assert_eq!(a.reward.as_ref().unwrap().unlocked, Some(1));
    assert_eq!(a.profile.ach.len(), 5);
    assert!(!a.profile.ach.contains("hell"));
    a.apply(&r, Request::Begin, None).unwrap();
    a.apply(&r, Request::Settle, Some(&table)).unwrap();
    assert_eq!(a.profile.trial, 1, "only the highest unlocked trial can advance it");
    g.s.journey.tier = 1;
    g.s.difficulty = 0.6;
    a.apply(&r, Request::Begin, None).unwrap();
    a.apply(&r, Request::Settle, Ledger::read(&g.s, &r).as_ref()).unwrap();
    assert_eq!(a.reward.as_ref().unwrap().shards, 222);
    assert_eq!(a.profile.trial, 1);
    g.s.difficulty = 1.;
    g.s.step = 100;
    g.s.seats[id].ai.control().full_steps = 51;
    a.profile.ach.clear();
    a.apply(&r, Request::Begin, None).unwrap();
    a.apply(&r, Request::Settle, Ledger::read(&g.s, &r).as_ref()).unwrap();
    assert!(a.profile.ach.is_empty());
    assert_eq!(a.reward.as_ref().unwrap().shards, 222);
    assert_eq!(a.profile.trial, 2);
    g.s.trial = true;
    assert!(Ledger::read(&g.s, &r).is_none());
}

#[test]
fn custom_day_cycle_omits_carry_codex_and_payout() {
    let (mut r, mut g) = setup();
    r.preset.day_cycle = Some(serde_json::from_str(r#"{"day":65,"night":35}"#).unwrap());
    let mut a = Archive::default();
    a.profile.tree[0] = 2;
    assert!(a.panel(&r, true)["command"].is_null());
    assert!(g.inherit(&r, a.selection()).is_err());
    assert!(Ledger::read(&g.s, &r).is_none());
    g.s.end = 1;
    assert!(Ledger::read(&g.s, &r).is_none());
}

#[test]
fn vault_holds_three_replaces_by_choice_excludes_art_and_saves_a_copy() {
    let (r, mut g) = setup();
    let mut a = Archive::default();
    let id = g.s.acting;
    let g1 = roll(&r, &mut g, 10);
    let mut art = g1.clone();
    art.art = Some(0);
    let g2 = roll(&r, &mut g, 2);
    g.s.seats[id].kit.slots[0] = Some(g1);
    g.s.seats[id].kit.slots[6] = Some(g2);
    g.s.seats[id].kit.slots[7] = Some(art);
    g.s.end = -1;
    let data = Ledger::read(&g.s, &r).unwrap();
    for i in 0..3 {
        a.apply(&r, Request::Begin, None).unwrap();
        a.apply(&r, Request::Settle, Some(&data)).unwrap();
        let before = a.profile.vault.len();
        assert!(a.apply(&r, Request::Store { slot: 7, replace: None }, Some(&data)).is_err());
        assert_eq!(before, a.profile.vault.len());
        a.apply(&r, Request::Store { slot: 0, replace: None }, Some(&data)).unwrap();
        assert_eq!(a.profile.vault[i].lv, 3);
        assert_eq!(a.profile.vault[i].heir.as_ref().unwrap().level, 10);
        assert!(a.apply(&r, Request::Store { slot: 6, replace: Some(0) }, Some(&data)).is_err());
    }
    assert_eq!(g.s.seats[id].kit.at(0).unwrap().lv, 10);
    a.apply(&r, Request::Pick { slot: Some(1) }, None).unwrap();
    a.apply(&r, Request::Begin, None).unwrap();
    a.apply(&r, Request::Settle, Some(&data)).unwrap();
    assert!(a.apply(&r, Request::Store { slot: 6, replace: None }, Some(&data)).is_err());
    assert!(a.apply(&r, Request::Store { slot: 6, replace: Some(3) }, Some(&data)).is_err());
    a.apply(&r, Request::Store { slot: 6, replace: Some(1) }, Some(&data)).unwrap();
    assert_eq!(a.selection.carry, None);
    assert_eq!(a.profile.vault[1].lv, 2);
    a.apply(&r, Request::Pick { slot: Some(2) }, None).unwrap();
    a.apply(&r, Request::Drop { slot: 0 }, None).unwrap();
    assert_eq!(a.selection.carry, Some(1));
    a.apply(&r, Request::Drop { slot: 1 }, None).unwrap();
    assert_eq!(a.selection.carry, None);
    assert_eq!(a.profile.vault.len(), 1);
}

#[test]
fn codex_completions_pay_once_and_count_the_four_artifacts() {
    let (r, _) = setup();
    let mut a = Archive::default();
    let mut found = Ledger { finished: None, seen: pages(&r).into_iter().flat_map(|(_, entries)| entries).collect() };
    let last = found.seen.pop().unwrap();
    assert_eq!(last, "art:lichking");
    a.apply(&r, Request::Collect, Some(&found)).unwrap();
    assert_eq!(a.profile.shards, 100);
    found.seen.push(last);
    a.apply(&r, Request::Collect, Some(&found)).unwrap();
    a.apply(&r, Request::Collect, Some(&found)).unwrap();
    assert_eq!(a.profile.shards, 150);
    assert_eq!(a.profile.paid.len(), 3);
}

#[test]
fn first_night_is_a_single_increment_even_through_a_save_and_never_drifts() {
    let (r, mut g) = setup();
    let id = g.s.acting;
    let source = roll(&r, &mut g, 10);
    let original = source.aff.clone();
    let home = source.vault_copy(&r).unwrap();
    g.inherit(&r, Start { gear: Some(home), ..Default::default() }).unwrap();
    g.s.waves[0].next = ticks(r.climate.night.dusk) + 1;
    g.step(&r);
    assert_eq!(g.s.seats[id].kit.at(0).unwrap().lv, 4);
    let bytes = g.save();
    assert!(g.restore(&r, &bytes));
    g.step(&r);
    assert_eq!(g.s.seats[id].kit.at(0).unwrap().lv, 4);
    g.s.seats[id].kit.slots.swap(0, 7);
    for lvl in 5..=12 {
        g.s.waves[0].next = g.s.step + ticks(r.climate.night.dusk) + 1;
        g.night_heir(&r);
        g.s.waves[0].next -= 1;
        g.night_heir(&r);
        g.night_heir(&r);
        let item = g.s.seats[id].kit.at(7).unwrap();
        assert_eq!(item.lv, lvl.min(10));
        for (current, before) in item.aff.iter().zip(&original) {
            let step = r.stores.affixes[current.k].step as f32;
            let want = crate::math::round(before.v * (0.6 + 0.07 * item.lv as f32) / 1.3 / step).max(1.) * step;
            assert!((current.v - want).abs() < 0.0001, "{} to {} expected {want} at {lvl}", before.v, current.v);
        }
    }
    let repeated = g.s.seats[id].kit.at(7).unwrap().vault_copy(&r).unwrap();
    assert_eq!(repeated.lv, 3);
    assert_eq!(repeated.heir.unwrap().level, 10);
}

#[test]
fn hero_percentages_apply_to_level_stats_before_flat_equipment() {
    let (r, mut g) = setup();
    let id = g.s.acting;
    g.inherit(&r, Start { tree: [0, 0, 5, 5, 0], ..Default::default() }).unwrap();
    g.s.spawn(&r, id, HERO, P(6., 0.), false);
    g.hero_spawned(&r, HERO);
    g.s.seats[id].leader.level = 8;
    let buff = g.s.hero_sheet(&r);
    g.s.journey.tree = [0; 5];
    let base = g.s.hero_sheet(&r);
    assert!((base.stats.hp * 1.1 - buff.stats.hp).abs() < 0.001);
    assert!((base.stats.damage * 1.1 - buff.stats.damage).abs() < 0.001);
    g.s.journey.tree = [0, 0, 5, 5, 0];
    g.s.seats[id].kit.mods.add[2] = 32.;
    let gear = g.s.hero_sheet(&r);
    assert!((gear.stats.damage - buff.stats.damage - 32.).abs() < 0.001);
}

#[test]
fn archive_round_trip_rejects_bad_profiles_and_transactions_do_not_spend_on_write_failure() {
    let (r, mut g) = setup();
    let mut a = Archive::default();
    let root = std::env::temp_dir().join(format!("bastion-vault-{}", std::process::id()));
    std::fs::create_dir(&root).unwrap();
    let path = root.join("test.json");
    a.transact(&r, Request::Open { path: path.clone() }, None).unwrap();
    let valid = Profile { version: 1, shards: 100, trial: 5, vault: vec![memory(&r, &mut g)], ..Default::default() };
    a.transact(&r, Request::Import { data: serde_json::to_string(&valid).unwrap() }, None).unwrap();
    a.transact(&r, Request::Buy { node: 0 }, None).unwrap();
    let bytes = std::fs::read_to_string(&path).unwrap();
    let loaded = Profile::parse(&r, &bytes).unwrap();
    assert_eq!(loaded.shards, 70);
    assert_eq!(loaded.tree[0], 1);
    assert_eq!(loaded.trial, 5);
    assert_eq!(loaded.vault[0].heir.as_ref().unwrap().level, 10);
    for bad in [
        r#"{"trial":11}"#,
        r#"{"tree":[6,0,0,0,0]}"#,
        r#"{"tree":[0,0,0,0,3]}"#,
        r#"{"version":7}"#,
        r#"{"vault":[{}]}"#,
    ] {
        assert!(a.transact(&r, Request::Import { data: bad.into() }, None).is_err());
    }
    a.path = Some(root.join("absent").join("vault.json"));
    assert!(a.transact(&r, Request::Buy { node: 0 }, None).is_err());
    assert_eq!(a.profile.shards, 70);
    assert_eq!(a.profile.tree[0], 1);
    assert_eq!(bytes, std::fs::read_to_string(&path).unwrap());
    std::fs::remove_file(path).unwrap();
    std::fs::remove_dir(root).unwrap();
}

#[test]
fn exact_half_steps_follow_the_web_roll() {
    let (r, mut g) = setup();
    let mut piece = roll(&r, &mut g, 10);
    piece.aff[0] = crate::gear::Affix { k: 5, v: 0.13, t: 2 };
    let kit = &mut g.s.seats[g.s.acting].kit;
    kit.slots[0] = piece.vault_copy(&r);
    kit.grow_heirs(&r);
    kit.grow_heirs(&r);
    assert_eq!(kit.at(0).unwrap().aff[0].v, 0.10);
}
