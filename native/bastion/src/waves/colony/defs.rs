//! Numeric parameters follow the city's five-second settlement clock. Prices are flesh, bone and soul.
use super::*;

type GoodsByLevel = [i32; 5];
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Recipe {
    pub at: Building,
    pub product: UnitKind,
    pub attack: super::legion::Technique,
    pub price: Goods,
    pub seconds: u32,
}
#[derive(Deserialize)]
pub struct Level {
    pub v: f32,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Industry {
    pub plots: Vec<Plot>,
    pub mutations: super::mutations::Chart,
    pub rate: [i32; 5],
    pub start: Goods,
    pub store: Goods,
    pub cap: Goods,
    pub produce: Goods,
    pub rounds: [usize; 5],
    pub think: [f32; 5],
    pub flesh: i32,
    pub hp: f32,
    pub open: u32,
    pub scout: f32,
    pub intel: u32,
    pub door: f32,
    pub retention: f32,
    pub weights: [f32; 3],
    pub main_share: f32,
    pub rot: Rot,
    pub nests: Nests,
    pub raise: Raise,
    pub troops: Troops,
    pub court: Vec<f32>,
    pub stacks: [usize; 3],
    pub factories: [Recipe; 2],
    pub legion: super::legion::Power,
    pub train_gap: [u32; 5],
    pub stock: GoodsByLevel,
    pub campaign_reserve: GoodsByLevel,
    pub reserve: i32,
    pub soldiers: [usize; 5],
    pub pit: (f32, i32),
    pub totem: (f32, f32, f32),
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Plot {
    pub site: Building,
    pub goods: Goods,
    pub alarm: f32,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Rot {
    pub grow: f32,
    pub recede: f32,
    pub heal: f32,
    pub decay: f32,
    pub tick: u32,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Nests {
    pub start: usize,
    pub max: usize,
    pub near: f32,
    pub edge: f32,
    pub spacing: f32,
    pub camp_gap: f32,
    pub tries: usize,
    pub guards: Vec<UnitKind>,
    pub guard_r: [f32; 2],
    pub scouted: usize,
    pub room_pull: f32,
    pub clearing: f32,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Raise {
    pub threat_t: u32,
    pub threat_r: f32,
    pub spikes: usize,
    pub spike_r: [f32; 2],
    pub pools: usize,
    pub pool_wave: u32,
    pub pool_r: [f32; 2],
    pub reach: [f32; 2],
    pub cc_gap: f32,
    pub camp_gap: f32,
    pub site_gap: f32,
    pub calm: u32,
    pub tries: usize,
    pub rings: usize,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Troops {
    pub max: usize,
    pub cost: [i32; 3],
    pub keep: i32,
    pub runner: f32,
    pub fat: f32,
    pub surge: i32,
    pub pool_mul: f32,
    pub spread: f32,
    pub group: usize,
    pub wait: f32,
    pub rally_r: f32,
    pub guard_per: f32,
    pub guard_max: usize,
    pub defend_t: u32,
    pub defend_r: f32,
    pub defend_gap: f32,
    pub pool_margin: f32,
    pub feed_house: i32,
    pub feed_pop: i32,
}
fn goods(v: Goods) -> bool {
    v.iter().all(|&q| (0..=10000).contains(&q))
}
impl Industry {
    pub fn plot(&self, k: Building) -> Option<&Plot> {
        self.plots.iter().find(|x| x.site == k)
    }
    pub fn valid(&self, r: &Rules) -> bool {
        self.legion.valid()
            && self.mutations.valid(r)
            && self.factories.iter().all(|p| {
                matches!((p.at, p.product), (B::STITCH, UnitKind::STITCHED) | (B::HOUND, UnitKind::HOUND))
                    && p.attack.valid(r, p.product)
                    && goods(p.price)
                    && p.price[0] > 0
                    && (1..=600).contains(&p.seconds)
            })
            && self.factories[0].at != self.factories[1].at
            && self.train_gap.iter().all(|n| (1..=600).contains(n))
            && self.soldiers.iter().all(|n| (1..=128).contains(n))
            && self.stock.iter().chain(&self.campaign_reserve).chain([&self.reserve]).all(|n| (0..=10000).contains(n))
            && self.valid_plots(r)
            && self.valid_rates()
            && self.valid_forts()
            && self.valid_training()
    }
    fn valid_plots(&self, r: &Rules) -> bool {
        let rows = [
            B::HIVE,
            B::NEST,
            B::SPIKE,
            B::POOL,
            B::TOTEM,
            B::PIT,
            B::FLESH,
            B::BONE,
            B::SOUL,
            B::DEPOT,
            B::STITCH,
            B::HOUND,
            B::FORBIDDEN,
        ];
        self.plots.len() == rows.len()
            && rows.iter().all(|&k| {
                self.plot(k).is_some_and(|p| {
                    goods(p.goods)
                        && (0.0..=128.).contains(&p.alarm)
                        && (k == B::HIVE || p.goods[0] > 0)
                        && r.buildings[k].seconds > 0.
                        && (!nest(k) || r.buildings[k].zone > 0.)
                })
            })
            && r.levels.iter().all(|l| (0.1..=10.).contains(&l.v))
            && r.levels.windows(2).all(|w| w[0].v < w[1].v)
    }
    fn valid_rates(&self) -> bool {
        let n = &self.nests;
        let t = &self.troops;
        [self.start, self.store, self.cap, self.produce, t.cost].into_iter().all(goods)
            && t.cost.iter().all(|&n| n > 0)
            && (0..=10000).contains(&self.flesh)
            && self.start.iter().zip(self.cap).all(|(&n, c)| n <= c)
            && self.rate.iter().all(|n| (1..=1000).contains(n))
            && self.rounds.iter().all(|n| (1..=t.max).contains(n))
            && self.think.iter().all(|v| (0.1..=60.).contains(v))
            && [
                self.hp,
                self.main_share,
                self.retention,
                n.near,
                n.room_pull,
                self.rot.heal,
                self.rot.decay,
                self.totem.2,
                t.fat,
                t.runner,
            ]
            .iter()
            .all(|x| (0.0..=1.).contains(x))
            && self.hp > 0.
            && t.fat * t.pool_mul + t.runner <= 1.
            && self.weights.iter().all(|n| (0.0..=10.).contains(n))
    }
    fn valid_forts(&self) -> bool {
        let n = &self.nests;
        let a = &self.raise;
        n.start < n.max
            && n.max <= 16
            && n.guards.len() <= 80
            && n.guards.iter().all(|k| matches!(*k, UnitKind::RUNNER | UnitKind::WALKER | UnitKind::FATTY))
            && [n.scouted, n.tries].iter().all(|k| (1..=5000).contains(k))
            && [n.guard_r, a.spike_r, a.pool_r, a.reach].iter().all(|p| p[0] > 0. && p[0] <= p[1] && p[1] <= 128.)
            && !self.court.is_empty()
            && self.court.len() <= 40
            && self.court.iter().all(|n| (1.0..=128.).contains(n))
    }
    fn valid_training(&self) -> bool {
        let n = &self.nests;
        let a = &self.raise;
        let t = &self.troops;
        [
            n.edge,
            n.spacing,
            n.camp_gap,
            n.clearing,
            a.threat_r,
            a.cc_gap,
            a.site_gap,
            a.camp_gap,
            t.rally_r,
            t.wait,
            t.spread,
            t.pool_mul,
            t.guard_per,
            t.defend_r,
            t.defend_gap,
            t.pool_margin,
            self.pit.0,
            self.totem.0,
            self.totem.1,
            self.scout,
            self.rot.grow,
            self.rot.recede,
            self.door,
        ]
        .iter()
        .all(|x| (0.01..=256.).contains(x))
            && (1..=60).contains(&self.rot.tick)
            && (1..=3600).contains(&self.intel)
            && (1..=600).contains(&self.open)
            && [t.max, t.guard_max, a.spikes, a.pools, a.tries, a.rings].iter().all(|k| (1..=64).contains(k))
            && (1..=t.max).contains(&t.group)
            && self.stacks.iter().all(|n| (1..=20).contains(n))
            && [t.keep, t.surge, self.pit.1, t.feed_house, t.feed_pop].iter().all(|n| (0..=10000).contains(n))
            && (1..=3600).contains(&t.defend_t)
            && a.threat_t <= 3600
            && a.calm <= 3600
            && a.pool_wave <= 1000
    }
}
