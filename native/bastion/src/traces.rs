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
// Since the calamities have all their moves, the end of the five-lord fight differs.
// Counting the leaders' hits, stacks and hang time changes six campaign samples.
// Three camp mothers gained independent moves. The previous campaign samples still hold without them.
// Campaign and Plains start with a director's settlements. The previous two profiles, including
// all 16 campaign samples, still replay with fixed waves without the new moves (waves/colony/tests.rs).
// Streaks change seven samples per profile. Three contain only the live counter, four include bonus damage.
// Only the Campaign step 1080 sample in each profile includes a first killing-blow payment.
// What dresses the domains is solid ground, and a blow reaches to the target's body and not to its middle,
// so every fight at close quarters stands wider apart than in the profiles before.
// The wider camp of the horde plans its ground from the start, so all samples of Campaign and Plains differ.
const GOLDEN: [[u64; 4]; 5] = [
    [0x45b90b8c694241e9, 0x1c0140c59e6d8b77, 0xc4e11cfad1c71c75, 0x5f65957089c4d3cd],
    [0xf5fd311da4018263, 0x7bd630e9bf3fcde3, 0xdd431caac95997d8, 0xd61a744da2f6a793],
    [0xd98a66cfbd145423, 0x6e43f9262bb0639f, 0x4b8b6414b8f7bc1b, 0x24bdb6ba3a3822a2],
    [0xd6640c2b79e7184e, 0x83fae5a9e96ede80, 0xb231a26d8d09bc14, 0xf6a34c90c863c46b],
    [0xf27c7b7a6e96f2bf, 0x369ff0763e6fc325, 0x9c29a8496314a38b, 0x42da9b3399a272dd],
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
    [0x23c0e36e206e7f8d, 0x93df91b2e2e86cb, 0xd936e44284521de9, 0xf1f59d18a1dd1401],
    [0x4f5be38687757047, 0x6bb4b96ed1d0f3c7, 0x5c1c063371a300a4, 0x89837a1f7de84377],
    [0x109dae387a7df657, 0xcab24f601d7abd94, 0x489fc621824c4288, 0xba5ac14044f234c5],
    [0xc648f15c428e1948, 0x3c2d9286747eea92, 0xf3a17240996d4b6e, 0x4f835a0bca989345],
    [0x150e1a2edfbbfc47, 0xb390310b477799d5, 0xdc7bff0a344c7053, 0x3f2eaefbaeb780d],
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
