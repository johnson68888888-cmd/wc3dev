//! Fixed inputs at the same 20 Hz boundaries as play. These traces must survive structural migrations.
use crate::{digest, game::Sim, model::*, world::ARENA};
use serde_json::Value;
use std::fs;
const ALL: &str = r#"{"op":"all"}"#;
const SKIP: &str = r#"{"op":"skip"}"#;
const ASSIGN: &str = r#"{"op":"squad","number":1,"store":true}"#;
#[derive(Clone, Copy, Debug)]
pub(crate) enum Scene {
    Campaign,
    Hero,
    Mass,
    Five,
    Plains,
}
use Scene::*;
pub(crate) const CASES: [Scene; 5] = [Campaign, Hero, Mass, Five, Plains];
fn floats(name: &str) -> Vec<f32> {
    fs::read(format!("out/data/{name}.bin"))
        .unwrap()
        .as_chunks::<4>()
        .0
        .iter()
        .map(|row| f32::from_le_bytes(*row))
        .collect()
}
impl Scene {
    pub(crate) fn start(self, r: &Rules) -> Sim {
        let mut g = Sim { data: "out/data".into(), terrain: floats("terrain"), ..Sim::default() };
        let trees: Value = serde_json::from_slice(&fs::read("out/data/forest.json").unwrap()).unwrap();
        g.forest = trees[1]
            .as_array()
            .unwrap()
            .iter()
            .filter(|q| q[5] == false)
            .map(|q| P(q[0].as_f64().unwrap() as f32, q[2].as_f64().unwrap() as f32))
            .filter(|p| p.in_grid(ARENA))
            .collect();
        match self {
            Campaign | Plains => {
                let (i, seed, sky) = if matches!(self, Campaign) { (0, 2026, 0) } else { (5, 11808, 1) };
                assert_eq!(r.maps[i].map.seed, seed);
                g.expedition(r, i, r.maps[i].home, 1., true, sky).unwrap()
            }
            Hero => g.trial(r, HERO),
            Mass => g.start(r, 3, 1., true),
            Five => assert!(g.five(r, &floats("formation"), 1, 1)),
        }
        g
    }
    pub(crate) fn orders(self) -> &'static [(u32, &'static str)] {
        match self {
            Campaign => &[
                (0, r#"{"op":"build","k":"core:house","p":[-58.5,-70.5]}"#),
                (0, ALL),
                (0, ASSIGN),
                (12, r#"{"op":"move","p":[-55.5,-65.5]}"#),
                (200, SKIP),
            ],
            Hero => &[(0, r#"{"op":"cast","slot":0,"p":[4.6,13.75]}"#), (39, r#"{"op":"cast","slot":1,"p":[1,15]}"#)],
            Mass => &[(0, ALL), (0, ASSIGN), (20, r#"{"op":"move","p":[10,15]}"#)],
            Five => {
                &[(0, ALL), (0, ASSIGN), (44, r#"{"op":"home"}"#), (48, r#"{"op":"squad","number":1,"store":false}"#)]
            }
            Plains => &[(0, ALL), (0, r#"{"op":"move","p":[-50.5,-12.5]}"#), (16, SKIP)],
        }
    }
    pub(crate) fn checkpoints(self) -> [u32; 4] {
        match self {
            Campaign => [0, 200, 520, 1080],
            Hero => [0, 17, 50, 160],
            Mass => [0, 21, 63, 116],
            Five => [0, 32, 74, 136],
            Plains => [0, 17, 100, 516],
        }
    }
    pub(crate) fn expected(self) -> [u64; 4] {
        GOLDEN[self as usize]
    }
    pub(crate) fn trace(self, r: &Rules) -> [u64; 4] {
        let mut sim = self.start(r);
        let mut orders = self.orders().iter().peekable();
        self.checkpoints().map(|step| {
            loop {
                while let Some(&&(at, line)) = orders.peek() {
                    if at != sim.s.step {
                        break;
                    }
                    sim.command(r, line).unwrap_or_else(|err| panic!("{self:?} {at} {line}: {err}"));
                    orders.next();
                }
                if sim.s.step == step {
                    break;
                }
                assert_eq!(sim.s.end, 0, "{self:?} ended at {}", sim.s.step);
                sim.step(r)
            }
            digest::full(&sim.s)
        })
    }
}
// Since 122f5fe6, active attackers outrank closer passive targets. This changes the hero,
// mass and five-lord fights in both profiles. The two campaigns, commands, sample steps
// and the entire 243-checkpoint Ring Fortress recording (tests/ring.csv) are unchanged.
// The plains keep their play too, but the sunken and the arcane court that guard them have performers in the state.
// Since the calamities have all their moves, the end of the five-lord fight differs.
// The campaign's map has three camp mothers. They fight with moves of their own now, so its last three samples differ.
// The state of whoever fights so now also counts hits, stacks and hanging; with those fields left out they are the same.
// What dresses the domains stands on solid ground, as on the web, so the campaign walks round it from its first wave.
const GOLDEN: [[u64; 4]; 5] = [
    [0x1f716d5566e74ca7, 0xa878fc9748ec1743, 0x37dcf0c1704dd0d8, 0x9aadb6f6418f8a9c],
    [0xf5fd311da4018263, 0xfa3431dccdc4603c, 0x3953dbb3bd848634, 0x8c1560ac4bd46cb7],
    [0xd98a66cfbd145423, 0x2685e52886e93d95, 0xff1e8b0e4ce5d32b, 0x5daf24651a7b077e],
    [0xd6640c2b79e7184e, 0x947a6dc650d4362c, 0xd142e8c6c000e1e3, 0x2cbf93ff5f3d8a93],
    [0x13afdcec024de395, 0xde02db8b34870bbf, 0xe815cd7f1a612b12, 0x776b886a1d17572d],
];

#[test]
fn five_rule_traces() {
    let (r, _) = crate::tests::setup();
    let actual = CASES.map(|c| {
        let row = c.trace(&r);
        println!("{c:?} {row:x?}");
        row
    });
    assert_eq!(actual, CASES.map(Scene::expected))
}
#[test]
fn only_rule_values_affect_trace() {
    let (_, mut g) = crate::tests::setup();
    let q = digest::full(&g.s);
    g.s.action(Act::Echo, P(0., 1.), P(1., 1.), 3., 1.);
    g.s.units[0].phase += 0.1;
    g.s.units[0].scale += 0.2;
    g.s.mode.seats[0].color = [10, 20, 30];
    let local = std::sync::Arc::make_mut(&mut g.ui);
    local.picked.insert(g.s.units[0].id);
    local.site = 0;
    local.squads.insert(g.s.units[0].id, 42);
    local.inspect = g.s.units[0].id;
    g.history.clock.paused = true;
    assert_eq!(q, digest::full(&g.s));
    let p = g.s.units[0].prev;
    g.s.units[0].prev = p.offset(0.5, 0.);
    assert_ne!(q, digest::full(&g.s));
    g.s.units[0].prev = p;
    g.s.units[0].hp -= 1.;
    assert_ne!(q, digest::full(&g.s))
}
const OLD_PROFILE: [[u64; 4]; 5] = [
    [0xa9178908c48ceeb, 0xb053b373c28dcb37, 0xa64771a34f7fb624, 0x23131e1f1bbccc38],
    [0x4f5be38687757047, 0xbe6db219d99a83e8, 0x4678334375588560, 0xe10a54d93e0544db],
    [0x109dae387a7df657, 0x7476814c98e062fc, 0xb50802d6bdd74ad6, 0xeed9661d46314549],
    [0xc648f15c428e1948, 0xe914142ecb1172b6, 0xa13e108123e4f4cd, 0x4bf4c141562b515d],
    [0xfe1bba2413232769, 0x442e75825743a70b, 0x9cb475ac277ce22e, 0x7d9cf1200c48c981],
];

#[test]
fn prior_wood_and_fire_settings_have_their_own_reference() {
    let (mut r, _) = crate::tests::setup();
    r.preset.wood_per_tree = 60;
    r.climate.fire.spread = 0.05;
    r.build.heat_rate = 0.1;
    r.climate.ember.odds = 0.15;
    let actual = CASES.map(|case| {
        let current = case.trace(&r);
        println!("Old profile {case:?} {current:x?}");
        current
    });
    assert_eq!(actual, OLD_PROFILE);
}
