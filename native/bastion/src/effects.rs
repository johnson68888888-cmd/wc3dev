//! Timed visual cues are small, rewindable descriptions. The presentation layer owns all meshes and audio.
use crate::model::*;
use serde::{Deserialize, Serialize};

#[derive(Clone, Serialize, Deserialize)]
pub struct Cue {
    pub id: u32,
    pub key: String,
    pub p: P,
    pub q: P,
    pub radius: f32,
    pub start: u32,
    pub life: u32,
}
impl State {
    pub fn cue(&mut self, key: &str, p: P, q: P, radius: f32, seconds: f32) {
        if self.cues.len() >= 160 {
            self.cues.remove(0);
        }
        self.cue_id = self.cue_id.wrapping_add(1);
        self.cues.push(Cue {
            id: self.cue_id,
            key: key.to_owned(),
            p,
            q,
            radius,
            start: self.step,
            life: ticks(seconds).max(1),
        });
    }
}
impl Cue {
    pub fn tail(&self) -> u32 {
        match self.key.as_str() {
            "flare" | "meteor" | "stomp" | "frostnova" | "frostwyrm" | "breath" | "dawn" => ticks(1.85),
            "ghoulBurst" | "summon" | "echo" | "slash" | "dash" | "windNova" => ticks(0.65),
            _ => 0,
        }
    }
}
