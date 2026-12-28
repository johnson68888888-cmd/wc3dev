//! A reproducible trace of rule values, independent of JSON spelling and presentation.
//! Structs feed their values in declared order. Map *keys* are rule values and are included.
//! Use explicit, fixed-width little-endian bytes so the OS and Rust's random hash seed are irrelevant.
use crate::model::State;
use serde::{Serialize, ser::*};
const OFFSET: u64 = 0xcbf29ce484222325;
/// Presentation fields persist for restoring a frame. They contribute no rule bytes.
pub(crate) fn visual<T: Serialize, S: Serializer>(v: &T, out: S) -> Result<S::Ok, S::Error> {
    if out.is_human_readable() { v.serialize(out) } else { out.serialize_unit() }
}
/// Fields that say nothing at their first value are left out, so matches without them keep their digest.
pub(crate) fn none(v: &u32) -> bool {
    *v == 0
}
pub(crate) fn nought(v: &f32) -> bool {
    *v == 0.
}
pub(crate) fn full(s: &State) -> u64 {
    let mut h = Digest(OFFSET);
    s.serialize(&mut h).unwrap();
    h.0
}
struct Digest(u64);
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
impl Serializer for &mut Digest {
    type Ok = ();
    type Error = serde::de::value::Error;
    type SerializeSeq = Self;
    type SerializeTuple = Self;
    type SerializeTupleStruct = Self;
    type SerializeTupleVariant = Self;
    type SerializeMap = Self;
    type SerializeStruct = Self;
    type SerializeStructVariant = Self;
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
    fn serialize_struct(self, _: &'static str, _: usize) -> Check<Self::SerializeStruct> {
        Ok(self)
    }
    fn serialize_struct_variant(
        self,
        _: &'static str,
        n: u32,
        _: &'static str,
        _: usize,
    ) -> Check<Self::SerializeStructVariant> {
        self.serialize_u32(n)?;
        Ok(self)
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
        impl $trait for &mut Digest {
            type Ok = ();
            type Error = serde::de::value::Error;
            fn serialize_field<T: Serialize + ?Sized>(&mut self, _: &'static str, v: &T) -> Check {
                v.serialize(&mut **self)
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
    let mut a = Digest(1);
    let mut b = Digest(1);
    Original { step: 8, wood: 57 }.serialize(&mut a).unwrap();
    Renamed { tick: 8, timber: 57 }.serialize(&mut b).unwrap();
    assert_eq!(a.0, b.0)
}
