//! Dominant status sent to the actor shader. The timers remain independent in the rules.
use crate::model::{Body, State};
#[repr(u8)]
pub enum Status {
    Normal,
    Chilled,
    Frozen,
    Burning,
    Windwalk,
}
impl Body {
    pub fn status(&self, s: &State) -> Status {
        if !self.alive() {
            Status::Normal
        } else if self.hero() && s.seats[self.seat].leader.wind > s.step {
            Status::Windwalk
        } else if self.burn > 0 {
            Status::Burning
        } else if self.chill > s.step || self.frost > s.step || self.winter > s.step {
            if self.stun > s.step { Status::Frozen } else { Status::Chilled }
        } else {
            Status::Normal
        }
    }
}
