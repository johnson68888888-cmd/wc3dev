//! A catalog is bound only for the duration of an encode/decode, never for simulation.
//! Numeric handles remain private to draw packets, validated input and non-human-readable traces.
use super::{ArmorKind, Building, DamageKind, UnitKind};
use serde::{Deserialize, Deserializer, Serialize, Serializer};
use std::{cell::RefCell, sync::Arc};
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Source {
    pub key: String,
    pub version: String,
    pub hash: String,
}
#[derive(Debug)]
pub struct Keys {
    pub units: Vec<String>,
    pub buildings: Vec<String>,
    pub attacks: Vec<String>,
    pub armor: Vec<String>,
    pub sources: Vec<Source>,
    pub profile: Option<crate::Preset>,
    pub forms: Vec<String>,
    pub spells: Vec<String>,
    pub lands: Vec<String>,
    pub subjects: Vec<String>,
}
impl Default for Keys {
    fn default() -> Self {
        let owned = |keys: &[&str]| keys.iter().map(|s| (*s).to_owned()).collect();
        let qualified = |names: &str| names.split_whitespace().map(|s| format!("core:{s}")).collect();
        Self {
            forms: UnitKind::LORDS.into_iter().map(|k| UnitKind::BASE[k.index()].to_owned()).collect(),
            spells: qualified(super::fixed::SPELLS),
            subjects: qualified(super::fixed::SUBJECTS),
            lands: super::fixed::LANDS.iter().copied().chain([crate::world::CUSTOM]).map(str::to_owned).collect(),
            units: owned(UnitKind::BASE),
            buildings: owned(Building::BASE),
            attacks: owned(DamageKind::BASE),
            armor: owned(ArmorKind::BASE),
            sources: vec![],
            profile: None,
        }
    }
}
thread_local! {
 static CODEC:RefCell<Option<Arc<Keys>>>=const{RefCell::new(None)};
}
struct Scope(Option<Arc<Keys>>);
impl Drop for Scope {
    fn drop(&mut self) {
        CODEC.replace(self.0.take());
    }
}
impl Keys {
    pub fn using<T>(self: &Arc<Self>, f: impl FnOnce() -> T) -> T {
        let _scope = Scope(CODEC.replace(Some(Arc::clone(self))));
        f()
    }
}
pub fn encode<S: Serializer>(out: S, n: usize, group: fn(&Keys) -> &[String]) -> Result<S::Ok, S::Error> {
    if !out.is_human_readable() {
        return out.serialize_u64(n as u64);
    }
    CODEC.with_borrow(|active| {
        if let Some(keys) = active {
            let name = group(keys).get(n).ok_or_else(|| serde::ser::Error::custom("bad handle"))?;
            out.serialize_str(name)
        } else {
            out.serialize_u64(n as u64)
        }
    })
}
pub fn decode<'de, D: Deserializer<'de>>(d: D, group: fn(&Keys) -> &[String]) -> Result<usize, D::Error> {
    CODEC.with_borrow(|active| {
        if let Some(keys) = active {
            let key = String::deserialize(d)?;
            group(keys)
                .iter()
                .position(|name| name == &key)
                .ok_or_else(|| serde::de::Error::custom(format!("无效引用 {key}")))
        } else {
            usize::deserialize(d)
        }
    })
}
