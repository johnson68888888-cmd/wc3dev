//! Runtime handles index canonical rows. Persistence uses scoped stable keys including the source name.
//! The rule digest uses canonical slot order. Disk row order never changes a handle.
mod codec;
pub mod fixed;
mod impact;
pub mod roster;
mod status;
pub use codec::{Keys, Source};
mod table;
pub use impact::{Projectile, Skill};
use serde::{Deserialize, Deserializer, Serialize, Serializer};
pub use table::Table;

const fn slot(keys: &[&str], key: &str) -> usize {
    let mut i = 0;
    while i < keys.len() {
        if keys[i].len() == key.len() {
            let mut j = 0;
            while j < key.len() && keys[i].as_bytes()[j] == key.as_bytes()[j] {
                j += 1
            }
            if j == key.len() {
                return i;
            }
        }
        i += 1
    }
    panic!("unknown built-in key")
}
macro_rules! kind{
 ($kind:ident,$group:ident,[$($key:literal),*],{$($id:ident:$name:literal),*})=>{
    #[derive(Clone,Copy,Default,Debug,Eq,Hash,Ord,PartialEq,PartialOrd)]
    pub struct $kind(usize);
    impl $kind {
       pub const BASE:&'static [&'static str]=&[$($key),*];
       $(pub const $id: Self=Self(slot(Self::BASE,$name));)*

       #[inline] pub(crate) const fn index(self)->usize {self.0}
    }
    impl Serialize for $kind{
        fn serialize<S:Serializer>(&self,out:S)->Result<S::Ok,S::Error>{
            codec::encode(out,self.0,|k|&k.$group)
        }
    }
    impl<'de> Deserialize<'de> for $kind{
        fn deserialize<D:Deserializer<'de>>(d:D)->Result<Self,D::Error>{
            codec::decode(d,|k|&k.$group).map(Self)
        }
    }
 };
}
mod units;
pub use units::UnitKind;
kind!(Building,
 buildings,
[
"core:cc",
"core:house",
"core:saw",
"core:barracks",
"core:tower",
"core:wall",
"core:swall",
"core:ballista",
"core:catapult",
"core:warehouse",
"core:altar",
"core:dock",
"core:well",
"core:brazier",
"core:frost",
"core:shop",
"core:gate",
"core:mercenaryCamp",
"core:lordAltar",
"core:hive",
"core:nest",
"core:spike",
"core:pool",
"core:pit",
"core:totem",
"core:R01",
"core:R02",
"core:R03",
"core:R04",
"core:S01",
"core:S03",
"core:arcane-well",
"core:frost-obelisk",
"core:storm-obelisk",
"core:ember-obelisk",
"core:arcane-lance",
"core:arcane-barrier",
"core:doom-obelisk",
"core:steam-plant",
"core:storm-reactor",
"core:repair-station",
"core:overloader",
"core:shock-pylon",
"core:aegis-spire",
"core:mech-cannon",
"core:storm-gun",
"core:sabot-gun",
"core:rocket-rack",
"core:thunder-spire",
"core:chain-spire",
"core:rail-lance",
"core:rain-battery",
"core:siege-launcher",
"core:dragon-wrath",
"core:calamityCitadel",
"core:calamityAbyss",
"core:calamityCourt",
"core:calamityWarren",
"core:calamityFurnace",
"core:T03",
"core:S05",
"core:B01",
"core:B02",
"core:B03",
"core:B04",
"core:B05",
"core:B06",
"core:E01",
"core:E03",
"core:E05",
"core:F01",
"core:F03",
"core:F05",
"core:F07",
"core:R05",
"core:R06",
"core:T01",
"core:T02",
"core:T04",
"core:T05",
"core:D01",
"core:D02",
"core:D03",
"core:D04",
"core:D05"
],
{
CC:"core:cc",
HOUSE:"core:house",
MILL:"core:saw",
BARRACKS:"core:barracks",
TOWER:"core:tower",
WOOD:"core:wall",
STONE:"core:swall",
BALLISTA:"core:ballista",
CATAPULT:"core:catapult",
WAREHOUSE:"core:warehouse",
HERO_ALTAR:"core:altar",
DOCK:"core:dock",
WELL:"core:well",
BRAZIER:"core:brazier",
FROST:"core:frost",
SHOP:"core:shop",
GATE:"core:gate",
LODGE:"core:mercenaryCamp",
LORD_ALTAR:"core:lordAltar",
HIVE:"core:hive",
NEST:"core:nest",
SPIKE:"core:spike",
POOL:"core:pool",
PIT:"core:pit",
TOTEM:"core:totem",
FLESH:"core:R01",
BONE:"core:R02",
SOUL:"core:R03",
DEPOT:"core:R04",
STITCH:"core:S01",
HOUND:"core:S03",
FORBIDDEN:"core:T03",
SALVAGE:"core:R05",
HEART:"core:R06",
ROSTRUM:"core:T04",
PORTAL:"core:T05",
RAMPART:"core:D01",
MAW:"core:D02",
SPEWER:"core:D03",
BINDER:"core:D04",
HURLER:"core:D05"
});
kind!(DamageKind,
 attacks,
[
"core:normal",
"core:pierce",
"core:siege",
"core:magic",
"core:chaos"
],
{
NORMAL:"core:normal",
PIERCE:"core:pierce",
SIEGE:"core:siege",
MAGIC:"core:magic",
CHAOS:"core:chaos"
});
kind!(ArmorKind,
 armor,
[
"core:light",
"core:medium",
"core:heavy",
"core:fort",
"core:hero"
],
{
LIGHT:"core:light",
MEDIUM:"core:medium",
HEAVY:"core:heavy",
FORT:"core:fort",
HERO:"core:hero"
});
impl DamageKind {
    pub const ALL: [Self; 5] = [Self::NORMAL, Self::PIERCE, Self::SIEGE, Self::MAGIC, Self::CHAOS];
}
impl ArmorKind {
    pub const ALL: [Self; 5] = [Self::LIGHT, Self::MEDIUM, Self::HEAVY, Self::FORT, Self::HERO];
}
impl Building {
    pub(crate) const fn at(i: usize) -> Self {
        Self(i)
    }
    /// A length of wall or a gate in one. Shots pass over it, and few make it their first mark.
    pub fn wall(self) -> bool {
        self.gate() || matches!(self, Self::WOOD | Self::STONE | Self::RAMPART)
    }
    /// Lets friends through.
    pub fn gate(self) -> bool {
        matches!(self, Self::GATE | Self::MAW)
    }
}
