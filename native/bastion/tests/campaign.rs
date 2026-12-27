//! A complete normal-difficulty campaign using only recorded legal human input.
use bastion_core::{Catalog, Session};
use serde_json::Value;
use std::path::Path;

fn finish(s: &mut Session, orders: &[(u32, Value)]) -> u32 {
    let mut orders = orders.iter().peekable();
    let mut at = 0;
    let mut wave = 0;
    loop {
        let v: Value = serde_json::from_str(&s.summary()).unwrap();
        let n = v["wave"].as_u64().unwrap();
        if wave != n || v["status"] != 0 || at >= 26000 {
            println!("step={at} wave={n} foes={} kills={} status={}", v["foes"], v["kills"], v["status"]);
        }
        if n != wave {
            assert_eq!(n, wave + 1);
            assert_eq!(at, 2400 + 2200 * (wave as u32));
            wave = n;
        }
        if v["status"] != 0 || at >= 26000 {
            assert!(orders.next().is_none());
            assert_eq!(wave, 9);
            assert_eq!(v["foes"], 0);
            assert_eq!(v["status"], 1);
            assert_eq!(v["difficulty"], 1.);
            assert_eq!(v["trip"]["seed"], 2026);
            assert_eq!(v["trip"]["fog"], true);
            return at;
        }
        while let Some((_, cmd)) = orders.next_if(|(step, _)| *step == at) {
            s.command(&cmd.to_string()).unwrap_or_else(|e| panic!("step {at} {cmd}: {e}"));
        }
        let advance = s.advance(100);
        assert!(advance > 0, "clock stopped at {at}");
        at += advance;
        s.events();
    }
}
#[test]
fn ring_fortress_resolves_after_nine_full_waves() {
    let data = Path::new("out/data");
    let c = Catalog::load(data, Path::new("target/empty-mod-list")).unwrap();
    let mut s = Session::from_bake(&c, data).unwrap();
    s.explore(0, [-64.5, -70.5], 1., true, 0).unwrap();
    s.advance(0);
    let orders: Vec<(u32, Value)> = serde_json::from_str(include_str!("../client/qa/defense.json")).unwrap();
    assert_eq!(orders.len(), 72);
    let at = finish(&mut s, &orders);
    let replay = s.recording().unwrap();
    let proof = s.audit(&replay, None).unwrap();
    assert!(proof.mismatch.is_none(), "{:?}", proof.mismatch);
    assert_eq!(proof.orders, orders.len());
    assert_eq!(proof.end, 1);
    assert_eq!(proof.checks, at.div_ceil(100) as usize);
    proof.compare(include_str!("ring.csv")).unwrap();
}
