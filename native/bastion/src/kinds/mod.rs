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

       pub(crate) const fn index(self)->usize {self.0}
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
kind!(UnitKind,
 units,
[
"core:ranger-unit",
"core:guardsman",
"core:sniper",
"core:firebearer",
"core:mortar",
"core:priest",
"core:ranger",
"core:iron-guard",
"core:blademaster",
"core:frost-knight",
"core:walker-a",
"core:walker-b",
"core:runner",
"core:fatty",
"core:plague-king",
"core:ghoul",
"core:spitter",
"core:elite",
"core:champion",
"core:K24",
"core:N01",
"core:V12",
"core:M33",
"core:R01",
"core:hammer-guard",
"core:visitor-chief0",
"core:visitor-chief1",
"core:visitor-chief2",
"core:visitor-wolf",
"core:visitor-bear",
"core:visitor-ogre",
"core:visitor-stone-warden",
"core:visitor-tomb-oak",
"core:visitor-tusk-boar",
"core:visitor-web-spider",
"core:visitor-iron-stag-beetle",
"core:visitor-caldera",
"core:visitor-crown-stag",
"core:visitor-QE",
"core:visitor-PB",
"core:visitor-HB",
"core:visitor-C2",
"core:visitor-T1",
"core:visitor-JA",
"core:visitor-J2",
"core:visitor-U01",
"core:visitor-U03",
"core:visitor-U06",
"core:visitor-U02",
"core:visitor-U05",
"core:visitor-U04",
"core:visitor-U07",
"core:visitor-U08",
"core:visitor-arc-F1",
"core:visitor-arc-E02R",
"core:visitor-arc-U03",
"core:visitor-arc-U02",
"core:visitor-arc-E01S",
"core:visitor-arc-U01",
"core:visitor-arc-E03R",
"core:visitor-arc-U05",
"core:visitor-arc-E05R",
"core:visitor-arc-E04R",
"core:visitor-arc-U04",
"core:visitor-arc-U06",
"core:hire-hammer-guard",
"core:hire-dwarf-gunner",
"core:hire-dwarf-mortar",
"core:hire-woodland-pikeman",
"core:hire-net-hunter",
"core:hire-ivory-priestess",
"core:hire-tide-priest",
"core:hire-ray-hunter",
"core:hire-scarlet-veil",
"core:hire-reef-pincer",
"core:hire-steel-guard",
"core:hire-sky-falcon",
"core:hire-storm-wolf",
"core:hire-sky-mender",
"core:hire-rift-scorpion",
"core:hire-flame-adept",
"core:hire-storm-adept",
"core:hire-frost-adept",
"core:hire-star-archer",
"core:hire-rune-guard",
"core:hire-dawn-sister",
"core:hire-colossus",
"core:hire-caldera",
"core:hire-tomb-oak",
"core:hire-crown-stag",
"core:hire-drowned-guard",
"core:hire-abyss-empress",
"core:hire-sky-arbiter",
"core:hire-mountain-titan",
"core:hire-star-drake",
"core:hire-sky-emperor",
"core:hire-pyre-magister",
"core:hire-frost-saint",
"core:hire-star-archon",
"core:hire-thunder-arbiter",
"core:hire-time-weaver",
"core:hire-arcane-lord",
"core:S02",
"core:S04",
"core:N02",
"core:V13",
"core:blood-guard",
"core:blood-warlock",
"core:blood-headsman",
"core:blood-coffin"
],
{
RANGER:"core:ranger-unit",
GUARD:"core:guardsman",
SNIPER:"core:sniper",
FIREBEARER:"core:firebearer",
MORTAR:"core:mortar",
PRIEST:"core:priest",
SCOUT:"core:ranger",
IRON_GUARD:"core:iron-guard",
BLADEMASTER:"core:blademaster",
FROST_KNIGHT:"core:frost-knight",
WALKER:"core:walker-a",
WALKER_B:"core:walker-b",
RUNNER:"core:runner",
FATTY:"core:fatty",
KING:"core:plague-king",
GHOUL:"core:ghoul",
SPITTER:"core:spitter",
ELITE:"core:elite",
CHAMPION:"core:champion",
OSSUARY:"core:K24",
SUNDER:"core:N01",
WHITE_NIGHT:"core:V12",
JAWS:"core:M33",
COLOSSUS:"core:R01",
GOD:"core:N02",
ANCESTOR:"core:V13",
COFFIN:"core:blood-coffin",
HAMMER:"core:hammer-guard",
STITCHED:"core:S02",
HOUND:"core:S04"
});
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
"core:T03"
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
FORBIDDEN:"core:T03"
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
}
impl UnitKind {
    pub(crate) const fn at(i: usize) -> Self {
        Self(i)
    }
    pub const fn named(s: &str) -> Self {
        Self(slot(Self::BASE, s))
    }
    /// The dwarf whose shot is a bullet, as the sniper's is.
    pub const GUNNER: Self = Self::named("core:hire-dwarf-gunner");
    pub const HEROES: [Self; 4] = [Self::SCOUT, Self::IRON_GUARD, Self::BLADEMASTER, Self::FROST_KNIGHT];
    /// The five calamities, then the two forms that the second and the third of them wake into.
    pub const LORDS: [Self; 7] =
        [Self::OSSUARY, Self::SUNDER, Self::WHITE_NIGHT, Self::JAWS, Self::COLOSSUS, Self::GOD, Self::ANCESTOR];
    pub const SOLDIERS: [Self; 6] =
        [Self::RANGER, Self::GUARD, Self::SNIPER, Self::FIREBEARER, Self::MORTAR, Self::PRIEST];
    pub const WALKERS: [Self; 2] = [Self::WALKER, Self::WALKER_B];
    pub fn hero_slot(self) -> usize {
        Self::HEROES.iter().position(|&k| k == self).expect("not a hero")
    }
}
