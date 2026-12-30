//! Reject malformed companion state before it can index formation slots or advance a combat timer.
use super::{ARRIVE, Group, Kind, Member, Order, Pose, Profile, RETIRE};
use serde::Deserialize;

#[derive(Deserialize)]
pub(super) struct Saved {
    kind: Kind,
    tuning: Profile,
    owner: u32,
    tick: u16,
    order: Order,
    members: Vec<Member>,
}

impl TryFrom<Saved> for Group {
    type Error = &'static str;

    fn try_from(state: Saved) -> Result<Self, Self::Error> {
        let Saved { kind, tuning, owner, tick, order, members } = state;
        tuning.validate()?;
        if usize::from(tuning.count) != members.len() || tick > tuning.duration + RETIRE + 1 {
            return Err("Invalid group size or lifetime");
        }
        if matches!(order, Order::Guard(p) if !p.inside()) {
            return Err("Invalid guard point");
        }
        for (slot, m) in members.iter().enumerate() {
            if !m.valid(kind, tuning) {
                return Err("Invalid companion state");
            }
            if m.passenger.is_some() && members[..slot].iter().any(|peer| peer.passenger == m.passenger) {
                return Err("Duplicate passenger");
            }
        }
        Ok(Self { kind, tuning, owner, tick, order, members })
    }
}

impl Member {
    fn valid(&self, kind: Kind, tuning: Profile) -> bool {
        let transport = self.passenger.is_none() || kind == Kind::Ark && self.passenger == self.target;
        let dying = self.down.is_some();
        let max_step = tuning.speed / f32::from(super::HZ) + 0.002;
        let alive = self.max_hp > 0 && self.hp <= self.max_hp && (self.hp == 0) == dying;
        let phase = match self.pose {
            Pose::Arrive => self.phase <= ARRIVE,
            Pose::Attack => self.phase <= tuning.windup + 6,
            Pose::Hit => self.phase <= 6,
            Pose::Die => self.phase <= RETIRE && self.down == Some(self.phase),
            _ => true,
        };
        transport
            && alive
            && phase
            && (self.pose == Pose::Die) == dying
            && self.power > 0
            && self.at.inside()
            && self.aim.inside()
            && self.yaw.is_finite()
            && self.facing.is_finite()
            && self.release.is_none_or(super::Release::valid)
            && self.previous.inside()
            && self.previous.dist2(self.at) <= max_step * max_step
            && (0.0..=1.).contains(&self.gait)
            && (-0.448..=0.448).contains(&self.turn)
            && (-0.448..=0.448).contains(&self.bank)
            && self.metres.is_finite()
            && self.metres >= 0.
            && self.hurt <= 6
            && self.trophies <= 3
            && self.strike < tuning.windup
            && self.rescued <= tuning.duration
    }
}
