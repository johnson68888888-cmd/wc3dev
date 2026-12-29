//! Choose by the actual strike mask. Allied stags count bodies, wild ones weigh a hero as a squad.
use super::*;
use crate::math;
use crate::space::reach::Reach;
use std::f32::consts::FRAC_PI_2;
impl Sim {
    pub(super) fn choose_spell(&mut self, r: &Rules, a: &mut Ancient, b: Body) {
        let w = &r.wild;
        let t = self.s.step;
        if a.kind == STAG && (!t.is_multiple_of(w.choose.think) || a.ready.iter().all(|n| *n > t)) {
            return;
        }
        let reach = if a.kind == FIRE { w.forge.reach } else { w.stag[0].far + 1. };
        // Whoever fights for a player reaches to the body, a wild one to the middle.
        let reach = if self.s.teams.guided(b.seat) { Reach::of(&r.units[b.k], reach) } else { Reach::bare(reach) };
        let Some(j) = self.near.nearest(r, &self.s.units, b.pos, reach, self.s.teams.foes(b.seat)) else { return };
        let p = self.s.units[j].pos;
        let yaw = b.pos.aim(p);
        let (slot, yaw, run) = if a.kind == FIRE {
            if !self.clear_shot(r, b.pos, p) {
                return;
            }
            let slot = a.round;
            a.round = (a.round + 1) % 3;
            let adjust = if slot == 0 {
                math::asin((-w.rift.x * w.scale / math::sqrt(b.pos.dist2(p)).max(1.)).min(0.63))
            } else {
                0.
            };
            (slot, yaw + adjust, 0.)
        } else {
            let Some(pick) = self.stag_choice(r, a, b, p) else { return };
            pick
        };
        let d = w.spell(a.kind, slot);
        a.ready[slot] = t + ticks(d.cooldown);
        self.s.events.push(
            t,
            Event::Cast(crate::events::Cast {
                skill: Act::Wild { actor: b.id, aspect: a.kind, slot },
                seat: b.seat,
                p: b.pos,
                q: b.pos.along(yaw, run.max(1.)),
                radius: run,
                life: ticks(d.duration + 1.25),
            }),
        );
        a.cast = Some(Casting { slot, start: t, origin: b.pos, yaw, run, ..Default::default() });
    }
    fn stag_choice(&self, r: &Rules, a: &Ancient, b: Body, p: P) -> Option<(usize, f32, f32)> {
        let w = &r.wild;
        let yaw = b.pos.aim(p);
        let clear = self.clear_shot(r, b.pos, p);
        if self.s.teams.guided(b.seat) && !clear {
            return None;
        }
        let run =
            if self.s.teams.guided(b.seat) && a.ready[2] <= self.s.step { self.path_length(w, b, yaw) } else { 0. };
        // The laboratory shows a move however few stand where it strikes.
        if let Some(k) = self.lab.as_ref().and_then(|l| l.slot()).filter(|&k| k < 3 && a.ready[k] <= self.s.step) {
            let run = if k == 2 { self.path_length(w, b, yaw).max(w.choose.clear) } else { 0. };
            return Some((k, yaw, run));
        }
        let mut total = [0; 3];
        let mut crowd = vec![];
        let reach = w.stag[0].far + 1.;
        self.near.visit(b.pos, reach, |i| {
            let u = self.s.units[i];
            if !self.s.teams.hostile(b.seat, u.seat) || !u.alive() || u.pos.dist2(b.pos) > reach * reach {
                return true;
            }
            let weight = if self.s.teams.guided(b.seat) {
                1
            } else if u.hero() {
                w.choose.hero
            } else {
                r.units[u.k].pop.max(1)
            };
            let (x, z) = local(b.pos, yaw, u.pos);
            for (k, n) in total.iter_mut().enumerate() {
                if w.arrival(STAG, k, x, z, run).is_some() {
                    *n += weight
                }
            }
            if !self.s.teams.guided(b.seat) {
                crowd.push((u.pos, weight))
            }
            true
        });
        for k in [1, 0, 2] {
            if a.ready[k] > self.s.step || (k == 0 && !clear) {
                continue;
            }
            if k == 2 && !self.s.teams.guided(b.seat) {
                return self.rush_target(w, b, &crowd);
            }
            if total[k] >= w.stag[k].crowd {
                return Some((k, yaw, if k == 2 { run } else { 0. }));
            }
        }
        None
    }
    fn rush_target(&self, w: &Wilderness, b: Body, crowd: &[(P, i32)]) -> Option<(usize, f32, f32)> {
        let d = &w.stag[2];
        let mut best = d.crowd - 1;
        let mut target = None;
        for &(p, _) in crowd {
            let dist = p.dist2(b.pos);
            if dist < math::square(w.choose.far) || dist > math::square(d.chest + d.run) {
                continue;
            }
            let count = crowd.iter().filter(|v| v.0.dist2(p) <= math::square(w.choose.knot)).map(|v| v.1).sum();
            if count > best {
                best = count;
                target = Some(p)
            }
        }
        let yaw = b.pos.aim(target?);
        let run = self.path_length(w, b, yaw);
        (run > 0.).then_some((2, yaw, run))
    }
    fn path_length(&self, w: &Wilderness, b: Body, yaw: f32) -> f32 {
        let max = w.stag[2].run;
        for i in 1..=((max + 1.) * 4.) as i32 {
            let dist = i as f32 * 0.25;
            let p = b.pos.along(yaw, dist);
            if [-1.2, -0.6, 0., 0.6, 1.2].iter().any(|&dx| !self.field.pass(p.along(yaw + FRAC_PI_2, dx), b.seat)) {
                let available = math::floor(dist - 0.25) - 1.;
                return if available < w.choose.clear { 0. } else { available };
            }
        }
        max
    }
}
