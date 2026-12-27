//! The carried belt and equipment persist through death. Only the simulation can spend gold and items.
pub mod defs;
mod ground;
mod practice;
mod rolling;
mod supplies;
pub use ground::source;
mod gearstats;
mod pack;
pub use pack::Action;
mod cache;
mod display;
mod fitting;
mod forge;
mod promote;
use crate::{game::Sim, model::*};
pub use cache::Modifiers;
use defs::Cost;
use defs::Stores;
use serde::{Deserialize, Serialize};
type ResultText = Result<(), &'static str>;
const SHOP: Building = Building::SHOP;
#[derive(Default, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct Kit {
    pub sample: bool,
    pub slots: [Option<Gear>; 12],
    pub level: [usize; 6],
    pub mats: Cost,
    pub pending: u32,
    pub serial: u32,
    pub revision: u32,
    pub dry: usize,
    pub orange: bool,
    pub wish: Option<usize>,
    pub auto: Option<usize>,
    pub dice: Dice,
    pub drops: Vec<Drop>,
    pub offers: Vec<Offer>,
    #[serde(skip)]
    pub mods: Modifiers,
    pub belt: [Option<Stack>; 3],
    pub ready: [u32; 3],
    pub haste: u32,
    pub double: u32,
}
#[derive(Clone, Copy, Serialize, Deserialize)]
pub struct Stack {
    pub item: usize,
    pub count: u8,
}
impl Kit {
    pub fn touch(&mut self) {
        self.revision = self.revision.wrapping_add(1)
    }
    pub fn valid(&self, r: &Rules) -> bool {
        self.valid_bag(&r.stores)
            && self
                .belt
                .iter()
                .flatten()
                .all(|s| s.item < r.stores.items.len() && s.count > 0 && s.count <= r.stores.items[s.item].stack)
            && self.ready.iter().all(|v| *v < 200_000_000)
            && self.haste < 200_000_000
            && self.double < 200_000_000
    }
}
impl State {
    pub fn trading(&self, r: &Rules) -> bool {
        if self.seats[self.acting].leader.id == 0 {
            return false;
        }
        let p = self.seats[self.acting].leader.p;
        self.sites.iter().any(|b| {
            if b.seat != self.acting || b.k != SHOP || !b.ready() {
                return false;
            }
            let (w, d) = r.buildings[b.k].dims(b.vertical);
            let dx = ((b.p.0 - p.0).abs() - w as f32 * 0.5).max(0.);
            let dz = ((b.p.1 - p.1).abs() - d as f32 * 0.5).max(0.);
            dx * dx + dz * dz <= r.stores.radius.powi(2)
        })
    }
}
const BLUE: usize = 2;
const PURPLE: usize = 3;
const ORANGE: usize = 4;
const WORN: usize = 6;
#[derive(Clone, Default, Serialize, Deserialize)]
pub struct Gear {
    pub base: usize,
    pub q: usize,
    pub lv: u8,
    pub aff: Vec<Affix>,
    pub skill: Option<Affix>,
    pub leg: Option<usize>,
    pub set: Option<(usize, usize)>,
    pub grow: Option<u32>,
    pub keep: bool,
    pub ink: Option<(usize, [Affix; 3])>,
    pub holes: Vec<Option<usize>>,
}
#[derive(Copy, Clone, Default, Serialize, Deserialize)]
pub struct Affix {
    pub k: usize,
    pub v: f32,
    pub t: u8,
}
#[derive(Clone, Serialize, Deserialize)]
pub struct Offer {
    pub id: u32,
    pub keys: [usize; 3],
    pub seed: Dice,
    pub lv: u8,
    pub p: P,
    pub wish: Option<usize>,
}
#[derive(Clone, Serialize, Deserialize)]
pub struct Drop {
    pub id: u32,
    pub p: P,
    pub step: u32,
    pub lock: bool,
    pub gear: Gear,
}
#[derive(Clone, Copy, Serialize, Deserialize)]
pub struct Dice(u32);
impl Default for Dice {
    fn default() -> Self {
        Self(0xb529_7a4d)
    }
}
impl Dice {
    fn unit(&mut self) -> f32 {
        let mut x = self.0;
        x ^= x << 13;
        x ^= x >> 17;
        x ^= x << 5;
        self.0 = x;
        (x >> 8) as f32 / 16777216.
    }
    fn index(&mut self, n: usize) -> usize {
        (self.unit() * n as f32) as usize
    }
    fn pick<T: Copy>(&mut self, v: &[T]) -> T {
        v[self.index(v.len())]
    }
}
impl Gear {
    pub fn slot(&self, d: &Stores) -> usize {
        d.bases[self.base].slot
    }
    fn sockets(&self, d: &Stores) -> usize {
        let big = matches!(self.slot(d), 0 | 3);
        usize::from(self.q == ORANGE) + usize::from(self.q >= PURPLE && big)
    }
    fn spared(&self) -> bool {
        self.keep || self.set.is_some() || self.grow.is_some() || self.leg.is_some() || self.ink.is_some()
    }
    fn value(&self, d: &Stores) -> i32 {
        (d.quality[self.q].sell * (d.loot.sell_lv_base + d.loot.sell_lv_step * self.lv as f32)).round() as i32
    }
    fn effective(&self, d: &Stores, kit: &Kit) -> usize {
        kit.level[self.slot(d)].min(d.upgrade.caps[self.q])
    }
}
impl Sim {
    pub fn reset_gear(&mut self, r: &Rules) {
        self.s.refresh_gear(r);
        self.recalculate(r, false);
    }
}
