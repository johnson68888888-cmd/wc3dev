use serde::{Deserialize, Serialize, Serializer};
#[derive(Clone, Copy, Default, Debug, PartialEq, Eq, Deserialize)]
pub enum Aspect {
    #[default]
    #[serde(rename = "core:none")]
    None,
    #[serde(rename = "core:caldera")]
    Caldera,
    #[serde(rename = "core:crown-stag")]
    Stag,
}
impl Aspect {
    pub fn from_menu(index: u8) -> Self {
        match index {
            1 => Self::Caldera,
            2 => Self::Stag,
            _ => Self::None,
        }
    }
    pub fn active(self) -> bool {
        self != Self::None
    }
}
impl Serialize for Aspect {
    fn serialize<S: Serializer>(&self, out: S) -> Result<S::Ok, S::Error> {
        if out.is_human_readable() {
            out.serialize_str(match self {
                Self::None => "core:none",
                Self::Caldera => "core:caldera",
                Self::Stag => "core:crown-stag",
            })
        } else {
            out.serialize_u8(*self as u8)
        }
    }
}
