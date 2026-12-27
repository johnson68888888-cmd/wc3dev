//! Optional per-step accounting. Rows stay in native memory until the capture has stopped.
use std::{fmt::Write, time::Instant};
pub(crate) const DIGEST: usize = 18;
pub(crate) const AI: usize = DIGEST + 1;
pub(crate) const PACKET: usize = AI + 1;
pub(crate) const SUMMARY: usize = PACKET + 1;
pub(crate) const RADAR: usize = SUMMARY + 1;
pub(crate) const COLUMNS: [&str; RADAR + 1] = [
    "economy", "flow", "waves", "spatial", "impacts", "fire", "hero", "frontier", "orders", "wild", "weapons", "lords",
    "march", "hero_end", "losses", "loot", "crew", "vision", "digest", "ai", "packet", "summary", "radar",
];
#[derive(Default)]
pub struct Timing {
    enabled: bool,
    then: Option<Instant>,
    rows: Vec<(u32, [u64; COLUMNS.len()])>,
}
impl Timing {
    pub fn record(&mut self, on: bool) {
        self.enabled = on;
        if on {
            self.rows.clear();
            self.rows.reserve(2048)
        }
        self.then = None;
    }
    #[inline]
    pub fn begin(&mut self, t: u32) {
        if self.enabled {
            self.rows.push((t, [0; COLUMNS.len()]));
            self.then = Some(Instant::now())
        }
    }
    #[inline]
    pub fn mark(&mut self, k: usize) {
        if let Some(then) = self.then {
            let now = Instant::now();
            self.rows.last_mut().unwrap().1[k] += now.duration_since(then).as_nanos() as u64;
            self.then = Some(now)
        }
    }
    pub fn add(&mut self, k: usize, start: Instant) {
        if self.enabled
            && let Some(row) = self.rows.last_mut()
        {
            row.1[k] += start.elapsed().as_nanos() as u64
        }
    }
    #[cfg(any(test, feature = "league"))]
    pub(crate) fn drain_ai(&mut self) -> impl Iterator<Item = (u32, u64)> + '_ {
        self.rows.drain(..).map(|(t, row)| (t, row[AI]))
    }
    pub fn csv(&self) -> String {
        let mut csv = format!("tick,{},logic_us,step_us\n", COLUMNS.join(","));
        for (t, row) in &self.rows {
            let logic = row[..PACKET].iter().sum::<u64>();
            let all = row.iter().sum::<u64>();
            write!(csv, "{t}").unwrap();
            for n in row {
                write!(csv, ",{}.{:03}", n / 1000, n % 1000).unwrap()
            }
            writeln!(csv, ",{:.3},{:.3}", logic as f64 / 1e3, all as f64 / 1e3).unwrap();
        }
        csv
    }
}
