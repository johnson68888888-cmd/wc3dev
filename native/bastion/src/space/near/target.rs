//! Whom a weapon or a raider goes for. In the middle of a phase the quads of the cells rule out whoever is further
//! than the best found so far. The order of the visit decides between two at the same distance.
use super::quads::{lanes, tag, wide};
use super::*;
#[cfg(test)]
use crate::math;
use crate::space::reach::{self, Girth};
use glam::Vec4;

/// A search for the nearest target. Whoever is about to strike the seeker goes before all others.
struct Seek<'a> {
    r: &'a Rules,
    units: &'a [Body],
    cloaked: &'a [u32; crate::seats::CAPACITY],
    p: P,
    at: (Vec4, Vec4),
    reach: Reach,
    mask: u16,
    /// The seeker, if it defends itself, and the step.
    defend: (u32, u32),
    best: f32,
    out: Option<usize>,
    retaliating: bool,
}
impl Seek<'_> {
    fn consider(&mut self, j: usize) {
        let u = &self.units[j];
        if !u.seat.in_set(self.mask) || !u.alive() || u.id == self.cloaked[u.seat.index()] {
            return;
        }
        let (me, now) = self.defend;
        let threat = me != 0 && u.victim == me && (u.windup != 0 || u.cool > now);
        if self.retaliating && !threat {
            return;
        }
        let limit = if threat != self.retaliating { self.reach.range } else { self.best };
        let (dist2, body) = (self.p.dist2(u.pos), self.reach.body(self.r, u.k));
        if reach::beyond(dist2, limit, body) {
            return;
        }
        let d = reach::gap(dist2, body);
        if d <= limit && (self.reach.min <= 0. || d >= self.reach.min) {
            self.retaliating = threat;
            self.best = d;
            self.out = Some(j)
        }
    }
    /// How far a body of this cell may stand and still be chosen, if any may.
    fn limit(&self, group: &Group) -> Option<f32> {
        let threats = self.defend.0 != 0 && tag(self.defend.0) & group.threats != 0;
        if self.retaliating && !threats {
            return None;
        }
        let limit = if threats && !self.retaliating { self.reach.range } else { self.best };
        (!reach::beyond(group.dist2(self.p), limit, group.widest)).then_some(limit)
    }
    /// The lanes worth a closer look. No girth is wider than the body itself.
    fn close(&self, q: &Quad, limit: f32) -> u64 {
        let radius = if self.reach.girth == Girth::None { Vec4::ZERO } else { q.radius() };
        let far = Vec4::splat(limit) + radius;
        q.dist2(self.at).cmple(far * far * 1.0001 + Vec4::splat(1e-6)).bitmask().into()
    }
}
/// The squared distances a raider still cares for: of anybody, and of those who draw him on themselves.
pub struct Hunt {
    pub any: f32,
    pub lure: f32,
}
impl Nearby {
    pub fn nearest_for(
        &self,
        r: &Rules,
        units: &[Body],
        p: P,
        reach: Reach,
        mask: u16,
        defend: (u32, u32),
    ) -> Option<usize> {
        let (at, best, out, retaliating) = (wide(p), reach.range, None, false);
        let mut seek = Seek { r, units, cloaked: &self.cloaked, p, at, reach, mask, defend, best, out, retaliating };
        self.region(p, reach.range + reach.widest(r), |c| {
            if c.mask & mask == 0 {
                return true;
            }
            if !self.surveyed {
                for &i in &self.order[c.first as usize..c.end as usize] {
                    seek.consider(i as usize)
                }
                return true;
            }
            let group = &self.groups[c.rank as usize];
            if let Some(limit) = seek.limit(group) {
                for q in self.quads(c, group) {
                    for lane in lanes(seek.close(q, limit)) {
                        if q.seats[lane].in_set(mask) {
                            seek.consider(q.rows[lane] as usize)
                        }
                    }
                }
            }
            true
        });
        seek.out
    }
    /// Shows `f` whoever of `mask` may still matter to the hunt, with the squared distance. `f` narrows the hunt.
    pub fn prowl(&self, p: P, radius: f32, mask: u16, mut hunt: Hunt, mut f: impl FnMut(&mut Hunt, usize, f32)) {
        assert!(self.surveyed, "a hunt outside the march");
        let at = wide(p);
        self.region(p, radius, |c| {
            if c.mask & mask == 0 {
                return true;
            }
            let group = &self.groups[c.rank as usize];
            if group.dist2(p) > if group.lures { hunt.any.max(hunt.lure) } else { hunt.any } {
                return true;
            }
            for q in self.quads(c, group) {
                let d2 = q.dist2(at);
                let mut close = d2.cmple(Vec4::splat(hunt.any)).bitmask();
                if q.lures != 0 {
                    close |= d2.cmple(Vec4::splat(hunt.lure)).bitmask() & u32::from(q.lures)
                }
                for lane in lanes(close.into()) {
                    if !q.seats[lane].in_set(mask) {
                        continue;
                    }
                    f(&mut hunt, q.rows[lane] as usize, d2.to_array()[lane]);
                    // Nobody can come between him and the one he stands on.
                    if hunt.lure <= 0.01 {
                        return false;
                    }
                }
            }
            true
        });
    }
}

#[test]
fn a_survey_follows_changed_attackers_and_knockback_without_changing_tie_order() {
    let (r, mut g) = crate::tests::setup();
    g.start(&r, 19, 1., true);
    let s = &mut g.s;
    let near = &mut g.near;
    near.rebuild(&s.units);
    // Abilities can move or kill an actor after the spatial index has already been rebuilt.
    for (i, u) in s.units.iter_mut().enumerate().step_by(11) {
        u.pos = u.pos.offset(3., 5.);
        if i.is_multiple_of(7) {
            u.hp = 0.
        }
    }
    let id = s.units[0].id;
    let owner = s.units[0].seat;
    let mask = s.teams.foes(owner);
    let target = s.units.iter().position(|u| u.alive() && u.seat.in_set(mask)).unwrap();
    let v = &mut s.units[target];
    v.cool = 120;
    let first = v.pos;
    near.survey(&r, &s.units, 20);
    s.units[target].victim = id;
    near.update_mark(target, &s.units[target], 20);
    let p = first.offset(7., 0.);
    assert_eq!(near.nearest_for(&r, &s.units, p, Reach::to(22.), mask, (id, 20)), Some(target));
    for u in s.units.iter().take(4000).step_by(7) {
        for (range, min) in [(0., 0.), (3., 0.), (12., 0.), (22., 6.)] {
            let reach = Reach { min, ..Reach::to(range) };
            let query = |n: &Nearby| n.nearest_for(&r, &s.units, u.pos, reach, mask, (u.id, 20));
            let optimized = query(near);
            near.surveyed = false;
            assert_eq!(optimized, query(near));
            near.surveyed = true;
        }
    }
}

#[test]
fn a_hunt_ends_at_the_same_prey_as_a_look_at_everybody() {
    let (r, _) = crate::tests::setup();
    let mut g = crate::traces::Scene::Mass.start(&r);
    for _ in 0..30 {
        g.step(&r)
    }
    g.near.rebuild(&g.s.units);
    g.near.survey(&r, &g.s.units, g.s.step);
    let taunt = r.units[UnitKind::GUARD].taunt;
    let (mut lured, mut others) = (0, 0);
    for u in g.s.units.iter().filter(|u| u.alive() && !g.s.teams.guided(u.seat)) {
        let foes = g.s.teams.foes(u.seat);
        let (mut any, mut lure) = ((math::square(r.zombie.sol_range), 0), (taunt * taunt, 0));
        // In the order of the cells the last of two at the same distance counts.
        g.near.matching(u.pos, r.zombie.sol_range.max(r.studies.fx.shield.taunt), foes, |i| {
            let v = &g.s.units[i];
            let d = u.pos.dist2(v.pos);
            if v.seat.in_set(foes) && v.alive() {
                if v.k == UnitKind::GUARD && d <= lure.0 {
                    lure = (d, v.id)
                }
                if d <= any.0 {
                    any = (d, v.id)
                }
            }
            true
        });
        let prey = if lure.1 != 0 { lure.1 } else { any.1 };
        assert_eq!(g.hunt_target(&r, u.seat, u.pos), prey, "{}", u.id);
        lured += u32::from(lure.1 != 0);
        others += u32::from(lure.1 == 0 && prey != 0);
    }
    assert!(lured > 100 && others > 20, "{lured} {others}")
}
