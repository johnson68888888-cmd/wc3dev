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
const GOLDEN: [[u64; 4]; 5] = [
    [0xf46e23f4ec258c0b, 0x6b2bc33cdd13439e, 0xdd2637630ba2f99b, 0x2ab69cb7f08c1c89],
    [0xc44f34e851c38ad1, 0x34013996118d5246, 0xb06c9872945f2b55, 0xb3416e24198b8f36],
    [0xadaff94ddb16d5dd, 0xbae0e681912b01c4, 0x57ec29e197130a2c, 0x82cbfb70a95dcde9],
    [0x9e647c80fb10c772, 0x94f90ef029357ebf, 0x86cd36c7d4b1062, 0x77420363c5275394],
    [0x8383522cbd37a4ad, 0xa7be6a379925dbde, 0xba08592a886f463e, 0x3c39a3fcb81f8f21],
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
    g.s.cue("flash", P(0., 1.), P(1., 1.), 3., 1.);
    g.s.units[0].phase += 0.1;
    g.s.units[0].selected = true;
    g.s.selected = 0;
    g.s.units[0].platoon = 42;
    g.s.tactics.inspect = g.s.units[0].id;
    g.s.log.push((0, "display".into()));
    assert_eq!(q, digest::rules(&g.s));
    g.s.units[0].hp -= 1.;
    assert_ne!(q, digest::rules(&g.s))
}
