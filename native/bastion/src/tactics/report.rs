//! Report group membership during the existing HUD traversal. Only one selected path is needed by the map.
use super::*;
use serde_json::{Value, json};
#[derive(Default)]
pub struct Roster {
    counts: [u32; 9],
    picked: [u32; 9],
    life: [[f32; 2]; 9],
    kinds: [std::collections::BTreeMap<crate::kinds::UnitKind, u32>; 9],
    x: f32,
    z: f32,
    first: u32,
    inspect: Value,
    /// Queued ways of the chosen, each from where its fighter stands: `[x, z, x, z…]`.
    trails: Vec<Vec<f32>>,
    legs: usize,
    /// A company shares its targets, so the last one looked up is usually the next one too.
    seen: (u32, P),
}
/// The picture shows this many stretches of queued way at most.
const LEGS: usize = 512;
impl Roster {
    fn inspect_unit(&mut self, g: &Sim, r: &Rules, u: &Body) {
        let s = &g.s;
        let d = &r.units[u.k];
        self.inspect = json!({"id":u.id,
                    "seat":u.seat,
                    "hostile":s.enemy(u.seat),
                    "k":u.k,
                    "hp":u.hp,
                    "max":u.max,
                    "pos":u.pos,
       "height":g.unit_height(r,u),"asleep":u.asleep,"stun":u.stun.saturating_sub(s.step),
       "fire":u.burn,"camp":u.camp,"armor":d.armor+u.growth*r.wave.armor_per_wave,
       "damage":d.damage*u.power.max(1.)*(1.+u.growth*s.wave_growth(r).1),
       "range":d.range.max(d.body+r.zombie.reach_soldier),
       "cool":u.cool.saturating_sub(s.step),"speed":d.speed});
        if let Some(c) = &s.seats[u.seat].colony {
            self.inspect["mutations"] = json!(c.research.done.iter().map(|&k| k as usize).collect::<Vec<_>>());
        }
    }
    pub fn include(&mut self, g: &Sim, r: &Rules, u: &Body, marked: bool) {
        let s = &g.s;
        if !(s.controls(u.seat)) {
            if g.ui.inspect == u.id && s.player_visible(u) {
                self.inspect_unit(g, r, u)
            }
            return;
        }
        if marked {
            self.x += u.pos.0;
            self.z += u.pos.1;
            if self.first == 0 {
                self.first = u.id
            }
            if self.legs < LEGS
                && let Some(p) = s.tactics.plans.get(&u.id)
                && !p.queue.is_empty()
            {
                let mut way = vec![u.pos.0, u.pos.1];
                for item in std::iter::once(&p.current).chain(&p.queue) {
                    let mut q = item.anchor;
                    if item.kind == Intent::Focus {
                        if self.seen.0 != item.mark {
                            let body = s.units.iter().find(|u| u.id == item.mark && u.alive() && s.visible(u.pos));
                            self.seen = (item.mark, body.map_or(q, |u| u.pos))
                        }
                        q = self.seen.1
                    }
                    way.extend([q.0, q.1]);
                    self.legs += 1;
                }
                self.trails.push(way)
            }
        }
        let mut mask = g.ui.squads.get(&u.id).copied().unwrap_or(0) & 511;
        while mask != 0 {
            let index = mask.trailing_zeros() as usize;
            self.counts[index] += 1;
            self.picked[index] += marked as u32;
            self.life[index][0] += u.hp;
            self.life[index][1] += u.max;
            *self.kinds[index].entry(u.k).or_default() += 1;
            mask &= mask - 1;
        }
    }
    fn inspect_site(&mut self, g: &Sim, r: &Rules) {
        let s = &g.s;
        if g.ui.inspect != 0
            && self.inspect.is_null()
            && let Some(b) = s.sites.iter().find(|b| b.id == g.ui.inspect && b.hp > 0. && s.sees_site(r, b))
        {
            let tech = &s.seats[b.seat].tech;
            let d = b.spec(r, tech);
            self.inspect = json!({"building":true,
                "id":b.id,
                "seat":b.seat,
                "k":b.k,
                "hp":b.hp,
                "max":b.max_hp(r,tech),
                "pos":b.p,
                "hostile":s.enemy(b.seat),"ally":s.friendly(b.seat),"armor":d.armor,"damage":d.damage,"range":d.range,
                "ready":b.ready(),"crew":b.crew.len()});
            if let Some(c) = &s.seats[b.seat].colony
                && let Some(j) = c.research.jobs.iter().find(|j| j.pool == b.id)
            {
                self.inspect["study"] = json!({"row":j.kind as usize,"left":j.end.saturating_sub(s.step)});
            }
            if let Some(c) = &s.seats[b.seat].colony
                && let Some(work) = c.rite_at(r, b.id, s.step)
            {
                self.inspect["rite"] = work;
            }
        }
    }
    pub fn show(mut self, g: &Sim, r: &Rules, n: usize) -> Value {
        let s = &g.s;
        self.inspect_site(g, r);
        let mut target = 0;
        let mut line = vec![];
        if let Some(p) = s.tactics.plans.get(&self.first) {
            if p.current.kind == Intent::Focus {
                target = p.current.mark;
            }
            for item in std::iter::once(&p.current).chain(&p.queue) {
                let mut q = item.anchor;
                if item.kind == Intent::Focus
                    && let Some(target) = s.units.iter().find(|u| u.id == item.mark && u.alive() && s.visible(u.pos))
                {
                    q = target.pos
                }
                line.push(json!([item.kind, q.0, q.1]));
            }
            if p.current.kind == Intent::Patrol {
                line.push(json!([Intent::Patrol, p.back.anchor.0, p.back.anchor.1]))
            }
        }
        let life = self.life.map(|[now, most]| now / most.max(1.));
        let kinds = self.kinds.map(|m| m.into_iter().collect::<Vec<_>>());
        let d = n.max(1) as f32;
        for b in s.sites.iter().filter(|b| b.seat == s.acting && b.hp > 0.) {
            let mut mask = g.ui.squads.get(&b.id).copied().unwrap_or(0) & 511;
            while mask != 0 {
                let index = mask.trailing_zeros() as usize;
                self.counts[index] += 1;
                self.picked[index] += g.ui.wards.contains(&b.id) as u32;
                mask &= mask - 1;
            }
        }
        json!({"wards":g.ui.wards,
            "lead":g.ui.lead,
            "groups":self.counts,
            "target":target,
            "marked":self.picked,
            "life":life,
            "kinds":kinds,
            "inspect":self.inspect,
            "center":[self.x/d,self.z/d],
            "line":line,
            "trails":self.trails})
    }
}
