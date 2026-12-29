//! Stable map, skill and research keys used by the catalog.
pub const LANDS: [&str; 9] = [
    "core:ring_fortress",
    "core:iron_canyon",
    "core:harbor_bastion",
    "core:frost_citadel",
    "core:winter_gorge",
    "core:endless_plains",
    "core:small",
    "core:medium",
    "core:giant",
];
pub const SPELLS: &str = "pierce flare aura instinct dawn stomp bulwark mend cleave unbowed windwalk \
    dash critstrike bloodlust bladestorm frostnova raiseghoul frostmourne deathaura frostwyrm";
pub const SUBJECTS: &str = "weapon armor fort shield pierce barb alchemy quiet beacon militia \
    merlon oil cc house saw dock tower ballista catapult";
macro_rules! registry {
    ($field:ident) => {
        pub mod $field {
            use super::super::codec;
            pub fn serialize<S: serde::Serializer>(n: &usize, out: S) -> Result<S::Ok, S::Error> {
                codec::encode(out, *n, |keys| &keys.$field)
            }
            pub fn deserialize<'de, D: serde::Deserializer<'de>>(d: D) -> Result<usize, D::Error> {
                codec::decode(d, |keys| &keys.$field)
            }
        }
    };
}
registry!(forms);
registry!(lands);
registry!(spells);
registry!(subjects);
