//! A new land is complete for every option: keep, cities, passages and landmarks stand on real ground.
use super::*;
use crate::data::profile::Density;
fn donors() -> Vec<serde_json::Value> {
    include_str!("../../../data/core/maps.jsonl").trim().lines().map(|l| serde_json::from_str(l).unwrap()).collect()
}
fn spec(seed: u32, n: usize) -> Spec {
    Spec {
        seed,
        n,
        spawn: Spawn::Pick,
        trees: Density::Normal,
        water: Water::None,
        relief: Relief::Flat,
        biome: Biome::Temperate,
    }
}
fn check(land: &Land) {
    let d: super::super::defs::Entry =
        std::sync::Arc::new(crate::kinds::Keys::default()).using(|| serde_json::from_value(land.row.clone())).unwrap();
    let b = &land.board;
    assert!(d.has_towns(), "{:?}", land.spec);
    assert!(b.found(d.home) && d.starts.iter().all(|&p| b.found(p)), "{:?}", land.spec);
    assert_eq!(d.trunks, b.trees.len());
    let broad = b.tiles.iter().filter(|t| t[2] & BROAD != 0).count();
    assert!(broad * 40 > b.tiles.len(), "{:?} has {broad} broad cells", land.spec);
    for s in &d.layer.sites {
        for q in &s.boxes {
            for (x, z) in (-q.h..=q.h).flat_map(|z| (-q.w..=q.w).map(move |x| (x, z))) {
                let t = b.tile(s.p().offset((q.x + x) as f32, (q.z + z) as f32));
                assert!(t[0] == FREE && t[2] & RESERVED != 0, "{:?} {}", land.spec, s.skin)
            }
        }
        assert!(s.watch < d.layer.camps.len() as i32)
    }
}
#[test]
fn draws_and_noise_equal_the_web_values() {
    let noise = noise::Noise::new();
    for ([x, y, z], v) in [
        ([0.1, 0.2, 0.3], -0.2416851803335097),
        ([1.7, -2.3, 5.1], -0.5811755902776572),
        ([-10.25, 3.5, 0.75], 0.3305593806088058),
        ([100.1, -50.2, 7.7], -0.3328236204632705),
    ] {
        assert!((noise.layers(x, y, z, 4) - v).abs() < 1e-12)
    }
}
#[test]
fn every_option_gives_a_playable_land() {
    let donors = donors();
    let mut seed = 1;
    let mut specs = vec![];
    for n in [144, 192, 256, 320] {
        for relief in [Relief::Flat, Relief::Highland, Relief::Citadel, Relief::Ridge] {
            for water in [Water::None, Water::Lakes, Water::Sea] {
                for (spawn, trees) in [
                    (Spawn::Pick, Density::Sparse),
                    (Spawn::Random, Density::Lush),
                    (Spawn::Edge, Density::Normal),
                    (Spawn::Center, Density::Dense),
                ] {
                    seed = (seed * 7919 + 13) % 999_983;
                    specs.push(Spec { relief, water, spawn, trees, ..spec(seed, n) })
                }
            }
        }
    }
    crate::tests::abreast(&specs, |s| check(&forge(s, &donors).unwrap_or_else(|e| panic!("{s:?} {e}"))));
}
#[test]
fn the_largest_lands_and_their_pictures_are_complete() {
    let donors = donors();
    for n in [384, 512] {
        let s = Spec { relief: Relief::Highland, water: Water::Lakes, ..spec(77, n) };
        let land = forge(&s, &donors).unwrap();
        check(&land);
        let soil = land.soil();
        assert_eq!(soil.edges.len(), n * n * 4);
        assert_eq!(soil.meadow.len(), soil.blocks.iter().map(|b| b[2] as usize * 16).sum::<usize>());
        assert!(soil.meadow.iter().all(|v| v.is_finite()));
        assert_eq!(land.board.chart(760, 77, false, None).len(), 760 * 760 * 4);
        let again = forge(&s, &donors).unwrap();
        assert!(again.board.tiles == land.board.tiles && again.row == land.row)
    }
}
