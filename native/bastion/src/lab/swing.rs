//! The first ordinary swing on the stand starts with a windup. Battles keep the original first-hit rule.
//! A single click still shows the rest of that same blow, without preparing a second one.
use super::*;
use crate::space::reach::Reach;
use crate::strike::{Pose, contact};

fn ordinary(r: &Rules, k: UnitKind) -> bool {
    // A beast and its recruit might use two different unit rows. Only the fighters
    // with an independent attack timeline or no ordinary attack skip this lead-in.
    k != r.legion.crowd.witch.unit
        && k != UnitKind::COFFIN
        && !war::lord(k)
        && r.legion.kin(k).is_none()
        && r.doom.servitor(k).is_none()
        && r.sky.machine(k).is_none()
        && r.tide.fighter(k).is_none()
        && r.arcane.mage(k).is_none()
}
pub(super) fn prepare(r: &Rules, play: Play, u: &mut Body, t: u32) {
    u.yaw = 0.;
    if play == Play::Attack && ordinary(r, u.k) {
        u.cool = t + ticks((r.units[u.k].rate * contact(r, u.k)).min(0.9)).max(1)
    }
}
/// Prevent the first target pushing the fighter away from the point where his swing started.
fn spacing(r: &Rules, show: &Exhibit, off: f32, foe: UnitKind) -> f32 {
    let Some(k) = show.unit.map(UnitKind::at) else { return off };
    if show.play != Play::Attack || show.gap.is_some() || !ordinary(r, k) {
        return off;
    }
    let edge = r.units[k].body + r.units[foe].body;
    // The metal head goes out to the end of the ram's horde reach.
    if k == r.legion.crowd.ram.unit { edge + r.zombie.reach_soldier } else { off.max(edge + 0.05) }
}
fn finish(u: &mut Body, t: u32) {
    if u.swing > 0 && u.aim.until > t + 1 {
        u.aim.mark = 0;
        u.cool = u.aim.until;
    } else {
        u.cool = t + 5;
    }
}
impl Exhibit {
    pub(super) fn checked(mut self, r: &Rules) -> Result<Self, &'static str> {
        // The panel can stay on the previously selected skill while switching to an ordinary blow.
        if self.play == Play::Attack {
            self.slot = 0;
        }
        if self.unit.is_some_and(|k| k >= r.units.len()) || self.site.is_some_and(|k| k >= r.buildings.len()) {
            return Err("没有这个展品");
        }
        if self.armies.iter().flatten().any(|a| a.0 >= r.units.len()) {
            return Err("没有这个兵种");
        }
        Ok(self)
    }
}

impl Lab {
    pub(super) fn direct(&self, r: &Rules, u: &mut Body, t: u32, lord: bool) {
        // A guided lord has its own attack clock. A foot soldier's instant hit would spend its one click.
        let directed = lord || self.show.play == Play::Cast || u.hero() && self.show.play != Play::Attack;
        if directed || self.spent && u.windup == 0 {
            finish(u, t);
            u.victim = 0
        } else if self.show.play == Play::Attack && r.units[u.k].scales_with_waves {
            // The dead have no reach of their own. They claw at whomever they hunt.
            u.victim = self.dummies.first().map_or(0, |d| d.0)
        }
    }

    pub(crate) fn opening(&self, r: &Rules, u: &Body, t: u32) -> Option<Pose> {
        if self.show.play != Play::Attack || self.subject != u.id || u.cool <= t || self.spent || !ordinary(r, u.k) {
            return None;
        }
        let frames = 19. * contact(r, u.k);
        let pace = frames / (u.cool - self.from) as f32;
        Some(Pose { at: 20. + frames - (u.cool - t) as f32 * pace, pace, yaw: u.yaw, lands: false })
    }
}

impl Sim {
    /// Too near or too far for the move that was asked for, it would never come.
    pub(super) fn within(&self, r: &Rules, show: &Exhibit, off: f32, foe: UnitKind) -> f32 {
        let Some(k) = show.unit.map(UnitKind::at) else { return off };
        let off = spacing(r, show, off, foe);
        let (d, body) = (&r.units[k], r.units[foe].body);
        let slot = if show.play == Play::Cast { show.slot + 1 } else { 0 };
        if let Some(m) = r.legion.kin(k) {
            let w = &m.moves[slot.min(m.moves.len() - 1)];
            let wide = (body - crate::deeds::horde::PLAIN).max(0.);
            return off.min(w.range.unwrap_or(m.range) + wide - 0.05).max(w.near + wide + 0.15);
        }
        if let Some(m) = r.arcane.mage(k) {
            return m.moves.get(slot).map_or(off, |w| off.min(m.body + w.cast + body - 0.1));
        }
        if let Some(w) = r.tide.fighter(k).filter(|_| show.play == Play::Cast).and_then(|f| f.skills.get(show.slot)) {
            return off.min(w.range - 0.1);
        }
        if show.play != Play::Attack {
            return off;
        }
        let far = Reach::of(d, d.range).body(r, foe) + self.rule_reach(r, k) - 0.05;
        let off = if war::lord(k) { off } else { off.min(far) };
        if d.min > 0. { off.max(d.min + body + 0.3) } else { off }
    }
}
