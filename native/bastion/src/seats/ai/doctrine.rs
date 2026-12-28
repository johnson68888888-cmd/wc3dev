//! Shared late-game doctrine. Timers use game seconds and distances use world metres.
use serde::Deserialize;
#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Siege {
    pub regroup: [(u32, usize); 3],
    pub counter: u32,
    pub income_houses: usize,
    pub relief: u32,
    pub artillery: [(usize, usize); 3],
    pub guard_mix: (usize, usize),
    pub prefer_keep: f32,
    pub wave_grace: u32,
    pub push: u32,
    pub salvo: u32,
    pub battery: usize,
    pub rifles: usize,
    pub screen: usize,
    pub vanguard: usize,
    pub near: f32,
    pub reach: f32,
    pub approach: f32,
    pub range_margin: f32,
}
impl Siege {
    pub fn valid(&self) -> bool {
        self.regroup.iter().all(|&(delay, floor)| (1..=3600).contains(&delay) && (1..=500).contains(&floor))
            && (1..=3600).contains(&self.counter)
            && (1..=100).contains(&self.income_houses)
            && (1..=100).contains(&self.relief)
            && self.artillery.iter().chain([&self.guard_mix]).all(|&(n, pct)| (1..=100).contains(&n) && pct <= 100)
            && self.prefer_keep > 0.
            && self.prefer_keep <= 1.
            && self.wave_grace <= 3600
            && self.push > 0
            && self.push <= self.salvo
            && self.salvo <= 100
            && [self.battery, self.rifles, self.screen, self.vanguard].iter().all(|n| (1..=500).contains(n))
            && [self.near, self.reach, self.range_margin].iter().all(|d| (0.1..=128.).contains(d))
            && self.approach > 0.
            && self.approach <= 1.
    }
}
