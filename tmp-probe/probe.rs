#[test]
fn probe() {
    use std::time::Instant;
    let (r, mut g) = setup();
    for mass in [1f32, 4.] {
        for (name, mut armies) in fights(&r) {
            for army in &mut armies {
                let men: usize = army.iter().map(|a| a.1).sum();
                let many = mass.min((2000 - army.len()) as f32 / men as f32);
                for a in army.iter_mut().filter(|a| a.1 > 1) {
                    a.1 = ((a.1 as f32 * many).round() as usize).max(1)
                }
            }
            let show = Exhibit { play: Play::Duel, skills: true, once: true, armies, ..Exhibit::default() };
            let begin = Instant::now();
            g.exhibit(&r, show).unwrap();
            let launch = begin.elapsed().as_secs_f64() * 1e3;
            let bodies = g.s.units.len();
            g.timings.record(true);
            let (mut costs, mut notes, mut hash) = (vec![], vec![], 0u64);
            let most = if mass > 1. { 600 } else { 3600 };
            let mut over = 0;
            while costs.len() < most && over < 70 {
                let begin = Instant::now();
                g.step(&r);
                costs.push(begin.elapsed().as_secs_f64() * 1e3);
                if costs.len() % 5 == 0 {
                    let begin = Instant::now();
                    let note = g.lab_note(&r).to_string();
                    notes.push(begin.elapsed().as_secs_f64() * 1e3);
                    for b in note.bytes().chain(crate::digest::full(&g.s).to_le_bytes()) {
                        hash = (hash ^ b as u64).wrapping_mul(0x100000001b3)
                    }
                }
                over += u32::from(g.lab.as_ref().unwrap().score.over > 0);
            }
            let csv = g.timings.csv();
            let rows: Vec<Vec<f64>> =
                csv.lines().skip(1).map(|l| l.split(',').map(|v| v.parse().unwrap()).collect()).collect();
            let n = costs.len() as f64;
            let part = |k: usize| rows.iter().map(|row| row[k]).sum::<f64>() / n / 1e3;
            let last = rows[0].len() - 1;
            let heads: Vec<&str> = csv.lines().next().unwrap().split(',').collect();
            let mut parts: Vec<_> = (1..last - 1).map(|k| (part(k), heads[k])).collect();
            parts.sort_by(|a, b| b.0.total_cmp(&a.0));
            let mean = costs.iter().sum::<f64>() / n;
            let lab = mean - part(last);
            let early = costs[..100].iter().sum::<f64>() / 100.;
            costs.sort_by(f64::total_cmp);
            let at = |q: f64| costs[((costs.len() - 1) as f64 * q) as usize];
            println!(
                "PROBE x{mass} {name}\t{bodies}\tsteps {}\tlaunch {launch:.2}\tmean {mean:.3}\tfirst100 {early:.3}\t\
                 p50 {:.3}\tp99 {:.3}\tmax {:.3}\tlab {lab:.3}\tnote {:.3}\thash {hash:016x}\tcounts {:?}\t{}",
                n, at(0.5), at(0.99), at(1.), notes.iter().sum::<f64>() / notes.len() as f64,
                g.lab.as_ref().unwrap().watch.counts(),
                parts.iter().take(6).map(|p| format!("{} {:.2}", p.1, p.0)).collect::<Vec<_>>().join(" ")
            )
        }
    }
}
// again
// again
// again
