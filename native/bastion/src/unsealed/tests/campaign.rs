//! Sovereign deaths, revival and campaign progression.
use super::*;
#[test]
fn only_a_wild_emperor_in_his_last_form_felled_by_an_ally_opens_early() {
    let (r, _) = setup();
    let k = r.maps.iter().position(|m| m.layer.camps.iter().any(|c| c.id.as_deref() == Some("sky-emperor"))).unwrap();
    let mut g = field(&r, k, 1.);
    let stage = r.maps[k].layer.camps.iter().position(|c| c.id.as_deref() == Some("sky-emperor")).unwrap();
    let id = g.s.camps[stage].chief;
    assert!(id > 0);
    let player = g.s.mode.viewer();
    let hostile = g.s.raider();
    let emperor = r.unsealed.hell.emperor;
    let first = *mark(&mut g, id);
    assert_ne!(first.k, emperor);
    for (kind, seat, credited, camp) in [
        (first.k, first.seat, player, first.camp),
        (emperor, player, player, 0),
        (emperor, first.seat, hostile, first.camp),
        (emperor, first.seat, player, first.camp),
    ] {
        let u = mark(&mut g, id);
        u.hp = 0.;
        u.k = kind;
        u.camp = camp;
        u.seat = seat;
        u.credit = Some(credited);
        g.release_crown(&r);
        assert_eq!(g.s.seal.freed != 0, kind == emperor && seat == first.seat && credited == player);
    }
    assert_eq!(g.s.seal.lairs.iter().filter(|q| q.site != 0).count(), 5);
    assert!(!g.s.seal.by_father);
}
#[test]
fn rewind_leaves_a_fallen_lord_down_but_restores_a_destroyed_empty_lair() {
    let (r, _) = setup();
    let mut g = field(&r, 0, HELL);
    g.break_seal(&r, g.s.raider(), false);
    g.s.seal.lairs[0].dead = 1;
    g.sink_lair(&r, 1);
    g.field.rebuild(&g.s, &r);
    let [_, id] = pair(&mut g, &r);
    mark(&mut g, id).hp = 0.;
    g.losses(&r);
    g.s.step += 3 * HZ;
    g.losses(&r);
    assert!(g.s.last_chapter(&r));
    assert_eq!(g.s.seal.lairs[0].site, 0);
    assert_ne!(g.s.seal.lairs[1].site, 0);
    assert!(!g.s.seal.by_father);
    round_trip(&mut g, &r);
}
/// The altar does it the same way when the camp also learns its rites there.
#[test]
fn two_falls_fund_only_one_rite_and_losing_the_altar_pauses_it() {
    let (mut r, _) = setup();
    r.preset.endless = true;
    for wide in [false, true] {
        r.colony.expansion = wide;
        two_falls(&r);
    }
}
fn two_falls(r: &Rules) {
    let mut g = field(r, 0, HELL);
    let [king, father] = pair(&mut g, r);
    let id = g.s.raider();
    let p = mark(&mut g, king).pos;
    let altar = g.s.next();
    g.s.sites.push(Site { id: altar, k: Building::FORBIDDEN, hp: 2., seat: id, p, ..Default::default() });
    g.s.seats[id].colony.as_mut().unwrap().goods = [1000; 3];
    mark(&mut g, king).hp = 0.;
    g.losses(r);
    g.s.waves[0].number = 13;
    g.revive_sovereigns(r);
    assert_eq!(g.s.seats[id].colony.as_ref().unwrap().goods, [1000; 3]);
    mark(&mut g, father).hp = 0.;
    g.losses(r);
    for _ in 0..6 * HZ {
        g.begin_tick();
        g.losses(r);
    }
    assert!(!g.s.last_chapter(r));
    g.revive_sovereigns(r);
    assert_eq!(g.s.seats[id].colony.as_ref().unwrap().goods, [760, 920, 940]);
    pause_rite(&mut g, r, altar);
    for _ in 0..89 {
        for _ in 0..HZ {
            g.begin_tick();
        }
        g.revive_sovereigns(r);
    }
    assert_eq!(g.s.waves[0].throne.king, king);
    g.s.step += HZ;
    g.revive_sovereigns(r);
    assert_ne!(g.s.waves[0].throne.king, king);
    assert_eq!(g.s.waves[0].throne.father, father);
    g.s.step += HZ;
    g.revive_sovereigns(r);
    assert_eq!(g.s.seats[id].colony.as_ref().unwrap().goods, [400, 800, 840]);
    for _ in 0..120 {
        g.s.step += HZ;
        g.revive_sovereigns(r);
    }
    assert_ne!(g.s.waves[0].throne.father, father);
    round_trip(&mut g, r);
}

#[test]
fn clocks_are_public_but_nest_knowledge_and_live_coordinates_follow_the_viewer() {
    let (r, _) = setup();
    let mut g = field(&r, 0, HELL);
    awaken(&mut g, &r);
    let player = g.s.acting;
    let other = g.s.guards();
    let t = g.s.step;
    let c = &mut g.s.seal.lairs[0];
    c.start = t;
    c.due = t + 60 * HZ;
    c.share = 1.;
    for id in [player, other] {
        assert!(g.s.seats[id].eyes.n > 0);
        g.s.seats[id].eyes.mask.fill(0);
    }
    assert_eq!(g.chapter_board(&r)["rows"][0]["left"], 60);
    assert!(g.chapter_board(&r)["rows"][0]["at"].is_null());
    g.s.seats[player].eyes.mask.fill(255);
    g.s.report_lairs(&r);
    g.s.seats[player].eyes.mask.fill(0);
    assert!(g.chapter_board(&r)["rows"][0]["at"].is_array());
    round_trip(&mut g, &r);
    g.s.acting = other;
    assert!(g.chapter_board(&r)["rows"][0]["at"].is_null());
    g.s.step = t + 30 * HZ;
    assert!(g.chapter_board(&r)["rows"][0]["at"].is_array());
    assert!(!g.s.visible(g.s.seal.lairs[0].p));
    g.s.step = t + 60 * HZ;
    g.open_cradle(&r, 0);
    let row = &g.chapter_board(&r)["rows"][0];
    assert_eq!(row["fate"], "out");
    assert!(row["hp"].as_f64().unwrap() > 0.);
    assert!(row["beast"].is_null());
    assert_eq!(g.s.watch(&r)["actors"].as_array().unwrap().len(), 0);
    // It is seen once it has broken out.
    g.s.seats[other].eyes.mask.fill(255);
    assert!(g.chapter_board(&r)["rows"][0]["beast"].is_null());
    g.s.step += ticks(3.);
    assert!(g.chapter_board(&r)["rows"][0]["beast"].is_array());
    assert_eq!(g.s.watch(&r)["actors"].as_array().unwrap().len(), 1);
}
#[test]
fn the_choice_of_endless_only_applies_to_hell_and_growth_outlives_the_crowd_cap() {
    let (mut r, _) = setup();
    r.preset.endless = true;
    let mut g = field(&r, 0, 1.);
    assert!(g.s.last_wave(&r, r.waves));
    assert!(!g.s.endless(&r));
    g.s.difficulty = HELL;
    assert!(!g.s.last_wave(&r, 12));
    assert!(g.s.endless(&r));
    for (i, n) in [(12, 12), (13, 13), (15, 13), (16, 14), (72, 32)] {
        assert_eq!(g.s.growth_wave(&r, i), n);
    }
    assert_eq!(g.s.elite_wave(&r, 72), 24);
    assert_eq!(g.s.wave_span(&r, 72), g.s.wave_span(&r, 48));
    for i in [9, 12] {
        assert_eq!(g.reinforcements(&r, i, 400, 1.)[2], 0)
    }
    assert_eq!(g.reinforcements(&r, 15, 400, 1.)[2], 1);
}
fn pause_rite(g: &mut Sim, r: &Rules, altar: u32) {
    let j = g.s.sites.iter().position(|b| b.id == altar).unwrap();
    g.s.sites[j].hp = 0.;
    g.s.step += HZ;
    g.revive_sovereigns(r);
    assert!(g.s.waves[0].throne.trial.as_ref().unwrap().paused);
    g.s.sites[j].hp = 2.;
    round_trip(g, r);
}
