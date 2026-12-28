//! Times the same three battles step by step, for tools/speed.mjs. Public API only: this file is also built against
//! older commits, so both versions are measured by one ruler.
use bastion_core::{Catalog, Session};
use std::{path::Path, time::Instant};

/// Steps are played one by one, with the draw packets the worker sends. Prints the nanoseconds of each.
fn time(name: &str, s: &mut Session, steps: usize) {
    let costs = (0..steps)
        .map(|_| {
            let start = Instant::now();
            s.advance(1);
            s.events();
            start.elapsed().as_nanos()
        })
        .collect::<Vec<_>>();
    let end: serde_json::Value = serde_json::from_str(&s.summary()).unwrap();
    println!("{}", serde_json::json!({"scene":name,"kills":end["kills"],"foes":end["foes"],"steps":costs}));
}

fn main() {
    let data = Path::new("out/data");
    let content = Catalog::load(data, Path::new("target/empty-mod-list")).unwrap();
    let mut s = Session::from_bake(&content, data).unwrap();
    s.begin(3, 1., true);
    time("mass", &mut s, 160);

    let bytes = std::fs::read(data.join("formation.bin")).unwrap();
    let formation = bytes.as_chunks::<4>().0.iter().map(|b| f32::from_le_bytes(*b)).collect::<Vec<_>>();
    assert!(s.five(&formation, 1, 2));
    time("lords", &mut s, 160);

    // A whole city run by the deputy against a horde that builds: AI, economy, paths and fog. Timed from the third wave.
    s.explore(0, [-64.5, -70.5], 1., true, 0).unwrap();
    s.advance(0);
    for module in ["economy", "city", "recruit", "hero", "army"] {
        s.command(&serde_json::json!({"op":"delegate","module":module,"enabled":true}).to_string()).unwrap();
    }
    s.advance(6800);
    time("campaign", &mut s, 3000);
}
