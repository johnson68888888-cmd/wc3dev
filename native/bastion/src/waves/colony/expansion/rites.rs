//! The disciplines of the camp and its four roads to a boss, as rows of core:rites, and what a colony has learnt.
use super::super::defs::goods;
use super::super::tables::ensure;
use super::*;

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
}
impl Rites {
    /// The road that ends in this temple.
    pub fn branch_of(&self, temple: Building) -> Option<usize> {
        self.branches.iter().position(|b| b.temple == temple)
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
            ensure(opens, || format!("首领建筑的仪式不符 {}", r.site_key(b.temple)))?;
        }
        let sound = (1..=3600).contains(&self.cooldown)
            && (0.0..=10.).contains(&self.rebirth)
            && (1.0..=10.).contains(&self.max_tax);
        ensure(sound, || "首领重育的冷却或涨价无效".into())
    }
}
/// What a colony knows. A lost laboratory takes nothing of it away.
#[derive(Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct Learning {
    pub known: Vec<Discipline>,
}
impl Learning {
    pub fn knows(&self, k: Discipline) -> bool {
        self.known.contains(&k)
    }
    /// The road the camp has chosen.
    pub fn branch<'a>(&self, r: &'a Rules) -> &'a Branch {
        &r.rites.branches[0]
    }
    /// Whether a boss grows in one of the temples.
    pub fn nursing(&self) -> bool {
        false
    }
    pub(super) fn valid(&self) -> bool {
        self.known.iter().enumerate().all(|(i, k)| !self.known[..i].contains(k))
    }
    /// A building of the colony has fallen, whatever was under way in it is lost.
    pub(in crate::waves::colony) fn lost(&mut self, _site: &Site) {}
}
impl Growth<'_> {
    /// The next building on the road to a boss.
    pub(super) fn rites_site(&self) -> Option<Action> {
        None
    }
}
impl Sim {
    pub(super) fn rites_step(&mut self, _r: &Rules, _id: SeatId, _c: &mut Colony) {}
    pub(super) fn rites_orders(&mut self, _r: &Rules, _i: usize) {}
}
