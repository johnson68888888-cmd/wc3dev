//! Tick movement, commitment and cleanup. One hit belongs to one windup, even across skips, orders and reloads.
use super::{ARRIVE, Contact, Group, HZ, Impact, Kind, Member, Owner, P, Pose, RETIRE, orders::Query};
use crate::math;

impl Group {
    /// The caller owns the output buffer. Append impacts for this tick only. Reuse it across active groups.
    pub fn advance(&mut self, owner: Owner, contacts: &[Contact], out: &mut Vec<Impact>) {
        if self.finished() {
            return;
        }
        self.tick = self.tick.saturating_add(1);
        let retire = self.tick > self.tuning.duration
            || self.owner != owner.id
            || !owner.alive
            || !owner.at.inside()
            || !owner.yaw.is_finite();
        let q = Query { kind: self.kind, order: self.order, owner, tuning: self.tuning, contacts };
        // A later carrier may already own a passenger when an earlier slot becomes free.
        let mut reserved = [None; 8];
        for (vacancy, member) in reserved.iter_mut().zip(&self.members) {
            *vacancy = member.passenger;
        }
        for (i, m) in self.members.iter_mut().enumerate() {
            m.previous = m.at;
            if !m.ready(self.tick, retire) {
                continue;
            }
            if let Some(rider) = m.passenger {
                m.transport(&q, i as u8, rider, out);
                continue;
            }
            if m.recover(self.tuning.windup) {
                continue;
            }
            let Some(c) = q.target(m, &reserved) else {
                m.release_target();
                m.move_to(q.station(i as u8), self.tuning.speed, owner.yaw);
                continue;
            };
            reserved[i] = Some(c.id);
            if m.engage(&q, c, i as u8) {
                out.push(m.impact(&q, c, i as u8));
            }
        }
        for m in &mut self.members {
            m.steer(self.kind, self.tuning.speed);
            m.retract(self.tuning.windup);
        }
    }
}

impl Member {
    fn steer(&mut self, kind: Kind, speed: f32) {
        let turn = match kind {
            Kind::Ark | Kind::Howdah | Kind::Sovereign => 0.236,
            Kind::Bastion | Kind::Cavalry | Kind::Coil => 0.339,
            _ => 0.447,
        };
        let raw = self.yaw - self.facing;
        let angle = math::atan2(math::sin(raw), math::cos(raw));
        // No last-tick snap. A planted strike aims its weapon separately from the creature's pelvis.
        let gain = if self.pose == Pose::Attack { 0.74 } else { 0.38 };
        let wanted = (angle * gain).clamp(-turn, turn);
        self.turn += (wanted - self.turn) * if self.pose == Pose::Attack { 0.91 } else { 0.527 };
        if self.turn.abs() > angle.abs() {
            self.turn = angle;
        }
        self.facing += self.turn;
        // A flying body banks after a rudder change. Keep the roll independent of render frequency.
        self.bank += (self.turn - self.bank) / 3.;
        let distance = math::sqrt(self.at.dist2(self.previous));
        let pace = (distance * f32::from(HZ) / speed).min(1.);
        // Small corrections at a guard post must not restart a full gallop.
        let desired = ((pace - 0.035) * 1.9).clamp(0., 1.).max(0.42 * (self.turn / turn).abs());
        self.gait = (self.gait + (desired - self.gait).clamp(-0.26, 0.29)).clamp(0., 1.);
    }

    fn ready(&mut self, tick: u16, retire: bool) -> bool {
        if let Some(age) = self.down {
            let next = (age + 1).min(RETIRE);
            self.down = Some(next);
            self.phase = next;
            return false;
        }
        if retire {
            self.retire();
            return false;
        }
        if tick > ARRIVE {
            self.cooldown = self.cooldown.saturating_sub(1);
        }
        if self.hurt > 0 {
            self.pose = Pose::Hit;
            self.hurt -= 1;
            self.phase = 6 - self.hurt;
            return false;
        }
        if tick <= ARRIVE {
            self.pose = Pose::Arrive;
            self.phase = tick;
            return false;
        }
        true
    }

    // Carry the swing through a killing blow. An explicit new order or taking damage cancels the old aim.
    fn recover(&mut self, windup: u16) -> bool {
        if self.pose != Pose::Attack || self.cooldown == 0 || self.target.is_none() {
            return false;
        }
        if self.phase < windup || self.phase >= windup + 6 {
            return false;
        }
        self.cycle(Pose::Attack);
        true
    }

    fn cycle(&mut self, pose: Pose) {
        self.phase = if self.pose == pose { self.phase.saturating_add(1) } else { 0 };
        self.pose = pose;
    }

    fn move_to(&mut self, goal: P, speed: f32, idle: f32) {
        let distance = math::sqrt(self.at.dist2(goal));
        let step = speed / f32::from(HZ);
        self.metres += distance.min(step);
        if distance < 0.023 && distance <= step {
            self.at = goal;
            self.yaw = idle;
            self.cycle(Pose::Idle);
        } else {
            self.yaw = self.at.aim(goal);
            self.at = if distance <= step { goal } else { self.at.along(self.yaw, step) };
            self.cycle(Pose::Walk);
        }
    }

    fn engage(&mut self, q: &Query, c: Contact, slot: u8) -> bool {
        let tuning = q.tuning;
        if self.target != Some(c.id) {
            self.release_target();
        }
        self.target = Some(c.id);
        self.aim = c.at;
        let dst = q.approach(self, c, slot);
        let direction = self.at.aim(c.at);
        let beyond = self.at.dist2(c.at) > tuning.range * tuning.range;
        if beyond || self.strike == 0 && self.at.dist2(dst) > 0.036 {
            self.strike = 0;
            self.move_to(dst, tuning.speed, direction);
            if matches!(q.kind, Kind::Hunt | Kind::Cavalry) {
                // Turn into the strike over the last few steps of the flank, before the leading paw plants.
                let steps = math::sqrt(self.at.dist2(dst)) * f32::from(HZ) / tuning.speed;
                if steps < 3. {
                    let raw = dst.aim(c.at) - self.yaw;
                    self.yaw += math::atan2(math::sin(raw), math::cos(raw)) * (1. - steps / 3.);
                }
            }
            return false;
        }
        self.yaw = direction;
        if self.cooldown > 0 {
            self.cycle(Pose::Idle);
            return false;
        }
        self.pose = Pose::Attack;
        self.strike += 1;
        self.phase = self.strike;
        if self.strike < tuning.windup {
            return false;
        }
        self.strike = 0;
        if q.kind == Kind::Ark {
            self.passenger = Some(c.id);
            return false;
        }
        self.cooldown = tuning.recovery;
        true
    }

    fn transport(&mut self, q: &Query, slot: u8, id: u32, out: &mut Vec<Impact>) {
        let Some(ally) = q
            .contacts
            .iter()
            .find(|c| c.id == id && c.role == super::Role::Friend && c.hp != 0 && c.max_hp != 0 && c.at.inside())
        else {
            self.release_target();
            return;
        };
        let end = q.landing(self.rescued, slot);
        self.aim = end;
        self.move_to(end, q.tuning.speed, q.owner.yaw);
        if self.at.dist2(end) < 0.001 {
            out.push(self.impact(q, *ally, slot));
            self.rescued += 1;
            self.cooldown = q.tuning.recovery;
            self.release_target();
        }
    }

    fn impact(&self, q: &Query, c: Contact, slot: u8) -> Impact {
        let destination = match q.kind {
            Kind::Bastion => c.at.along(self.yaw, 2.63),
            Kind::Ark => self.at,
            Kind::Kitsune => self.at,
            _ => c.at,
        };
        Impact {
            owner: q.owner.id,
            kind: q.kind,
            slot,
            victim: c.id,
            power: self.power,
            origin: self.at,
            contact: c.at,
            destination: if destination.inside() { destination } else { c.at },
        }
    }
}
