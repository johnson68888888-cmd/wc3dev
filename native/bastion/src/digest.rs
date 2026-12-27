//! A reproducible trace of rule values, independent of JSON spelling and presentation.
//! Structs feed their values in declared order. Map *keys* are rule values and are included.
//! Use explicit, fixed-width little-endian bytes so the OS and Rust's random hash seed are irrelevant.
use crate::model::{SeatId, State};
use serde::{Serialize, ser::*};
const OFFSET: u64 = 0xcbf29ce484222325;
/// Test the original five traces with the same sequence of rule values. This is not a save codec.
/// Old camps and wave units both contributed one non-friendly byte. All new rules enter full().
pub(crate) fn rules(s: &State) -> u64 {
    let mut h = Digest(OFFSET, Some(s.acting));
    let a = &s.seats[s.acting];
    macro_rules! feed {($($f:expr),+)=>{$($f.serialize(&mut h).unwrap();)+}}
    feed!(
        s.wilderness,
        s.tactics,
        a.frontier,
        s.camps,
        a.eyes,
        s.trip,
        a.kit,
        s.war,
        s.land,
        a.tech,
        s.step,
        s.rng,
        s.next_id,
        s.difficulty,
        a.gold,
        a.wood,
        a.kills,
        a.deaths,
        a.leader,
        s.wave,
        s.units,
        s.sites,
        s.shots,
        s.end,
        s.trees,
        s.heavy,
        s.trial,
        s.matchup,
        a.hero
    );
    h.0
}
pub(crate) fn full(s: &State) -> u64 {
    let mut h = Digest(OFFSET, None);
    s.serialize(&mut h).unwrap();
    h.0
}
struct Digest(u64, Option<SeatId>);
struct Fields<'a> {
    hash: &'a mut Digest,
    unit: bool,
}
type Check<T = ()> = Result<T, serde::de::value::Error>;
impl Digest {
    fn put(&mut self, bytes: &[u8]) {
        for b in bytes {
            self.0 = (self.0 ^ *b as u64).wrapping_mul(0x100000001b3)
        }
    }
}
macro_rules! numbers{
 ($($name:ident : $value:ty),*)=>{$(
 fn $name(self,n:$value)->Check {self.put(&n.to_le_bytes());Ok(())}
 )*}
}
impl<'a> Serializer for &'a mut Digest {
    type Ok = ();
    type Error = serde::de::value::Error;
    type SerializeSeq = Self;
    type SerializeTuple = Self;
    type SerializeTupleStruct = Self;
    type SerializeTupleVariant = Self;
    type SerializeMap = Self;
    type SerializeStruct = Fields<'a>;
    type SerializeStructVariant = Fields<'a>;
    fn is_human_readable(&self) -> bool {
        false
    }
    numbers!(serialize_u8:u8,serialize_u16:u16,serialize_u32:u32,serialize_u64:u64,serialize_i8:i8,serialize_i16:i16,
 serialize_i32:i32,serialize_i64:i64,serialize_f32:f32,serialize_f64:f64);
    fn serialize_bool(self, v: bool) -> Check {
        self.serialize_u8(v.into())
    }
    fn serialize_char(self, v: char) -> Check {
        self.serialize_u32(v as u32)
    }
    fn serialize_str(self, v: &str) -> Check {
        self.serialize_bytes(v.as_bytes())
    }
    fn serialize_bytes(self, v: &[u8]) -> Check {
        self.serialize_u64(v.len() as u64)?;
        self.put(v);
        Ok(())
    }
    fn serialize_none(self) -> Check {
        self.serialize_u8(0)
    }
    fn serialize_some<T: Serialize + ?Sized>(self, v: &T) -> Check {
        self.serialize_u8(1)?;
        v.serialize(self)
    }
    fn serialize_unit(self) -> Check {
        Ok(())
    }
    fn serialize_unit_struct(self, _: &'static str) -> Check {
        Ok(())
    }
    fn serialize_unit_variant(self, _: &'static str, n: u32, _: &'static str) -> Check {
        self.serialize_u32(n)
    }
    fn serialize_newtype_struct<T: Serialize + ?Sized>(self, _: &'static str, v: &T) -> Check {
        v.serialize(self)
    }
    fn serialize_newtype_variant<T: Serialize + ?Sized>(
        self,
        _: &'static str,
        n: u32,
        _: &'static str,
        v: &T,
    ) -> Check {
        self.serialize_u32(n)?;
        v.serialize(self)
    }
    fn serialize_seq(self, n: Option<usize>) -> Check<Self> {
        self.serialize_u64(n.unwrap() as u64)?;
        Ok(self)
    }
    fn serialize_map(self, n: Option<usize>) -> Check<Self> {
        self.serialize_seq(n)
    }
    fn serialize_tuple(self, _: usize) -> Check<Self> {
        Ok(self)
    }
    fn serialize_tuple_struct(self, _: &'static str, _: usize) -> Check<Self> {
        Ok(self)
    }
    fn serialize_tuple_variant(self, _: &'static str, n: u32, _: &'static str, _: usize) -> Check<Self> {
        self.serialize_u32(n)?;
        Ok(self)
    }
    fn serialize_struct(self, name: &'static str, _: usize) -> Check<Self::SerializeStruct> {
        Ok(Fields { hash: self, unit: name == "Body" })
    }
    fn serialize_struct_variant(
        self,
        _: &'static str,
        n: u32,
        _: &'static str,
        _: usize,
    ) -> Check<Self::SerializeStructVariant> {
        self.serialize_u32(n)?;
        Ok(Fields { hash: self, unit: false })
    }
}
macro_rules! values{
 ($trait:ident,$($name:ident),+)=>{impl $trait for &mut Digest{
 type Ok=();
 type Error=serde::de::value::Error;
 $(fn $name<T:Serialize+?Sized>(&mut self,v:&T)->Check {v.serialize(&mut **self)})+
 fn end(self)->Check{Ok(())}
 }}
}
values!(SerializeSeq, serialize_element);
values!(SerializeTuple, serialize_element);
values!(SerializeTupleStruct, serialize_field);
values!(SerializeTupleVariant, serialize_field);
values!(SerializeMap, serialize_key, serialize_value);
macro_rules! record {
    ($trait:ident) => {
        impl $trait for Fields<'_> {
            type Ok = ();
            type Error = serde::de::value::Error;
            fn serialize_field<T: Serialize + ?Sized>(&mut self, k: &'static str, v: &T) -> Check {
                if matches!(
                    k,
                    "cues"
                        | "cue"
                        | "cue_id"
                        | "revision"
                        | "log"
                        | "lift"
                        | "phase"
                        | "prev"
                        | "old_yaw"
                        | "selected"
                        | "platoon"
                        | "inspect"
                ) {
                    return Ok(());
                }
                if let Some(viewer) = self.hash.1 {
                    if k == "credit" {
                        return Ok(());
                    }
                    if k == "seat" {
                        if self.unit {
                            let actor = serde_json::to_value(v).unwrap();
                            self.hash.put(&[u8::from(actor != viewer.0)]);
                        }
                        return Ok(());
                    }
                }
                v.serialize(&mut *self.hash)
            }
            fn end(self) -> Check {
                Ok(())
            }
        }
    };
}
record!(SerializeStruct);
record!(SerializeStructVariant);

#[test]
fn spelling_is_not_part_of_the_trace() {
    #[derive(Serialize)]
    struct Original {
        step: u32,
        wood: i32,
    }
    #[derive(Serialize)]
    struct Renamed {
        tick: u32,
        timber: i32,
    }
    let mut a = Digest(1, None);
    let mut b = Digest(1, None);
    Original { step: 8, wood: 57 }.serialize(&mut a).unwrap();
    Renamed { tick: 8, timber: 57 }.serialize(&mut b).unwrap();
    assert_eq!(a.0, b.0)
}
