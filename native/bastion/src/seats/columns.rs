//! A wave director and its route are independent of the eight town slots.
use super::*;
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Bearing {
    Random,
    North,
    East,
    South,
    West,
}
impl Bearing {
    pub fn side(self) -> Option<usize> {
        match self {
            Self::Random => None,
            Self::North => Some(0),
            Self::East => Some(1),
            Self::South => Some(2),
            Self::West => Some(3),
        }
    }
}
#[derive(Clone, Copy, Serialize, Deserialize, PartialEq, Debug)]
#[serde(deny_unknown_fields)]
pub struct Course {
    pub direction: Bearing,
    pub scale: f32,
    pub delay: u32,
}
impl Course {
    pub fn valid(self) -> bool {
        (0.01..=8.).contains(&self.scale) && self.delay <= 3600
    }
    fn standard(self) -> bool {
        self.direction == Bearing::Random && self.scale == 1. && self.delay == 0
    }
}
#[derive(Clone, Copy, Serialize, Deserialize, PartialEq, Debug)]
#[serde(deny_unknown_fields)]
pub struct Source {
    pub seat: SeatId,
    pub approach: Course,
}
/// The default single flag contributes exactly its presence and owner to the rule digest.
/// Non-default bearings, clocks and proportions contribute their complete values.
pub(super) fn sources<S: serde::Serializer>(v: &[Source], out: S) -> Result<S::Ok, S::Error> {
    if !out.is_human_readable() {
        match v {
            [] => return out.serialize_none(),
            [a] if a.approach.standard() => return out.serialize_some(&a.seat),
            _ => return (2u8, v).serialize(out),
        }
    }
    v.serialize(out)
}
