//! Compare incremental repairs, including the exact next hop, against rebuilding after every edit.
use super::{Flow, OPEN, SOLID};

#[test]
fn edits_match_fresh_spreads() {
    let mut seed = 71831u32;
    let mut random = |bound: usize| {
        seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
        (seed >> 8) as usize % bound
    };
    for n in [1, 2, 3, 8, 29, 65] {
        let nn = n * n;
        let mut f = Flow::new(n);
        let mut full = Flow::new(n);
        let mut roots = [0, nn - 1, nn / 2];
        for c in 0..nn {
            f.change(c, 1.0, OPEN);
        }
        for step in 0..500 {
            if step % 8 == 0 {
                roots[random(3)] = random(nn);
            }
            for _ in 0..random(10) {
                let v = random(nn);
                let flags = [OPEN, OPEN, OPEN, SOLID | OPEN, SOLID, 0][random(6)];
                let cost = [1.0, 1.0, 1.24, 13.176, 600.0, f64::INFINITY][random(6)];
                f.change(v, cost, flags);
            }
            full.reset();
            full.flags.copy_from_slice(&f.flags);
            full.enter.copy_from_slice(&f.enter);
            if step % 93 != 92 {
                for c in roots {
                    f.source(c);
                    full.source(c);
                }
            }
            f.spread();
            full.spread();
            for i in 0..nn {
                assert_eq!(f.dist[i], full.dist[i], "size {n}, change {step}, cell {i}");
                assert_eq!(f.next[i], full.next[i], "size {n}, change {step}, cell {i}");
            }
        }
    }
}

#[test]
fn a_local_opening_leaves_the_distant_tree_intact() {
    let n = 128;
    let mut f = Flow::new(n);
    for c in 0..n * n {
        f.change(c, 1.0, OPEN);
    }
    let corner = n * n - 1;
    f.change(corner, f64::INFINITY, SOLID);
    f.source(0);
    f.spread();
    f.change(corner, 1.0, OPEN);
    f.source(0);
    f.prepare();
    assert!(f.q.size <= 5);
    assert!(f.dist[corner].is_infinite());
    let (d, c) = f.q.pop();
    assert_eq!((d, c), (0.0, 0));
    assert_eq!(f.next[n + 1], 0);
}
