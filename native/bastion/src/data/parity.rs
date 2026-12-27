//! Deliberate differences from the web mechanics. These checks do not read or bundle the old client.
use super::*;
use crate::{model::P, tests::setup};
#[test]
fn shop_scope_gem_levels_and_command_center_sight_are_fixed() {
    let game = Catalog::load(Path::new("data"), Path::new("target/empty-mod-list")).unwrap();
    let screen: Value = serde_json::from_str(&game.screen).unwrap();
    assert_eq!(game.rules.buildings[Building::CC].sight, 32.);
    let stores = &screen["stores"];
    let supplies: Vec<_> = stores["items"].as_array().unwrap().iter().map(|d| d["key"].as_str().unwrap()).collect();
    assert_eq!(supplies, ["potion", "scrollHaste", "scrollTp"]);
    assert_eq!(
        stores["gems"],
        serde_json::json!({
            "weapon":[[0.1,0.2,0.35],[0.1,0.2,0.35],[0.08,0.15,0.25]],
            "armor":[3,6,10],
            "trinket":[[80,160,280],[0.04,0.08,0.14],[0.02,0.04,0.07]]
        })
    );
    // The M33 clip named Devour belongs to the living boss. It is not a gear effect.
    assert_eq!(
        screen["war"]["forms"][UnitKind::LORDS.iter().position(|k| *k == UnitKind::JAWS).unwrap()]["clips"][3]["name"],
        "五瓣葬狱"
    );
    let all = game.screen.to_lowercase();
    for removed in [
        "wetness",
        "wet_rate",
        "wet_rule",
        "noisewind",
        "projwind",
        "projectilewind",
        "血铸",
        "反噬",
        "吞噬",
        "噬魂匣",
        "火油桶",
        "瞭望塔",
        "watchtower",
        "oilbarrel",
        "phylactery",
    ] {
        assert!(!all.contains(removed), "{removed}");
    }
}
#[test]
fn gun_noise_is_circular_on_both_sides_of_the_wind() {
    let (r, mut g) = setup();
    g.s.units.clear();
    let radius = r.zombie.noise_r;
    let p = P(0., 0.);
    for (x, z) in [(0., 1.), (1., 0.), (-1., 0.), (0., -1.)] {
        for factor in [0.999, 1.001] {
            g.s.spawn(&r, g.s.raider(), UnitKind::WALKER, p.offset(x * radius * factor, z * radius * factor), true);
        }
    }
    g.near.rebuild(&g.s.units);
    g.alert(&r, p, 1.);
    for pair in g.s.units.as_chunks::<2>().0 {
        assert!(!pair[0].asleep && pair[1].asleep);
    }
}
#[test]
fn fire_and_snow_keep_their_own_weather_effects() {
    let (r, _) = setup();
    let rain = &r.region.weather[1];
    assert!(rain.fire_spread < 1. && rain.fire_heat < 1.);
    assert!(r.region.cold < 1.);
    assert!(r.climate.fire.wind > 0.);
}
