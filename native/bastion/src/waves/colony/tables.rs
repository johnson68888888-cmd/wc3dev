//! What the horde camp can raise and train, one row each. The switch core:colony.expansion hides the rows that matches
//! before it did not know, and only `plot` asks about it.
use super::defs::goods;
use super::expansion::rites::Discipline;
use super::*;
use crate::kinds::roster::Plays;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Plot {
    pub site: Building,
    pub goods: Goods,
    pub alarm: f32,
    /// One of these disciplines is known.
    #[serde(default)]
    pub tech: Vec<Discipline>,
    /// One of these buildings stands. Those that all have to stand are in the row of the building itself.
    #[serde(default)]
    pub any: Vec<Building>,
    /// Trees give way under it and round its rim.
    #[serde(default)]
    pub fells: bool,
    /// Hidden while the switch is off.
    #[serde(default)]
    pub expansion: bool,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Recipe {
    pub at: Building,
    pub product: UnitKind,
    pub price: Goods,
    pub seconds: u32,
    /// How it fights, unless it has a book of its own moves in core:legion.
    #[serde(default)]
    pub attack: Option<super::legion::Technique>,
}
impl Plays for Recipe {
    fn kinds(&self) -> impl Iterator<Item = UnitKind> {
        std::iter::once(self.product)
    }
}
/// The rules call these by name.
const NAMED: [Building; 13] = [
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
type Check = Result<(), String>;
pub(super) fn ensure(sound: bool, fault: impl FnOnce() -> String) -> Check {
    if sound { Ok(()) } else { Err(fault()) }
}
impl Rules {
    pub(super) fn site_key(&self, k: Building) -> &str {
        &self.keys.buildings[k.index()]
    }
    /// The recipe of a works that takes orders to train. A temple serves its rite alone.
    pub(crate) fn workshop(&self, k: Building) -> Option<&Recipe> {
        self.colony.recipe(k).filter(|_| self.rites.branch_of(k).is_none())
    }
}
impl Industry {
    /// The row of a building that a colony may own in this match.
    pub fn plot(&self, k: Building) -> Option<&Plot> {
        self.camp(k).filter(|p| self.expansion || !p.expansion)
    }
    /// The row of any building of the camp, hidden ones too: no city may raise or repair one.
    pub fn camp(&self, k: Building) -> Option<&Plot> {
        self.plots.iter().find(|p| p.site == k)
    }
    pub fn recipe(&self, at: Building) -> Option<&Recipe> {
        self.plot(at)?;
        self.factories.iter().find(|f| f.at == at)
    }
    /// Whether some works of this match trains it.
    pub(super) fn trains(&self, k: UnitKind) -> bool {
        self.factories.of(k).is_some_and(|f| self.plot(f.at).is_some())
    }
    /// Names the first row that is missing, doubled or points nowhere.
    pub fn tables(&self, r: &Rules) -> Check {
        for k in NAMED {
            ensure(self.camp(k).is_some_and(|p| !p.expansion), || format!("缺少尸潮建筑 {}", r.site_key(k)))?;
        }
        for (i, p) in self.plots.iter().enumerate() {
            let key = r.site_key(p.site);
            ensure(self.plots[..i].iter().all(|q| q.site != p.site), || format!("尸潮建筑重复 {key}"))?;
            self.sound_plot(r, p)?;
        }
        for (i, f) in self.factories.iter().enumerate() {
            let twin = self.factories[..i].iter().any(|q| q.at == f.at || q.product == f.product);
            ensure(!twin, || format!("生产配方重复 {}", r.site_key(f.at)))?;
            self.sound_recipe(r, f)?;
        }
        Ok(())
    }
    fn sound_plot(&self, r: &Rules, p: &Plot) -> Check {
        let key = r.site_key(p.site);
        let d = &r.buildings[p.site];
        let paid = goods(p.goods) && (p.site == B::HIVE || p.goods[0] > 0);
        let sound = paid && (0.0..=128.).contains(&p.alarm) && d.seconds > 0. && (!nest(p.site) || d.zone > 0.);
        ensure(sound, || format!("造价、工期或警戒范围无效 {key}"))?;
        for &n in d.needs.iter().chain(&p.any) {
            let open = self.camp(n).is_some_and(|q| p.expansion || !q.expansion);
            ensure(open && n != p.site, || format!("{key} 的前置建筑无效 {}", r.site_key(n)))?;
        }
        Ok(())
    }
    fn sound_recipe(&self, r: &Rules, f: &Recipe) -> Check {
        let key = r.site_key(f.at);
        ensure(self.camp(f.at).is_some(), || format!("生产配方的建筑不在尸潮名单 {key}"))?;
        let sound = goods(f.price) && f.price[0] > 0 && (1..=600).contains(&f.seconds);
        ensure(sound, || format!("生产配方的价格或时间无效 {key}"))?;
        let fights = match &f.attack {
            Some(a) => r.legion.kin(f.product).is_none() && a.valid(r, f.product),
            None => r.legion.kin(f.product).is_some(),
        };
        ensure(fights, || format!("生产配方的兵种没有招式或招式无效 {}", r.keys.units[f.product.index()]))
    }
}
