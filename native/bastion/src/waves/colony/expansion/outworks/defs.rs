//! The numbers of the outworks as the row core:outworks. What each gun, wall and works is worth is in its own row.
use super::super::super::{defs::goods, tables::ensure};
use super::*;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Defences {
    pub wall: Walls,
    pub guns: Guns,
    /// What a rich camp adds, one of each, in this order.
    pub extras: Vec<Building>,
    /// Metres round a salvage yard within which it takes the bones of what the pits eat.
    pub salvage: f32,
    pub marshal: Marshal,
    /// Seconds between two parties through the portal.
    pub portal: u32,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Walls {
    /// Metres from the middle of a nest to its wall, on open ground and along water, cliffs and woods.
    pub court: Vec<i32>,
    pub bank: Vec<i32>,
    /// Depth and half the width of the yard before the front gate.
    pub apron: i32,
    pub bastion: i32,
    /// A wall without a court: lengths on either side of its gate, metres before the nest, places tried at once.
    pub wing: [i32; 5],
    pub distance: Vec<i32>,
    pub tries: usize,
    /// Seconds between two looks, and before a breach is filled again.
    pub retry: u32,
    pub rebuild: u32,
    /// Metres that the dead step aside for it.
    pub aside: f32,
    /// Flesh kept back for the yard on top of what every other length leaves.
    pub reserve: i32,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Guns {
    pub max: [usize; 5],
    /// More of them while the stores run over.
    pub extra: usize,
    pub stock: [i32; 5],
    pub clearance: f32,
    /// A nest has enough once this many stand within so many metres of it.
    pub shield: usize,
    pub remote: f32,
    pub offset: f32,
    /// Every so many looks a gun goes to a nest instead of the wall.
    pub spread: u32,
    /// From this many on some cover the rear.
    pub fallback: usize,
    pub flanks: Vec<f32>,
}
/// Whoever leads the errands. One at a time.
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Marshal {
    pub at: Building,
    pub unit: UnitKind,
    pub price: Goods,
    pub seconds: u32,
}
impl Defences {
    /// Names the first number out of range or the first row that points nowhere.
    pub fn tables(&self, r: &Rules) -> Result<(), String> {
        let fits = |k: Building, size| r.buildings[k].dims(false) == size;
        ensure(fits(B::RAMPART, (1, 1)) && fits(B::MAW, (3, 1)), || "尸潮城墙应占 1 格，城门应占 3 × 1 格".into())?;
        self.walls()?;
        self.batteries(r)?;
        for &k in &self.extras {
            let held = r.colony.camp(k).is_some_and(|p| p.expansion);
            ensure(held && !k.wall(), || format!("扩建名单的建筑无效 {}", r.site_key(k)))?;
        }
        let m = &self.marshal;
        let sound = r.colony.camp(m.at).is_some() && goods(m.price) && (1..=600).contains(&m.seconds);
        ensure(sound && r.legion.kin(m.unit).is_some(), || "督军的建筑、价格、时间或兵种无效".into())?;
        let sound = (1..=3600).contains(&self.portal) && (1.0..=64.).contains(&self.salvage);
        ensure(sound, || "传送或回收的参数无效".into())
    }
    fn walls(&self) -> Result<(), String> {
        let w = &self.wall;
        let near = |v: &[i32]| !v.is_empty() && v.len() <= 16 && v.iter().all(|n| (1..=24).contains(n));
        let sound = [&w.court[..], &w.bank, &w.distance, &w.wing].into_iter().all(near)
            && [w.apron, w.bastion].iter().all(|n| (3..=12).contains(n))
            && (1..=64).contains(&w.tries)
            && [w.retry, w.rebuild].iter().all(|t| (1..=3600).contains(t))
            && (0.1..=8.).contains(&w.aside)
            && (0..=10000).contains(&w.reserve);
        ensure(sound, || "尸潮城墙的参数无效".into())
    }
    fn batteries(&self, r: &Rules) -> Result<(), String> {
        let g = &self.guns;
        let sound = g.max.iter().chain([&g.extra, &g.shield, &g.fallback]).all(|n| *n <= 64)
            && g.stock.iter().all(|n| (0..=10000).contains(n))
            && [g.clearance, g.remote, g.offset].iter().all(|v| (0.0..=64.).contains(v))
            && (1..=60).contains(&g.spread)
            && (1..=16).contains(&g.flanks.len())
            && g.flanks.iter().all(|v| v.abs() <= 24.);
        ensure(sound, || "尸潮防御塔的数量、储备或位置无效".into())?;
        let shot = |d: &Spec| (0.0..=1.).contains(&d.spare) && (0.0..=60.).contains(&d.bind);
        let fault = r.keys.buildings.iter().zip(r.buildings.iter()).find(|(_, d)| !shot(d));
        ensure(fault.is_none(), || format!("炮塔的溅射或束缚无效 {}", fault.unwrap().0))
    }
}
