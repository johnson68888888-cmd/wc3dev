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
            .filter(|a| self.seal.freed==0 || self.visible(a.last))
            .map(|a| {
                json!({
                 "form":a.form,"id":a.id,"growth":self.emergence(r,a),"hp":a.hp,"max":a.max,"p":a.last,"prev":a.prev,"yaw":a.yaw,"turn":a.old_yaw,
                 "clip":a.clip,"start":a.start,"rage":self.raging(a.id),"count":self.tally(a.id),"hurt":a.hurt,"cd":a.next.saturating_sub(self.step)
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
impl Sim {
    pub fn support(&self, r: &Rules, u: &Body) -> f32 {
        let mut high = u.lift.y(self.s.step);
        if self.s.war.rites.is_empty() {
            return high;
        }
        for a in &self.s.war.rites {
            if !self.s.teams.hostile(a.seat, u.seat) || a.clip != ULT || !matches!(a.form, SLAB | JAWS) {
                continue;
            }
            let f = &r.war.forms[a.form];
            let t = (self.s.step - a.start) as f32 * DT - f.clips[ULT].hits[0];
            let d = u.pos.dist2(a.target);
            if a.form == SLAB && t > 0.55 && t < r.war.slab.slam && d < 55. {
                let (s, c) = math::sin_cos(a.yaw);
                let x = (u.pos.0 - a.target.0) / f.scale;
                let z = (u.pos.1 - a.target.1) / f.scale;
                let data = &r.war.slab;
                if (x * s + z * c).abs() > data.long || (x * c - z * s).abs() > data.wide {
                    continue;
                }
                let age = (t - data.heave).max(0.);
                let rise = ((t - 0.55) / 0.8).clamp(0., 1.);
                let fall = ((age - 0.64) / 0.25).clamp(0., 1.);
                let ground =
                    (0.42 * rise + (data.high - 0.42) * (1. - math::exp(-age * 13.))) * (1. - math::powf(fall, 2.8));
                high = high.max(f.scale * ground);
            }
            if a.form == JAWS && t > 1.56 && t < r.war.jaws.bite + 0.1 {
                let r2 = math::square(r.war.jaws.r * f.scale);
                if d < r2 {
                    high -= 0.63 * (0.5 * d / r2 - 1.).abs() * ((t - 1.56) / 1.1).clamp(0., 1.)
                }
            }
        }
        high
    }
}
