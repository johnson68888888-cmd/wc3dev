//! Loaded together with the city and army tables. All delays are in game seconds.
use super::*;
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Style {
    #[default]
    Balanced,
    Turtle,
    Army,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Clock {
    Default,
    Never,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(untagged)]
pub enum Delay {
    Time(u32),
    Mode(Clock),
}
impl Default for Delay {
    fn default() -> Self {
        Self::Mode(Clock::Default)
    }
}

#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Idle {
    pub soldier: u32,
    pub hero: u32,
    pub building: u32,
}
#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Keep {
    pub gold: i32,
    pub wood: i32,
}
#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Goals {
    pub quotas: [[f32; 2]; 4],
    pub id: Style,
    pub name: String,
    pub keep_towers: usize,
    pub towers: usize,
    pub walls: usize,
    pub soldiers: usize,
    pub opening_towers: usize,
    pub barracks: usize,
    pub recruit: UnitKind,
    pub population: i32,
    pub summon: UnitKind,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Policy {
    pub hero: Pilot,
    pub first_towers: usize,
    pub floor: usize,
    pub per_wave: usize,
    pub shooters: usize,
    pub company: Vec<(UnitKind, usize)>,
    pub push: f32,
    pub idle: Idle,
    pub delays: Vec<Delay>,
    pub private_gold: Vec<i32>,
    pub keeps: Vec<Keep>,
    pub styles: [Goals; 3],
    pub think: u32,
    pub acts: usize,
    pub repair_below: f32,
    pub ally_grace: u32,
    pub rebuild_delay: u32,
    pub ruin_ttl: u32,
    pub pop_slack: i32,
    pub house_tries: usize,
    pub house_step: i32,
    pub house_reach: i32,
    pub slice: usize,
    pub max_plans: usize,
    pub gap: i32,
    pub detour: i32,
    pub route_radius: i32,
    pub front: i32,
    pub tower_ring: [i32; 4],
    pub wall_length: i32,
    pub sector: usize,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Study {
    pub skills: [usize; 4],
    pub talents: [u8; 4],
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Pilot {
    pub think: f32,
    pub retreat: f32,
    pub resume: f32,
    pub surround_r: f32,
    pub surround_count: usize,
    pub drink: f32,
    pub post: f32,
    pub arrived: f32,
    pub threat_r: f32,
    pub loot_r: f32,
    pub late: u32,
    pub warning: u32,
    pub plans: [Study; 4],
}
impl Pilot {
    fn valid(&self) -> bool {
        (0.05..=30.).contains(&self.think)
            && (0.0..=1.).contains(&self.drink)
            && (0.0..=self.resume).contains(&self.retreat)
            && self.resume <= 1.
            && (1..=1000).contains(&self.surround_count)
            && self.late <= 120
            && self.warning <= 600
            && [self.surround_r, self.post, self.arrived, self.threat_r, self.loot_r]
                .iter()
                .all(|n| (0.1..=256.).contains(n))
            && self.plans.iter().all(|p| {
                let mut order = p.skills;
                order.sort_unstable();
                order == [0, 1, 2, 3] && p.talents.iter().all(|&i| i < 2)
            })
    }
}
impl Policy {
    pub fn valid(&self) -> bool {
        if self.first_towers > 64
            || self.floor > 1024
            || self.per_wave > 100
            || self.shooters > 1024
            || self.company.len() > 16
            || !self.company.iter().all(|(k, q)| UnitKind::SOLDIERS.contains(k) && (1..=1024).contains(q))
            || !(0.01..=1.).contains(&self.push)
        {
            return false;
        }
        let amount = |v: i32| (0..=100000).contains(&v);
        let duration = |v: u32| v <= 3600;
        self.delays.len() <= 12
            && self.delays.contains(&Delay::default())
            && self
                .delays
                .iter()
                .enumerate()
                .all(|(i, v)| !self.delays[..i].contains(v) && !matches!(v, Delay::Time(t) if !duration(*t)))
            && [self.idle.hero, self.idle.soldier, self.idle.building].into_iter().all(duration)
            && self.private_gold.first() == Some(&0)
            && self.private_gold.len() <= 12
            && self.private_gold.iter().all(|&n| amount(n))
            && (1..=12).contains(&self.keeps.len())
            && self.keeps.iter().all(|v| amount(v.gold) && amount(v.wood))
            && self.hero.valid()
            && (1..=60).contains(&self.think)
            && (1..=12).contains(&self.acts)
            && (0.0..=1.0).contains(&self.repair_below)
            && duration(self.ally_grace)
            && (1..=self.ruin_ttl).contains(&self.rebuild_delay)
            && duration(self.ruin_ttl)
            && (1..=64).contains(&self.pop_slack)
            && (1..=256).contains(&self.house_tries)
            && (1..=self.house_reach).contains(&self.house_step)
            && self.house_reach <= 64
            && (1..=1024).contains(&self.max_plans)
            && (1..=32).contains(&self.sector)
            && (1..=16).contains(&self.gap)
            && (1..=32).contains(&self.wall_length)
            && (1..=512).contains(&self.slice)
            && self.slice > 1 + 2 * self.wall_length as usize
            && (1..=32).contains(&self.front)
            && (1..=32).contains(&self.detour)
            && (self.detour..=64).contains(&self.route_radius)
            && self.tower_ring.iter().all(|n| (1..=48).contains(n))
            && self.valid_styles()
    }
    fn valid_styles(&self) -> bool {
        self.styles.iter().enumerate().all(|(i, v)| {
            v.quotas.iter().all(|v| v[0] >= 0. && v[1] >= 0. && v[0] + v[1] <= 1.)
                && v.id as usize == i
                && !v.name.trim().is_empty()
                && v.name.chars().count() <= 16
                && v.keep_towers <= v.towers
                && v.opening_towers <= v.towers
                && (1..=64).contains(&v.towers)
                && v.walls <= 512
                && (1..=1024).contains(&v.soldiers)
                && (1..=4000).contains(&v.population)
                && (1..=32).contains(&v.barracks)
                && is_hero(v.summon)
                && UnitKind::SOLDIERS.contains(&v.recruit)
        })
    }
}
