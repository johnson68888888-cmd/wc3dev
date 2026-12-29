//! Keep the simulation's actor IDs in saves. The presentation receives five poses and bounded omen rows.
use super::*;
use crate::math;
use serde_json::{Value, json};
impl State {
    pub fn watch(&self, r: &Rules) -> Value {
        let w = &self.war;
        let actors: Vec<_> = w
            .actors
            .iter()
            .filter(|a| self.seal.freed == 0 || self.visible(a.last))
            .map(|a| {
                json!({
                 "form":a.form,
                 "id":a.id,
                 "growth":self.emergence(r,a),
                 "hp":a.hp,
                 "max":a.max,
                 "p":a.last,
                 "prev":a.prev,
                 "yaw":a.yaw,
                 "turn":a.old_yaw,
                 "clip":a.clip,
                 "start":a.start,
                 "rage":self.raging(a.id),
                 "count":self.tally(a.id),
                 "hurt":a.hurt,
                 "cd":a.next.saturating_sub(self.step)
                })
            })
            .collect();
        let rites: Vec<_> = w
            .rites
            .iter()
            .filter(|a| self.seal.freed == 0 || self.visible(a.origin) || self.visible(a.target))
            .map(|a| {
                json!({
                 "form":a.form,"id":a.id,"start":a.start,"clip":a.clip,"origin":a.origin,"target":a.target,"yaw":a.yaw
                })
            })
            .collect();
        json!({"mode":w.mode,"actors":actors,"rites":rites,"strikes":w.strikes,"losses":w.losses,"wounds":w.wounds})
    }
}

#[derive(Clone, Copy)]
enum Shape {
    Slab { s: f32, c: f32, scale: f32, long: f32, wide: f32, top: f32 },
    Jaws { r2: f32, depth: f32 },
}
#[derive(Clone, Copy)]
struct Shift {
    seat: SeatId,
    p: P,
    shape: Shape,
}
/// The slab and jaws share a clock across all the bodies on them.
pub(crate) struct Floor(Vec<Shift>);
impl Default for Floor {
    fn default() -> Self {
        Self(Vec::with_capacity(MAX_RITES))
    }
}
impl Floor {
    pub(crate) fn prepare(&mut self, state: &State, r: &Rules) {
        self.0.clear();
        self.0.extend(state.shifts(r));
    }
    pub(crate) fn height(&self, state: &State, u: &Body) -> f32 {
        state.support(u, self.0.iter().copied())
    }
}
impl State {
    fn shifts(&self, r: &Rules) -> impl Iterator<Item = Shift> {
        self.war.rites.iter().filter_map(|a| {
            if a.clip != ULT || !matches!(a.form, SLAB | JAWS) {
                return None;
            }

            let f = &r.war.forms[a.form];
            let t = (self.step - a.start) as f32 * DT - f.clips[ULT].hits[0];
            let shape = if a.form == SLAB && t > 0.55 && t < r.war.slab.slam {
                let (s, c) = math::sin_cos(a.yaw);
                let data = &r.war.slab;
                let age = (t - data.heave).max(0.);
                let rise = ((t - 0.55) / 0.8).clamp(0., 1.);
                let fall = ((age - 0.64) / 0.25).clamp(0., 1.);
                let ground =
                    (0.42 * rise + (data.high - 0.42) * (1. - math::exp(-age * 13.))) * (1. - math::powf(fall, 2.8));
                Shape::Slab { s, c, scale: f.scale, long: data.long, wide: data.wide, top: f.scale * ground }
            } else if a.form == JAWS && t > 1.56 && t < r.war.jaws.bite + 0.1 {
                let r2 = math::square(r.war.jaws.r * f.scale);
                Shape::Jaws { r2, depth: ((t - 1.56) / 1.1).clamp(0., 1.) }
            } else {
                return None;
            };
            Some(Shift { seat: a.seat, p: a.target, shape })
        })
    }
    pub(crate) fn lift(&self, r: &Rules, u: &Body) -> f32 {
        self.support(u, self.shifts(r))
    }
    fn support(&self, u: &Body, changes: impl Iterator<Item = Shift>) -> f32 {
        let mut high = u.lift.y(self.step);
        for a in changes {
            if !self.teams.hostile(a.seat, u.seat) {
                continue;
            }
            let d = u.pos.dist2(a.p);
            match a.shape {
                Shape::Slab { s, c, scale, long, wide, top } if d < 55. => {
                    let x = (u.pos.0 - a.p.0) / scale;
                    let z = (u.pos.1 - a.p.1) / scale;
                    if (x * s + z * c).abs() > long || (x * c - z * s).abs() > wide {
                        continue;
                    }
                    high = high.max(top)
                }
                Shape::Jaws { r2, depth } if d < r2 => high -= 0.63 * (0.5 * d / r2 - 1.).abs() * depth,
                _ => {}
            }
        }
        high
    }
}
