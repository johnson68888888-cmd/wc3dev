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
const GOLDEN: [[u64; 4]; 5] = [
    [0x6a590a0f46ecd5fb, 0x8c7da5c338edaac7, 0xd402282ab8220b75, 0x91827d114a3d20bb],
    [0xf5fd311da4018263, 0x69dde74e9b3f7288, 0x34621a222f67fc43, 0xf2a11fb599fd7439],
    [0xd98a66cfbd145423, 0x9207afab5523861c, 0xd0aba01054f909b2, 0x2d14b10e666ff18],
    [0xd6640c2b79e7184e, 0x947a6dc650d4362c, 0xd142e8c6c000e1e3, 0x2cbf93ff5f3d8a93],
    [0xa7735d7b08034a65, 0x783a3c06265ad350, 0x8c4b1458e0426701, 0x43fd813a82170fe0],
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
    [0x169b1b440c3c3aaf, 0x19f8274c52a2899b, 0xe857ef726aad0ce9, 0x3ceff8dbbdb24f6f],
    [0x4f5be38687757047, 0xa905e0104c4cb294, 0x5340b859b7635027, 0xdbf053dd5566c4d],
    [0x109dae387a7df657, 0xf50e39dd45f16fb9, 0x936b357f71659647, 0x6bd143d2e24cd423],
    [0xc648f15c428e1948, 0xe914142ecb1172b6, 0xa13e108123e4f4cd, 0x4bf4c141562b515d],
    [0x3976b33c47fdf915, 0xddeb4a9247b94d78, 0xc3d3a5971ab6d5b1, 0xe703a1ffe3d1bfc8],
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
