//! Shared late-game doctrine. Timers use game seconds and distances use world metres.
use serde::Deserialize;
#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Siege {
    pub defenses: super::defenses::Defenses,
    pub front: Front,
    pub muster: Muster,
    pub shortage: Shortage,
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
        self.front.valid()
            && self.muster.valid()
            && self.shortage.valid()
            && self.regroup.iter().all(|&(delay, floor)| (1..=3600).contains(&delay) && (1..=500).contains(&floor))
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

#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Front {
    pub after: u32,
    pub force: usize,
    pub reserve: i32,
    pub batteries: usize,
    pub approach: f32,
    pub spacing: f32,
    pub advance: f32,
    pub margin: f32,
    pub search: f32,
    pub posts: usize,
    pub samples: u32,
    pub sweep: f32,
    pub min_zone: f32,
    pub span: f32,
    pub candidates: usize,
    pub interval: usize,
    pub priority: u16,
}
impl Front {
    fn valid(&self) -> bool {
        (1..=7200).contains(&self.after)
            && (1..=500).contains(&self.force)
            && (0..=10000).contains(&self.reserve)
            && (1..=64).contains(&self.batteries)
            && [self.approach, self.spacing, self.advance, self.search, self.min_zone]
                .iter()
                .all(|n| (0.1..=128.).contains(n))
            && self.approach > self.spacing
            && (0.0..self.advance).contains(&self.margin)
            && (1..=16).contains(&self.posts)
            && (1..=64).contains(&self.samples)
            && (0.01..=3.2).contains(&self.sweep)
            && (0.0..=3.2).contains(&self.span)
            && (1..=12).contains(&self.candidates)
            && (1..=64).contains(&self.interval)
            && (1..=200).contains(&self.priority)
    }
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Shortage {
    pub min_houses: usize,
    pub dry_yield: i32,
    pub surplus: i32,
    pub reserve: f32,
    pub wood: i32,
    pub gold: i32,
    pub min_force: usize,
    pub limits: [usize; 3],
    pub trade_priority: u16,
    pub house_priority: u16,
}
impl Shortage {
    fn valid(&self) -> bool {
        (1..=100).contains(&self.min_houses)
            && (0..=100).contains(&self.dry_yield)
            && (1..=10).contains(&self.surplus)
            && (0.01..=0.9).contains(&self.reserve)
            && [self.wood, self.gold].iter().all(|x| (0..=10000).contains(x))
            && (1..=100).contains(&self.min_force)
            && self.limits.iter().all(|x| (1..=100).contains(x))
            && [self.trade_priority, self.house_priority].iter().all(|x| (1..=200).contains(x))
    }
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Muster {
    pub attack: Breakthrough,
    pub rotation: Breakthrough,
    pub relay_after: u32,
    pub relay_seconds: u32,
    pub expedition: Expedition,
    pub reserve_ticks: i32,
    pub expand_after: u32,
    pub depots: usize,
    pub outskirts: f32,
    pub flank_after: u32,
    pub escort: usize,
    pub relief_after: u32,
    pub relief_mix: [(usize, usize); 3],
    pub barracks_priority: u16,
    pub relief_force: [usize; 3],
    pub relay_force: [usize; 3],
    pub breach_after: u32,
    pub breach_force: usize,
    pub rifle_stride: usize,
    pub column: [(usize, usize); 3],
    pub breakout: u32,
    pub prepare: u32,
    pub threshold: [usize; 3],
    pub mortars: usize,
    pub max_wait: u32,
    pub after: u32,
    pub homes: [usize; 3],
    pub min_army: usize,
    pub cost: i32,
    pub priority: u16,
    pub wood_reserve: f32,
    pub gold: i32,
    pub force: [usize; 3],
    pub levy: usize,
    pub army_min: usize,
    pub sortie: usize,
    pub regroup: u32,
    pub barracks: usize,
    pub limit: usize,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Expedition {
    pub attack: Breakthrough,
    pub span: usize,
    pub column: [(usize, usize); 3],
    pub escort: [usize; 3],
    pub launch: [usize; 3],
    pub counter: u32,
    pub after: u32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Breakthrough {
    pub after: u32,
    pub minimum: usize,
    pub ranks: [usize; 3],
    pub staging: f32,
    pub guards: usize,
    pub window: u32,
    pub volley: usize,
    pub delay: u32,
    pub route: bool,
}
impl Breakthrough {
    fn valid(&self, m: &Muster) -> bool {
        (m.breach_after..=7200).contains(&self.after)
            && self.ranks.iter().all(|s| (1..=64).contains(s))
            && (8.0..=100.0).contains(&self.staging)
            && (1..=m.limit).contains(&self.minimum)
            && (self.minimum..=m.limit).contains(&self.guards)
            && (m.breach_force..=m.limit).contains(&self.volley)
            && (1..=360).contains(&self.window)
            && self.delay <= 900
    }
}
impl Muster {
    // Send relief sooner across the gap between the two towns' engagement zones.
    // Once it has arrived the outer column can press on without turning back.
    pub(super) fn rotate(&self, seconds: u32, separated: bool) -> bool {
        if separated {
            (self.relay_after..self.relay_after + self.relay_seconds).contains(&seconds)
        } else {
            seconds >= self.rotation.after
        }
    }
    fn valid(&self) -> bool {
        let e = &self.expedition;
        (1..=7200).contains(&self.after)
            && self.attack.valid(self)
            && self.rotation.valid(self)
            && (self.attack.after..self.rotation.after).contains(&self.relay_after)
            && (1..=self.rotation.after - self.relay_after).contains(&self.relay_seconds)
            && e.attack.valid(self)
            && (1..=self.after).contains(&e.after)
            && (1..=360).contains(&e.counter)
            && (100..=1024).contains(&e.span)
            && e.column.iter().all(|&(n, s)| (1..=50).contains(&n) && s <= 100)
            && e.launch
                .iter()
                .zip(e.escort)
                .all(|(&max, min)| min >= self.army_min && (min..=self.limit).contains(&max))
            && (0..=60).contains(&self.reserve_ticks)
            && (self.after..=7200).contains(&self.breach_after)
            && (self.after..=7200).contains(&self.expand_after)
            && (1..=self.barracks).contains(&self.depots)
            && (28.0..=200.0).contains(&self.outskirts)
            && (self.after..=7200).contains(&self.flank_after)
            && (1..=64).contains(&self.escort)
            && (1..=self.limit).contains(&self.breach_force)
            && (1..=100).contains(&self.rifle_stride)
            && (self.breach_after..=7200).contains(&self.relief_after)
            && (1..=200).contains(&self.barracks_priority)
            && self.relief_force.iter().chain(&self.relay_force).all(|n| (self.sortie..=self.limit).contains(n))
            && self.column.iter().chain(&self.relief_mix).all(|&(b, n)| (1..=50).contains(&b) && n <= 100)
            && (self.after..=7200).contains(&self.breakout)
            && (1..=self.max_wait).contains(&self.prepare)
            && self.max_wait <= self.regroup
            && self
                .threshold
                .iter()
                .zip(self.force)
                .all(|(&ready, cap)| (self.sortie..=cap).contains(&ready) && ready >= self.mortars)
            && self.mortars > 0
            && (1..=3600).contains(&self.regroup)
            && self.homes.iter().all(|n| (1..=100).contains(n))
            && self.force.iter().all(|n| (self.army_min..=self.limit).contains(n))
            && [self.cost, self.gold].iter().all(|n| (0..=10000).contains(n))
            && (1..=200).contains(&self.priority)
            && (0.1..=1.).contains(&self.wood_reserve)
            && [self.levy, self.min_army, self.army_min, self.sortie, self.limit, self.barracks]
                .iter()
                .all(|n| (1..=500).contains(n))
            && self.sortie <= self.limit
            && self.barracks <= 32
    }
}
