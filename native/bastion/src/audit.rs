//! Live play hashes only fixed boundaries. An offline replay can trace every phase in a disputed interval.
use crate::{digest, game::Sim, model::State, timing};
use serde::{Deserialize, Serialize};
use std::{fmt::Write, ops::RangeInclusive};
const EVERY: u32 = 100;
#[derive(Copy, Clone, Serialize, Deserialize, Eq, PartialEq, Debug)]
pub(crate) struct Checkpoint {
    pub step: u32,
    #[serde(with = "hex")]
    hash: u64,
}
mod hex {
    use serde::{Deserialize, Deserializer, Serializer};
    pub fn serialize<S: Serializer>(v: &u64, out: S) -> Result<S::Ok, S::Error> {
        out.collect_str(&format_args!("{v:016x}"))
    }
    pub fn deserialize<'de, D: Deserializer<'de>>(d: D) -> Result<u64, D::Error> {
        let s = String::deserialize(d)?;
        if s.len() != 16 {
            return Err(serde::de::Error::custom("invalid digest length"));
        }
        u64::from_str_radix(&s, 16).map_err(serde::de::Error::custom)
    }
}
impl Checkpoint {
    pub fn new(s: &State) -> Self {
        Self { step: s.step, hash: digest::full(s) }
    }
    pub fn valid(&self, s: &State) -> bool {
        self.step > 0 && self.step <= s.step && (self.step.is_multiple_of(EVERY) || (self.step == s.step && s.end != 0))
    }
    pub fn compare(self, found: Self) -> Result<(), String> {
        if self != found {
            return Err(format!(
                "回放第 {} 步校验不一致，预期 {:016x}，实际第 {} 步 {:016x}",
                self.step, self.hash, found.step, found.hash
            ));
        }
        Ok(())
    }
    fn write(&self, csv: &mut String, system: &str) {
        writeln!(csv, "{},{system},{:016x}", self.step, self.hash).unwrap()
    }
}
pub struct Report {
    pub csv: String,
    pub mismatch: Option<String>,
    pub step: u32,
    pub wave: u32,
    pub end: i32,
    pub winner: Option<u8>,
    pub orders: usize,
    pub checks: usize,
}
impl Report {
    pub(crate) fn from_game(g: &Sim, mismatch: Option<String>) -> Self {
        let mut csv = String::from("step,system,hash\n");
        if let Some(probe) = &g.probe {
            csv.push_str(&probe.csv)
        } else {
            for check in &g.history.checks {
                check.write(&mut csv, "checkpoint")
            }
        }
        Checkpoint::new(&g.s).write(&mut csv, "tail");
        Self {
            csv,
            mismatch,
            step: g.s.step,
            wave: g.s.phase().number,
            end: g.s.end,
            winner: g.s.winner,
            orders: g.history.orders.len(),
            checks: g.history.checks.len(),
        }
    }
    pub fn compare(&self, other: &str) -> Result<(), String> {
        let mut expected = other.lines();
        for line in self.csv.lines() {
            let prev = expected.next().unwrap_or("missing");
            if line != prev {
                return Err(format!("首处分歧（步数、系统、哈希） 预期 {prev}，实际 {line}"));
            }
        }
        if let Some(row) = expected.next() {
            return Err(format!("缺少回放检查点 {row}"));
        }
        Ok(())
    }
}
pub(crate) struct Probe {
    steps: RangeInclusive<u32>,
    csv: String,
}
impl Probe {
    pub fn new(steps: RangeInclusive<u32>) -> Self {
        Self { steps, csv: String::new() }
    }
}
impl Sim {
    #[inline]
    pub(crate) fn inspect_phase(&mut self, system: &'static str) {
        if let Some(probe) = &mut self.probe
            && probe.steps.contains(&self.s.step)
        {
            Checkpoint::new(&self.s).write(&mut probe.csv, system)
        }
    }
    #[inline]
    pub(crate) fn finish_phase(&mut self, k: usize) {
        self.inspect_phase(timing::COLUMNS[k]);
        self.timings.mark(k)
    }
    pub(crate) fn checkpoint(&mut self) {
        if self.s.step.is_multiple_of(EVERY) || self.s.end != 0 {
            self.history.checks.push(Checkpoint::new(&self.s))
        }
        self.timings.mark(timing::DIGEST)
    }
}
