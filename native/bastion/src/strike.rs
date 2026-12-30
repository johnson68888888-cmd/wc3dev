//! The clock of an ordinary blow as the picture shows it. The rule lands a soldier's blow on the first step of its
//! period and a raider's after its windup. The clip runs over the period that was really set, so its contact frame
//! falls on the step of the hit whatever haste, frost or a slow weapon make of the pace. Nothing here is a rule value.
use crate::{game::Sim, math, model::*, space::reach::Reach, targeting::Target};
/// Share of the turn towards the next target that is left after a step.
const TURN: f32 = 0.5;
/// Slower than this share of its walk a body is only being pushed.
const WALKS: f32 = 0.5;

/// What the last blow was aimed at. Kept beside the body, outside saves and digests.
#[derive(Clone, Copy, Default)]
pub struct Aim {
    /// Whom the next blow is wound up for. Zero once nobody is left in reach.
    pub mark: u32,
    /// The step the blow's own period ends. A search for a target moves `cool` too, but never this.
    pub until: u32,
    pub yaw: f32,
}
/// A frame of the attack clip.
pub struct Pose {
    pub at: f32,
    pub pace: f32,
    pub yaw: f32,
    /// The blow lands in this very step.
    pub lands: bool,
}
/// Share of the attack clip at which the weapon meets its target or the shot leaves the hand. The heroes and the ghoul
/// have clips of their own: contact second over clip length (data/bake/rigs.json, web data/hero-glb.ts).
pub fn contact(r: &Rules, k: UnitKind) -> f32 {
    match k {
        UnitKind::SCOUT => 1.06 / 1.733_333,
        UnitKind::IRON_GUARD => 0.75 / 1.7,
        UnitKind::BLADEMASTER => 0.73 / 1.833_333,
        UnitKind::FROST_KNIGHT => 0.56 / 1.2,
        UnitKind::GHOUL => 1.18 / 2.366_667,
        _ if r.units[k].contract => 0.56,
        _ => r.zombie.hit_at,
    }
}
impl Aim {
    pub fn at(mark: u32, until: u32, yaw: f32) -> Self {
        Self { mark, until, yaw }
    }
}
impl Sim {
    /// Keeps an eye on the next target while the weapon comes up again: whoever was struck last, or the one that has
    /// taken his place. `from` and `range` are those of the shot, which for a sentry are his tower's.
    pub fn poise(&self, r: &Rules, u: &Body, id: u32, from: P, range: f32) -> Aim {
        let (a, t) = (u.aim, self.s.step);
        if a.mark == 0 || a.until != u.cool || u.cool <= t {
            return a;
        }
        if (u.cool - t) as f32 > contact(r, u.k) * (u.cool - u.swing) as f32 {
            return a;
        }
        if u.goal.is_some() {
            return Aim { mark: 0, ..a };
        }
        let d = self.s.actor_spec(r, u.k);
        let near = |q: &Target| {
            // On the stand, the dead use their horde reach even though their soldier range is zero.
            let lab = self.staged() && d.scales_with_waves && d.range == 0. && u.victim != 0;
            self.reaches(r, from, *q, if lab { d.body + r.zombie.reach_soldier } else { range }, d)
        };
        let next = if u.victim != 0 { self.marked_target(r, u.victim) } else { self.marked_target(r, a.mark) };
        let next = next.filter(near).or_else(|| if u.victim != 0 { None } else { self.acquire(r, id, from, range, d) });
        let Some(q) = next else { return Aim { mark: 0, ..a } };
        let turn = u.pos.aim(q.contact(&self.s, r, u.pos)) - a.yaw;
        Aim { mark: q.id(&self.s), yaw: a.yaw + math::atan2(math::sin(turn), math::cos(turn)) * TURN, ..a }
    }
    fn reaches(&self, r: &Rules, p: P, q: Target, range: f32, d: &Spec) -> bool {
        Reach::of(d, range).holds(q.contact(&self.s, r, p).dist2(p), self.girth(r, d, q))
    }
    /// The body goes somewhere of its own accord. The crowd's push alone does not make it walk.
    fn strides(&self, r: &Rules, u: &Body) -> bool {
        (u.goal.is_some() || self.s.tactics.active(u.id))
            && u.prev.dist2(u.pos) > math::square(r.units[u.k].speed * DT * WALKS)
    }
    /// The frame of an ordinary blow, from the strike through the recovery to the next windup.
    pub fn strike_pose(&self, r: &Rules, u: &Body) -> Option<Pose> {
        let t = self.s.step;
        if u.swing == 0 || u.swing > t {
            return self.lab.as_ref()?.opening(r, u, t);
        }
        if self.s.teams.guided(u.seat) { self.soldier_pose(r, u, t) } else { self.raider_pose(r, u, t) }
    }
    fn soldier_pose(&self, r: &Rules, u: &Body, t: u32) -> Option<Pose> {
        if u.aim.until != u.cool || u.cool <= t || u.stun > t || self.strides(r, u) {
            return None;
        }
        let period = (u.cool - u.swing) as f32;
        let share = contact(r, u.k) + (t - u.swing) as f32 / period;
        let (share, yaw) = if share < 1. {
            (share, u.yaw)
        } else if u.aim.mark != 0 {
            (share - 1., u.aim.yaw)
        } else {
            return None;
        };
        Some(Pose { at: 20. + 19. * share, pace: 19. / period, yaw, lands: t == u.swing })
    }
    fn raider_pose(&self, r: &Rules, u: &Body, t: u32) -> Option<Pose> {
        // The bone witch stands and calls. She has no cooldown of a blow.
        let calls = u.k == r.legion.crowd.witch.unit;
        let end = if calls { u.condition.casting } else { u.cool };
        if end <= t || end <= u.swing {
            return None;
        }
        let period = (end - u.swing) as f32;
        let hit = contact(r, u.k);
        let windup = ticks(r.units[u.k].rate * r.zombie.hit_at).max(1);
        let share = if u.windup > 0 {
            // A daze holds the raised arm: the blow still lands where the clip strikes.
            hit * (1. - u.windup.min(windup) as f32 / windup as f32)
        } else {
            1. - (end - t) as f32 / period
        };
        let still = u.swing == t || u.windup > 0 && u.stun > t;
        Some(Pose {
            at: 20. + 19. * share,
            pace: if still { 0. } else { 19. / period },
            yaw: u.yaw,
            lands: !calls && u.windup == 0 && t == u.swing + windup,
        })
    }
}
#[cfg(test)]
mod tests;
