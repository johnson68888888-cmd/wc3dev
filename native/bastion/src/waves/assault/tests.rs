//! Match the web final assault without waking the wildlife or stripping a camp's reward.
use crate::{game::Sim, model::*, tests::setup, waves::HELL};

fn last(r: &Rules, difficulty: f32, map: usize) -> Sim {
    let mut g = Sim { data: "out/data".into(), ..Default::default() };
    g.expedition(r, map, r.maps[map].home, difficulty, true, 0).unwrap();
    g.s.step = 100;
    g.s.waves[0].number = g.s.wave_limit(r) - 1;
    g.s.waves[0].next = g.s.step;
    g
}

#[test]
fn final_column_wakes_each_ordinary_sleeper_only_once_and_keeps_camp_ids() {
    let (r, _) = setup();
    let mut ordinary = 0;
    let mut special = 0;
    for k in 0..r.maps.len() {
        let mut g = last(&r, 1., k);
        let src = g.s.raider();
        let groups = &r.maps[k].layer.camps;
        let initial = g.s.units.iter().filter(|u| u.asleep).map(|u| (u.id, u.camp, u.seat)).collect::<Vec<_>>();
        assert!(!initial.is_empty());
        g.wave_clock(&r);
        let saved = g.save();
        g.load(&r, &saved).unwrap();
        let assault = g.s.assault(&r);
        let mut at = 0;
        for u in &g.s.units {
            if at == initial.len() || initial[at].0 != u.id {
                continue;
            }
            assert_eq!((u.id, u.camp, u.seat), initial[at]);
            at += 1;
            let protected = u.camp > 0 && !groups[u.camp as usize - 1].members.is_empty();
            if protected {
                special += 1;
            } else if u.camp > 0 {
                ordinary += 1;
            }
            assert_eq!(u.asleep, protected, "map {k} {}", u.id);
            assert_eq!(assault.column(u), (!protected).then_some(src));
        }
        assert_eq!(at, initial.len());
    }
    assert!(ordinary > 0 && special > 0);
}

#[test]
fn a_recalled_party_leaves_the_leash_and_keeps_its_original_reward() {
    let (r, _) = setup();
    let mut g = last(&r, 1., 0);
    g.wave_clock(&r);
    let src = g.s.raider();
    let assault = g.s.assault(&r);
    let old: Vec<_> =
        g.s.units
            .iter()
            .filter(|u| u.camp > 0 && assault.column(u) == Some(src))
            .map(|u| (u.id, u.camp, g.field.dist[u.pos.cell()]))
            .collect();
    assert!(!old.is_empty());
    for _ in 0..10 * HZ {
        g.step(&r);
    }
    let mut advanced = 0;
    for (id, camp, depth) in old {
        if let Some(u) = g.s.units.iter().find(|u| u.id == id) {
            assert_eq!(u.camp, camp);
            assert!(!u.asleep);
            if g.field.dist[u.pos.cell()].saturating_add(10) < depth {
                advanced += 1;
            }
        }
    }
    assert!(advanced > 0);
    assert!(g.s.frontier_valid(&r));
}

#[test]
fn the_old_camp_counts_toward_victory_and_clears_once() {
    let (r, _) = setup();
    let mut g = last(&r, 1., 0);
    g.wave_clock(&r);
    let assault = g.s.assault(&r);
    let src = g.s.raider();
    let camp = g.s.units.iter().find(|u| u.camp > 0 && assault.column(u) == Some(src)).unwrap().camp;
    let base = g.s.acting;
    g.s.units.retain(|u| u.seat != src);
    for u in &mut g.s.units {
        if u.camp != camp && assault.column(u) == Some(src) {
            u.hp = 0.;
        }
    }
    let w = &mut g.s.waves[0];
    w.king_at = 0;
    w.remaining = 0;
    w.extra.clear();
    g.losses(&r);
    assert_eq!(g.s.end, 0);
    let k = camp as usize - 1;
    assert!(g.s.camps[k].left > 0);
    let earlier = g.s.seats[base].gold;
    for u in g.s.units.iter_mut().filter(|u| u.camp == camp) {
        u.hp = 0.;
        u.credit = Some(base);
    }
    g.losses(&r);
    assert_eq!(g.s.camps[k].left, 0);
    assert_eq!(g.s.end, 1);
    let bounty = g.s.seats[base].gold - earlier;
    assert!(bounty >= r.frontier.camps.tiers[r.maps[0].layer.camps[k].tier].gold);
    assert!(g.s.frontier_valid(&r));
}

#[test]
fn endless_keeps_sleepers_but_a_finite_hell_breach_calls_the_whole_column() {
    for endless in [true, false] {
        let (mut r, _) = setup();
        r.preset.endless = endless;
        let mut g = last(&r, HELL, 0);
        let id = g.s.raider();
        let old = g.s.units.iter().filter(|u| u.seat == id && u.asleep).count();
        assert!(old > 0);
        if endless {
            g.wave_clock(&r);
        } else {
            g.s.waves[0].number = 0;
            g.s.sites.iter_mut().find(|b| b.k == Building::HIVE).unwrap().hp = 0.;
            g.losses(&r)
        }
        assert_eq!(g.s.phase().number, r.unsealed.hell.waves);
        let left = g.s.units.iter().filter(|u| u.seat == id && u.asleep).count();
        assert_eq!(left, if endless { old } else { 0 });
        let data = g.save();
        g.load(&r, &data).unwrap();
    }
}
