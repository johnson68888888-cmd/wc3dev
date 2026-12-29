//! Spawn fairness, lobby validation and allied observer checks.
use super::{lobby::Town, *};
use crate::{game::Sim, space::footprint, tests::setup};

pub(crate) fn lobby(r: &Rules, key: usize, n: usize, contest: bool, waves: bool) -> Lobby {
    Lobby {
        key,
        p: r.maps[key].home,
        fog: true,
        level: 1.,
        sky: 0,
        waves,
        split: false,
        rivals: false,
        towns: (0..n)
            .map(|i| Town {
                human: i == 0,
                level: 3,
                team: if contest { i as u8 + 1 } else { 1 },
                color: [i as u8, 0, 255],
                start: i,
            })
            .collect(),
    }
}

fn reachable(g: &Sim) -> Vec<bool> {
    let mut seen = vec![false; g.field.cells.len()];
    let mut q = std::collections::VecDeque::new();
    let p = g.s.units.iter().find(|u| u.seat == g.s.acting).unwrap().pos;
    q.push_back(p.cell());
    while let Some(i) = q.pop_front() {
        if seen[i] || g.field.cells[i] != 0 {
            continue;
        }
        seen[i] = true;
        q.extend([i - 1, i + 1, i - SIDE, i + SIDE]);
    }
    seen
}

#[test]
fn every_castle_has_buildable_land_a_forest_and_a_walkable_connection() {
    let (r, mut g) = setup();
    let mut checks = 0;
    for (key, b) in r.maps.iter().enumerate() {
        for n in 2..=b.starts.len() {
            let opening = lobby(&r, key, n, true, false);
            opening.open(&mut g, &r).unwrap();
            let board = g.board.as_ref().unwrap();
            let seen = reachable(&g);
            let mut min_area = usize::MAX;
            let mut min_trees = usize::MAX;
            for id in g.s.live_seats() {
                let home = g.s.base(id).unwrap().p;
                let h = board.sample(home);
                let woods = g.s.trees.iter().filter(|t| t.stock > 0 && t.p.dist2(home) < 21. * 21.).count();
                let area = footprint(home, (29, 29))
                    .filter(|&i| {
                        home.dist2(P::center(i)) <= 14. * 14.
                            && board.buildable(i, h)
                            && g.field.cells[i] == 0
                            && seen[i]
                    })
                    .count();
                assert!(footprint(home, (7, 7)).any(|i| seen[i]), "{} {home:?} no road", b.id);
                assert!(
                    g.s.units.iter().filter(|u| u.seat == id).all(|u| seen[u.pos.cell()]),
                    "{} {home:?} blocked exit",
                    b.id
                );
                assert!(woods >= 40 && area >= 225, "{} {home:?} timber={woods} building plots={area}", b.id);
                min_area = min_area.min(area);
                min_trees = min_trees.min(woods);
            }
            if n == b.starts.len() {
                checks += n;
            }
            println!("towns {} count={n} minTrees={min_trees} minArea={min_area}", b.id);
        }
    }
    assert_eq!(r.maps.len(), 9);
    assert_eq!(checks, r.maps.iter().map(|e| e.starts.len()).sum::<usize>());
}

#[test]
fn connections_do_not_require_another_player_to_clear_a_path() {
    let (r, mut g) = setup();
    for (key, b) in r.maps.iter().enumerate() {
        for i in 0..b.starts.len() {
            let mut opening = lobby(&r, key, 2, true, false);
            opening.towns[0].start = i;
            for j in i + 1..b.starts.len() {
                opening.towns[1].start = j;
                opening.clone().open(&mut g, &r).unwrap();
                let seen = reachable(&g);
                assert!(footprint(b.starts[j], (7, 7)).any(|c| seen[c]), "{} {i} to {j}", b.id);
            }
        }
    }
}
#[test]
fn configuration_rejections_are_atomic_and_recommended_presets_load() {
    let (r, mut g) = setup();
    let old = g.save();
    for i in 0..9 {
        let mut l = lobby(&r, 6, 3, true, true);
        match i {
            0 => l.towns.clear(),
            1 => l.towns[1].human = true,
            2 => l.towns[0].human = false,
            3 => l.towns[2].team = 0,
            4 => l.towns[2].color = l.towns[1].color,
            5 => l.towns[2].level = 6,
            6 => l.towns[1].start = 2,
            7 => l.towns[1].start = 3,
            _ => l.towns.push(l.towns[0].clone()),
        }
        assert!(l.open(&mut g, &r).is_err());
        assert_eq!(old, g.save());
    }
    assert!(lobby(&r, 0, 3, false, false).open(&mut g, &r).is_err());
    let mut single = lobby(&r, 0, 1, false, true);
    single.towns[0].color = r.mode.slot(r.mode.viewer()).color;
    single.open(&mut g, &r).unwrap();
    let mut cmp = Sim::default();
    cmp.expedition(&r, 0, r.maps[0].home, 1., true, 0).unwrap();
    assert_eq!(crate::digest::full(&g.s), crate::digest::full(&cmp.s));
    for (contest, waves) in [(false, true), (true, false), (true, true)] {
        let mut l = lobby(&r, 0, 3, contest, waves);
        l.level = 2.2;
        l.towns.swap(0, 1);
        l.open(&mut g, &r).unwrap();
        assert_eq!(g.s.acting, SeatId(1));
        assert_eq!(g.s.opposing_cities(), contest);
        assert_eq!(g.s.opposing_sites(), contest || waves);
        assert_eq!(!g.s.mode.waves.is_empty(), waves);
        for _ in 0..101 {
            g.step(&r);
        }
        cmp.load(&r, &g.save()).unwrap();
        assert_eq!(crate::digest::full(&g.s), crate::digest::full(&cmp.s));
        cmp.replay(&r, &g.recording().unwrap(), |_| {}).unwrap();
        assert_eq!(crate::digest::full(&g.s), crate::digest::full(&cmp.s));
    }
}

#[test]
fn minimap_flags_and_ally_reports_cannot_reveal_hidden_rivals() {
    let (r, mut g) = setup();
    let mut open = lobby(&r, 0, 3, true, false);
    let mut v = crate::view::View::default();
    open.clone().open(&mut g, &r).unwrap();
    let target = SeatId(2);
    let enemy = g.s.base(target).unwrap();
    let off = 4 * enemy.p.local(g.s.width());
    let team_rgb = g.s.mode.slot(target).color;
    v.pack(&g, &r);
    let pixels = g.map_pixels(&r, &v.dots);
    assert_eq!(&pixels[off..off + 4], &[7, 6, 5, 255]);
    assert_eq!(v.flags.len() / 16, g.s.soldier_count() + 1);
    let report: serde_json::Value = serde_json::from_str(&g.summary(&r)).unwrap();
    assert_eq!(report["sites"].as_array().unwrap().len(), 1);
    assert_eq!(report["company"]["allies"].as_array().unwrap().len(), 1);
    assert!(report["company"]["scores"].as_array().unwrap().is_empty());
    open.fog = false;
    open.open(&mut g, &r).unwrap();
    v.pack(&g, &r);
    assert_eq!(&g.map_pixels(&r, &v.dots)[off..off + 3], team_rgb);
    assert_eq!(v.flags.len() / 16, 3 * (g.s.soldier_count() + 1));
    for t in [1, 20 * 120, 20 * 3600] {
        g.s.step = t;
        assert!(!g.s.night(&r));
    }
}

#[test]
fn eliminated_player_watches_a_teammate_win_after_reload() {
    let (r, mut g) = setup();
    let mut open = lobby(&r, 0, 3, true, false);
    open.towns[1].team = 1;
    open.open(&mut g, &r).unwrap();
    let [a, b, c] = [SeatId(0), SeatId(1), SeatId(2)];
    g.s.sites.iter_mut().find(|v| v.seat == a).unwrap().hp = 0.;
    g.step(&r);
    assert!(g.s.watching());
    assert!(g.command(&r, r#"{"op":"send_resources","to":1,"gold":5,"wood":0}"#).is_err());
    assert!(g.s.visible(g.s.base(b).unwrap().p));
    assert!(!g.s.visible(g.s.base(c).unwrap().p));
    assert_eq!(g.s.seats[a].record.ruins, 1);
    g.load(&r, &g.save()).unwrap();
    for _ in 0..50 {
        g.step(&r)
    }
    assert!(g.s.watching());
    g.s.sites.iter_mut().find(|v| v.seat == c && v.k == CC).unwrap().hp = 0.;
    g.step(&r);
    assert_eq!(g.s.end, 1);
    let summary: serde_json::Value = serde_json::from_str(&g.summary(&r)).unwrap();
    let table = &summary["company"]["scores"];
    assert_eq!(table.as_array().unwrap().len(), 4);
    assert_eq!(table[a.index()]["won"], true);
    assert_eq!(table[a.index()]["time"], 1);
    assert_eq!(table[a.index()]["ruins"], 1);
    assert_eq!(table[b.index()]["time"], 52);
    assert_eq!(table[c.index()]["ruins"], 1);
    assert_eq!(table[c.index()]["won"], false);
}
