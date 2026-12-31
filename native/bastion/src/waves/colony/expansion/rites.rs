//! The disciplines of the camp and its four roads to a boss, as rows of core:rites. What a colony has learnt and has
//! under way is in learning, which road it takes in road, who stands by a boss in guard.
use super::super::defs::goods;
use super::super::tables::ensure;
use super::*;
mod guard;
mod learning;
mod road;
pub use learning::Learning;
pub(in crate::waves::colony) use learning::Task;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Discipline {
    Blood,
    Armour,
    Crown,
    Silk,
    Dragon,
    Chains,
}
use Discipline::*;
const KEYS: [Discipline; 6] = [Blood, Armour, Crown, Silk, Dragon, Chains];
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Study {
    pub kind: Discipline,
    pub name: String,
    /// Where it is learnt.
    pub lab: Building,
    /// What has to stand besides.
    pub need: Building,
    pub price: Goods,
    pub seconds: u32,
}
/// One road: a first discipline, the works it opens, the rite, and the temple where the boss grows.
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Branch {
    pub base: Discipline,
    pub support: Building,
    pub rite: Discipline,
    pub temple: Building,
    /// The works that train his guard, and the one the camp opens with.
    pub escort: Building,
    pub opening: Building,
    /// Metres beyond the doorway where he comes to stand if the ground is clear.
    pub apron: u32,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Rites {
    pub disciplines: [Study; 6],
    pub branches: [Branch; 4],
    /// Seconds after a boss has died before his road opens again.
    pub cooldown: u32,
    /// Added to his price for every death, as a share of it, and the most he may cost in all.
    pub rebirth: f32,
    pub max_tax: f32,
    /// Seconds between two looks at a doorway that was shut when he was ready.
    pub retry: f32,
    /// Metres he throws those who stand in his way out.
    pub shove: f32,
    /// The flesh raids and mutations leave alone once the camp knows a discipline.
    pub reserve: i32,
    /// Seconds the camp prefers the road it has just turned to, and how much that counts.
    pub commit: u32,
    pub pivot: f32,
    pub fear: Fear,
    pub guard: Guard,
}
/// How much each kind of defence speaks for the road that answers it.
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Fear {
    /// What is left of a hero or a crowd out of sight with every thought.
    pub memory: f32,
    pub gun: f32,
    pub wall: f32,
    /// A hero, and as many of his levels at most.
    pub hero: f32,
    /// A soldier of a crowd beyond the first `few`. A crowd stands within `density` metres.
    pub mass: f32,
    pub few: u32,
    pub density: f32,
    pub crowds: usize,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Guard {
    /// Seconds a boss waits for company, by difficulty, and with another boss about or a wave due within `rendezvous`.
    pub wait: [u32; 5],
    pub parade: u32,
    pub rendezvous: u32,
    /// Metres from which soldiers are called to his temple, and how many at most.
    pub reach: f32,
    pub most: usize,
    /// Metres round him within which soldiers join his march, and how many do by difficulty.
    pub radius: f32,
    pub march: [usize; 5],
}
impl Rites {
    /// The road that ends in this temple.
    pub fn branch_of(&self, temple: Building) -> Option<usize> {
        self.branches.iter().position(|b| b.temple == temple)
    }
    fn study(&self, k: Discipline) -> &Study {
        &self.disciplines[k as usize]
    }
    /// Names the first row that is missing or points nowhere.
    pub fn tables(&self, r: &Rules) -> Result<(), String> {
        for (d, k) in self.disciplines.iter().zip(KEYS) {
            ensure(d.kind == k, || format!("缺少研究 {k:?}"))?;
            let sound = goods(d.price) && d.price[0] > 0 && (1..=3600).contains(&d.seconds) && !d.name.is_empty();
            ensure(sound, || format!("研究的价格、时间或名称无效 {k:?}"))?;
            for n in [d.lab, d.need] {
                ensure(r.colony.camp(n).is_some(), || format!("研究 {k:?} 的建筑不在尸潮名单 {}", r.site_key(n)))?;
            }
        }
        for (i, b) in self.branches.iter().enumerate() {
            let twin = self.branches[..i].iter().any(|q| q.temple == b.temple || q.rite == b.rite);
            ensure(!twin && b.base != b.rite, || format!("首领路线重复 {}", r.site_key(b.temple)))?;
            for n in [b.support, b.escort, b.opening, b.temple] {
                let trains = r.colony.factories.iter().any(|f| f.at == n);
                ensure(trains, || format!("首领路线的建筑没有生产配方 {}", r.site_key(n)))?;
            }
            let opens = r.colony.camp(b.temple).is_some_and(|p| p.tech == [b.rite]);
            ensure(opens && b.apron <= 16, || format!("首领建筑的仪式不符 {}", r.site_key(b.temple)))?;
        }
        let sound = (1..=3600).contains(&self.cooldown)
            && (0.0..=10.).contains(&self.rebirth)
            && (1.0..=10.).contains(&self.max_tax);
        ensure(sound, || "首领重育的冷却或涨价无效".into())?;
        ensure(self.sound() && self.fear.sound() && self.guard.sound(), || "首领路线或护卫的数值无效".into())
    }
    fn sound(&self) -> bool {
        (DT..=60.).contains(&self.retry)
            && (0.1..=16.).contains(&self.shove)
            && (0..=10000).contains(&self.reserve)
            && self.commit <= 3600
            && (0.0..=100.).contains(&self.pivot)
    }
}
impl Fear {
    fn sound(&self) -> bool {
        (0.0..=1.).contains(&self.memory)
            && [self.gun, self.wall, self.hero, self.mass].iter().all(|v| (0.0..=100.).contains(v))
            && self.few <= 100
            && (0.1..=128.).contains(&self.density)
            && (1..=16).contains(&self.crowds)
    }
}
impl Guard {
    fn sound(&self) -> bool {
        self.wait.iter().chain([&self.parade, &self.rendezvous]).all(|t| (1..=600).contains(t))
            && [self.reach, self.radius].iter().all(|d| (1.0..=256.).contains(d))
            && self.march.iter().chain([&self.most]).all(|n| (1..=16).contains(n))
    }
}
