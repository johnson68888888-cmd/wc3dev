//! Shared construction schedule and placement limits for the forge and the court.
use super::*;
pub(super) const MAX_LINE: usize = 16;
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Defenses {
    pub towers: usize,
    pub wood: i32,
    pub interval: u32,
    pub turn: u32,
    pub priority: u16,
    pub spare: i32,
    pub rush: usize,
    pub heat: f32,
    pub drive: u16,
    pub plants: [Building; 2],
    pub machines: Schedule,
    pub spires: Schedule,
    pub battery: Battery,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Schedule {
    pub targets: [usize; 5],
    pub grow: u32,
    pub line: Vec<Building>,
    pub works: Vec<(usize, Building)>,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Battery {
    pub human: [usize; 5],
    pub first: usize,
    pub cold_cost: usize,
    pub wall_buffer: i32,
    pub fire_lanes: [f32; 5],
    pub ranks: [f32; 6],
    pub searches: u32,
    pub priority: i32,
    pub pressure: i32,
    pub chill: i32,
    pub door: i32,
    pub looks: u32,
    pub rings: [f32; 5],
    pub sweep: f32,
}
impl Defenses {
    pub fn valid(&self, r: &Rules) -> bool {
        let machine = |k| r.sky.yard.work(k);
        let spire = |k| r.arcane.tower(k);
        (1..=64).contains(&self.towers)
            && (0..=1000).contains(&self.wood)
            && (2..=64).contains(&self.interval)
            && (1..self.interval).contains(&self.turn)
            && (1..=200).contains(&self.priority)
            && (1..=200).contains(&self.drive)
            && (0..=1000).contains(&self.spare)
            && (1..=64).contains(&self.rush)
            && (0.1..=60.).contains(&self.heat)
            && self.plants[0] != self.plants[1]
            && self.plants.iter().all(|&k| machine(k).is_some_and(|w| w.power > 0))
            && self.machines.valid(|k, line| machine(k).is_some_and(|w| w.power < 0 && (!line || w.id.gun())))
            && self.spires.valid(|k, _| spire(k).is_some())
            && self.battery.valid()
    }
}
impl Schedule {
    pub fn target(&self, tier: usize, wave: u32) -> usize {
        self.targets[tier] + (wave / self.grow) as usize
    }
    fn valid(&self, check: impl Fn(Building, bool) -> bool) -> bool {
        (1..=100).contains(&self.grow)
            && self.targets.iter().all(|n| (1..=100).contains(n))
            && (1..=MAX_LINE).contains(&self.line.len())
            && self.works.len() <= 16
            && self.line.iter().enumerate().all(|(i, &k)| check(k, true) && !self.line[..i].contains(&k))
            && self.works.iter().enumerate().all(|(i, &(at, k))| {
                at <= 100
                    && check(k, false)
                    && !self.line.contains(&k)
                    && self.works[..i].iter().all(|&(prev, old)| prev <= at && old != k)
            })
    }
}
impl Battery {
    fn valid(&self) -> bool {
        self.human.iter().all(|n| (1..=100).contains(n))
            && self.first <= 100
            && (1..=100).contains(&self.cold_cost)
            && (0..=1000).contains(&self.wall_buffer)
            && (1..=32).contains(&self.searches)
            && (1..=32).contains(&self.looks)
            && (0.01..=6.3).contains(&self.sweep)
            && [self.priority, self.pressure, self.chill, self.door].iter().all(|n| (0..=100).contains(n))
            && self.fire_lanes.iter().chain(&self.ranks).chain(&self.rings).all(|n| (1.0..=64.).contains(n))
    }
}
