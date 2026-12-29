//! The campaign owns timing, prices and lair layouts. The existing war
//! table supplies all combat figures, including the seven forms.
use super::*;
mod limits;
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Chapter {
    pub hell: Hell,
    pub endless: Endless,
    pub seal: Seal,
    pub breed: Breed,
    pub rewind: Rewind,
    pub host: Host,
    pub likes: Likes,
    pub way: Way,
    pub hunt: Hunt,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Hell {
    pub waves: u32,
    pub king_wave: u32,
    pub breach_per_step: usize,
    pub father: UnitKind,
    pub emperor: UnitKind,
    pub delay: u32,
    pub hp: f32,
    pub power: f32,
    pub fury_at: f32,
    pub fury: f32,
    pub drain_cap: f32,
    pub accent: Vec<[f32; 2]>,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Endless {
    pub cooldown: u32,
    pub period: u32,
    pub crowd: u32,
    pub extra_spread: f32,
    pub backlog: u32,
    pub rites: [Ritual; 2],
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Ritual {
    pub price: [i32; 3],
    pub seconds: u32,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Seal {
    pub shell: crate::war::defs::Window,
    pub deep: f32,
    pub rises: f32,
    pub sinks: f32,
    pub apart: f32,
    pub city: f32,
    pub walls: f32,
    pub camp: f32,
    pub spots: usize,
    pub sites: [Lair; 5],
    pub edge: usize,
    pub rounds: [f32; 4],
    pub city_floor: f32,
    pub apart_floor: f32,
    pub led: u16,
    pub tries: usize,
    pub home: f32,
    pub span: i32,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Lair {
    pub kind: String,
    pub site: Building,
    pub scale: f32,
    pub front: f32,
    pub apron: i32,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Breed {
    pub slots: [usize; 5],
    pub first: [u32; 5],
    pub each: [u32; 5],
    pub all: [u32; 5],
    pub price: [u32; 3],
    pub per_nest: f64,
    pub hoard: f64,
    pub rebuild: f64,
    pub again: u32,
    pub patience: f32,
    pub batter: f32,
    pub blow: f32,
    pub push: f32,
    pub forced: [bool; 5],
    pub forced_at: f32,
    pub told: [u32; 3],
    pub shown: u32,
    pub cooldown: u32,
    pub rebirth: f64,
    pub max_tax: f64,
    pub grows: f32,
    pub collect: u32,
    pub settle: u32,
    pub look: u32,
    pub mouth: [f32; 4],
    pub ranks: [UnitKind; 5],
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Rewind {
    pub kneel: f32,
    pub opens: u32,
    pub dust: u32,
    pub first: u32,
    pub each: u32,
    pub all: u32,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Host {
    pub enough: usize,
    pub waits: u32,
    pub stage: f32,
    pub near: f32,
    pub late: u32,
    pub lead: f32,
    pub wits: usize,
    pub per_side: usize,
    pub weak: f32,
    pub alone: f32,
    pub watch: f32,
    pub post: f32,
    pub raid: u32,
    pub orders: u32,
    pub nearby: f32,
    pub pressed: f32,
    pub active: f32,
    pub tax: [f32; 2],
    pub length: f32,
    pub late_near: f32,
    pub return_near: f32,
    pub escort: [f32; 6],
    pub care: [f32; 3],
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Likes {
    pub wall: f32,
    pub gun: f32,
    pub range: f32,
    pub distant: f32,
    pub shrine: f32,
    pub house: f32,
    pub work: f32,
    pub machine: f32,
    pub gate: f32,
    pub army: f32,
    pub quiet: f32,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Way {
    pub plan: f32,
    pub near: f32,
    pub hurry: f32,
    pub out: f32,
    pub stuck: f32,
    pub lost: f32,
    pub shut: f32,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Hunt {
    pub look: f32,
    pub gives: f32,
    pub spurns: f32,
    pub healer: f32,
    pub weak: f32,
    pub weak_at: f32,
    pub bare: f32,
    pub bare_r: f32,
    pub heart: f32,
    pub half: f32,
    pub better: f32,
    pub giant: [f32; 5],
    pub home: f32,
    pub past: f32,
    pub caught: f32,
    pub slide: f32,
    pub trample: f32,
    pub growth: f32,
}
impl Seal {
    pub fn is_lair(&self, k: Building) -> bool {
        self.sites.iter().any(|d| d.site == k)
    }
}
