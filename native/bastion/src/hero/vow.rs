//! The moment a weapon awakens: its hero gathers the light of the ground into it, and strikes. Only a show: he may walk
//! or cast at any time, which ends it.
use super::*;
use crate::events::Act;

/// Seconds until the blow, and until the body is free again.
const BLOW: f32 = 0.8;
const ENDS: f32 = 1.75;
/// Seconds the light lingers.
const LIFE: f32 = 2.9;
/// The skill whose clip each hero strikes with.
const CLIP: [usize; 4] = [4, 5, 11, 15];

impl Sim {
    pub(crate) fn vow(&mut self) {
        let owner = &self.s.seats[self.s.acting];
        let (Some(k), id) = (owner.hero, owner.leader.id) else { return };
        let Some(p) = self.s.units.iter().find(|u| u.id == id && u.alive()).map(|u| u.pos) else { return };
        self.s.seats[self.s.acting].leader.vow = Some(self.s.step);
        self.s.action(Act::Vow(k.hero_slot()), p, p, k.hero_slot() as f32, LIFE)
    }
    pub(super) fn vow_pose(&self, r: &Rules, seat: SeatId) -> Option<(f32, f32)> {
        let owner = &self.s.seats[seat];
        let age = self.s.step.saturating_sub(owner.leader.vow?) as f32 * DT;
        let u = self.s.units.iter().find(|u| u.id == owner.leader.id)?;
        if age >= ENDS || u.prev.dist2(u.pos) > 0.00001 {
            return None;
        }
        let spell = &r.champion.spells[CLIP[u.k.hero_slot()]];
        let a = spell.animation.as_ref()?;
        let hit = a.start + spell.release * a.speed;
        // The weapon rises slowly, hangs, and comes down all at once.
        let at = |age: f32| {
            let u = (age / BLOW).clamp(0., 1.);
            let raised = a.start * 0.25 + (a.start - a.start * 0.25) * math::sqrt(u.min(0.7) / 0.7);
            let t = if age < BLOW {
                raised + (hit - raised) * ((u - 0.8) / 0.2).max(0.)
            } else {
                hit + (age - BLOW) * a.speed
            };
            (t / a.length).min(1.) * 19.
        };
        let now = at(age);
        Some((a.base as f32 + now, now - at((age - DT).max(0.))))
    }
}
