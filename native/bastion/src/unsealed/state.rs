//! Persistent chapter, lair and pursuit state.
use super::*;

#[derive(Default, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Seal {
    pub freed: u32,
    pub seat: Option<SeatId>,
    pub knelt: u32,
    pub kneels: u32,
    pub by_father: bool,
    pub closed: bool,
    pub gift: bool,
    pub fund: [f64; 3],
    pub lairs: Vec<Cradle>,
    pub called: u32,
    pub storms: u32,
    pub meets: u32,
}
impl Seal {
    pub fn empty(&self) -> bool {
        self.freed == 0 && self.kneels == 0 && self.knelt == 0
    }
    pub fn looming(&self) -> bool {
        self.kneels != 0 || self.lairs.iter().any(|c| c.who != 0 || c.site != 0)
    }
}
#[derive(Clone, Default, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Cradle {
    pub site: u32,
    pub seen: u16,
    pub sunken: u32,
    pub p: P,
    pub yaw: f32,
    pub rose: u32,
    pub sank: u32,
    pub start: u32,
    pub due: u32,
    pub until: u32,
    pub struck: u32,
    pub share: f32,
    pub told: usize,
    pub born: u32,
    pub dead: u32,
    pub who: u32,
    pub guards: Vec<u32>,
    pub lane: Option<usize>,
    pub goes: u32,
    pub fled: bool,
    pub flees: bool,
    pub post: Option<Post>,
    pub trail: Trail,
}
#[derive(Clone, Copy, PartialEq, Serialize, Deserialize)]
pub enum Duty {
    Hold,
    March,
    Storm,
    Flee,
}
#[derive(Clone, Copy, Serialize, Deserialize)]
pub struct Post {
    pub duty: Duty,
    pub point: P,
}
#[derive(Default, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Trail {
    pub bars: u32,
    pub since: u32,
    pub spurned: Vec<(u32, u32)>,
    pub stood: P,
    pub at: u32,
    pub route: Option<(P, u32)>,
}
impl Trail {
    pub fn valid(&self, s: &State) -> bool {
        self.since <= s.step
            && self.at <= s.step
            && s.inside(self.stood)
            && self.bars <= s.next_id
            && self.spurned.len() <= MAX_BODIES
            && self.spurned.iter().all(|&(id, _)| id > 0 && id <= s.next_id)
            && self.route.is_none_or(|(p, t)| s.inside(p) && t <= s.step)
    }
}
impl Cradle {
    pub fn front(&self, r: &Rules, k: usize, ahead: f32) -> P {
        self.p.along(self.yaw, r.buildings[r.unsealed.seal.sites[k].site].depth as f32 * 0.5 + ahead)
    }
}
impl State {
    pub(crate) fn last_chapter(&self, r: &Rules) -> bool {
        self.journey.rewound > 0 && !self.endless(r)
    }
}
