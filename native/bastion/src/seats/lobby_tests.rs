use super::{lobby::Town, *};
use crate::{game::Sim, space::footprint, tests::setup};

fn lobby(r: &Rules, key: usize, n: usize, contest: bool, waves: bool) -> Lobby {
    Lobby {
        key,
        p: r.maps[key].home,
        fog: true,
        level: 1.,
        sky: 0,
        waves,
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
        assert_eq!(g.s.opposing_sites(), contest);
        assert_eq!(g.s.mode.waves.is_some(), waves);
        for _ in 0..101 {
            g.step(&r);
        }
        cmp.load(&r, &g.save()).unwrap();
        assert_eq!(crate::digest::full(&g.s), crate::digest::full(&cmp.s));
        cmp.replay(&r, &g.recording().unwrap(), |_| {}).unwrap();
        assert_eq!(crate::digest::full(&g.s), crate::digest::full(&cmp.s));
    }
}
