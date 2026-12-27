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
            digest::rules(&sim.s)
        })
    }
}
// Full preset is authoritative. Infinite wood uses a live-tree marker and low spread uses the preset multiplier.
const GOLDEN: [[u64; 4]; 5] = [
    [0xb3c6b3cab0e194e7, 0xfb5e15ce14c4cc72, 0x891bcc3c5f9d4f7, 0xed5f1d06cdc97c5d],
    [0x304e211f4f5c9fd5, 0x2e1d6f85e55005e2, 0x3ed93fefc45af309, 0xf166d6e2fe055c92],
    [0xa8e8f514b8233ae1, 0x5212eff197cc6aa2, 0xabfdd9069dc276f6, 0xdd3187add10e1cc],
    [0x66e77c743c5f1394, 0xc52ec33817e38c51, 0x9c41edf4e94943a4, 0xb2b66f23b898094e],
    [0x38c41c94ad97de79, 0xf547aa853db3bea, 0x2f28fd26b23a3c4a, 0xfa7f8ea27ad329fd],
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
    let q = digest::rules(&g.s);
    g.s.action(Act::Echo, P(0., 1.), P(1., 1.), 3., 1.);
    g.s.units[0].phase += 0.1;
    let local = std::sync::Arc::make_mut(&mut g.ui);
    local.picked.insert(g.s.units[0].id);
    local.site = 0;
    local.squads.insert(g.s.units[0].id, 42);
    local.inspect = g.s.units[0].id;
    g.history.clock.paused = true;
    assert_eq!(q, digest::rules(&g.s));
    g.s.units[0].hp -= 1.;
    assert_ne!(q, digest::rules(&g.s))
}
const OLD_PROFILE: [[u64; 4]; 5] = [
    [0xf46e23f4ec258c0b, 0x6b2bc33cdd13439e, 0xdd2637630ba2f99b, 0x2ab69cb7f08c1c89],
    [0xc44f34e851c38ad1, 0x34013996118d5246, 0xb06c9872945f2b55, 0xb3416e24198b8f36],
    [0xadaff94ddb16d5dd, 0xbae0e681912b01c4, 0x57ec29e197130a2c, 0x82cbfb70a95dcde9],
    [0x9e647c80fb10c772, 0x94f90ef029357ebf, 0x86cd36c7d4b1062, 0x77420363c5275394],
    [0x8383522cbd37a4ad, 0xa7be6a379925dbde, 0xba08592a886f463e, 0x3c39a3fcb81f8f21],
];

#[test]
fn prior_wood_and_fire_settings_reproduce_the_structural_baseline() {
    let (mut r, _) = crate::tests::setup();
    r.preset.wood_per_tree = 60;
    r.climate.fire.spread = 0.05;
    r.build.heat_rate = 0.1;
    r.climate.ember.odds = 0.15;
    for (i, case) in CASES.into_iter().enumerate() {
        let current = case.trace(&r);
        println!("Old profile {case:?} {current:x?}");
        assert_eq!(current, OLD_PROFILE[i]);
    }
}
