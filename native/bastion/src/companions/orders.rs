//! Pick from a caller's local query. Pool ties do not depend on iteration order or worker scheduling.
use super::{Contact, Kind, Member, Order, Owner, P, Profile, Role};
use crate::math;
use std::cmp::Ordering;
use std::f32::consts::FRAC_PI_2;

pub(super) fn post(kind: Kind, p: P, yaw: f32, slot: u8, count: u8) -> P {
    let side = (f32::from(slot) - 0.5 * f32::from(count - 1)) * 1.82;
    let depth = match kind {
        Kind::Howdah | Kind::Ark => 3.28,
        Kind::Bastion | Kind::Cavalry | Kind::Sovereign => 2.46,
        _ => 1.52,
    };
    let at = p.along(yaw, -depth - side.abs() * 0.31).along(yaw - FRAC_PI_2, side);
    if at.inside() { at } else { p }
}

pub(super) struct Query<'a> {
    pub kind: Kind,
    pub order: Order,
    pub owner: Owner,
    pub tuning: Profile,
    pub contacts: &'a [Contact],
}

impl Query<'_> {
    pub fn anchor(&self) -> P {
        if let Order::Guard(at) = self.order { at } else { self.owner.at }
    }

    fn allows(&self, c: &Contact) -> bool {
        if c.hp == 0 || c.max_hp == 0 || !c.at.inside() || c.id == self.owner.id && c.role != Role::Missile {
            return false;
        }
        if matches!(self.order,Order::Mark(id) if id!=c.id) {
            return false;
        }
        let role = match self.kind {
            Kind::Beacon | Kind::Ark => c.role == Role::Friend && c.hp < c.max_hp,
            Kind::Swift => c.role == Role::Missile,
            _ => c.role == Role::Enemy,
        };
        let guard = matches!(self.order, Order::Guard(_));
        let reach = if guard { self.tuning.sense * 0.62 } else { self.tuning.sense };
        role && self.anchor().dist2(c.at) <= reach * reach
    }

    fn rank(&self, from: P, a: &Contact, b: &Contact) -> Ordering {
        let health = |x: &Contact, y: &Contact| u64::from(x.hp) * u64::from(y.max_hp);
        let first = if a.role == Role::Friend { health(a, b).cmp(&health(b, a)) } else { Ordering::Equal };
        first.then_with(|| from.dist2(a.at).total_cmp(&from.dist2(b.at))).then_with(|| a.id.cmp(&b.id))
    }

    pub fn target(&self, me: &Member, reserved: &[Option<u32>]) -> Option<Contact> {
        if self.order == Order::Follow {
            return None;
        }
        let exclusive = matches!(self.kind, Kind::Swift | Kind::Ark | Kind::Beacon);
        let valid = |c: &&Contact| self.allows(c) && (!exclusive || !reserved.contains(&Some(c.id)));
        if self.kind == Kind::Hunt
            && let Some(id) = reserved.iter().flatten().next()
        {
            return self.contacts.iter().filter(valid).find(|c| c.id == *id).copied();
        }
        if let Some(id) = me.target
            && let Some(c) = self.contacts.iter().filter(valid).find(|c| c.id == id)
        {
            return Some(*c);
        }
        let from = if self.kind == Kind::Hunt || self.kind == Kind::Swift { self.anchor() } else { me.at };
        self.contacts.iter().filter(valid).min_by(|a, b| self.rank(from, a, b)).copied()
    }

    pub fn station(&self, slot: u8) -> P {
        let at = self.anchor();
        if matches!(self.order, Order::Guard(_)) && self.tuning.count == 1 {
            return at;
        }
        post(self.kind, at, self.owner.yaw, slot, self.tuning.count)
    }

    pub fn landing(&self, rescued: u16, slot: u8) -> P {
        let anchor = self.anchor();
        let visit = (u32::from(rescued) * u32::from(self.tuning.count) + u32::from(slot)) % 8;
        let azimuth = self.owner.yaw + 2.4 * visit as f32 - 1.33;
        let goal = anchor.along(azimuth, 2.57);
        if goal.inside() { goal } else { anchor }
    }

    pub fn approach(&self, me: &Member, c: Contact, slot: u8) -> P {
        let distance = math::sqrt(me.at.dist2(c.at));
        let range = self.tuning.range;
        let width = match self.kind {
            Kind::Hunt => 1.13,
            Kind::Cavalry => 0.841,
            _ => 0.696,
        };
        let count = self.tuning.count;
        let offset = (f32::from(slot) / f32::from(count.max(2) - 1) * 2. - 1.) * width;
        let aim = match self.kind {
            _ if count > 1 => c.at.aim(self.anchor()) + offset,
            _ => c.at.aim(me.at),
        };
        // Leave room to swing a full-length weapon or lower a horn even after a point-blank retarget.
        let close = matches!(self.kind, Kind::Hunt | Kind::Cavalry | Kind::Sovereign | Kind::Bastion);
        let end = c.at.along(aim, range * if close { 0.987 } else { 0.916 });
        if distance <= range && !close && (count == 1 || matches!(self.kind, Kind::Swift | Kind::Ark | Kind::Beacon)) {
            return me.at;
        }
        if end.inside() { end } else { c.at }
    }
}
