//! One persistent brain per champion, only the active cast keeps hit history.
use crate::math;
mod aspect;
pub use aspect::Aspect;
pub mod defs;
mod duel;
mod impact;
mod mind;
#[cfg(test)]
mod tests;
use crate::{game::Sim, model::*};
use defs::*;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

const FIRE: Aspect = Aspect::Caldera;
const STAG: Aspect = Aspect::Stag;
pub(crate) const KEYS: [[&str; 3]; 2] = [["rift", "bolides", "volcano"], ["tide", "bloom", "rush"]];
#[derive(Default, Clone, Copy, Deserialize, Serialize)]
pub struct Condition {
    pub sunder: u32,
    pub casting: u32,
    pub drain: f32,
    /// Wounds a veil still takes in its place.
    #[serde(default, skip_serializing_if = "none")]
    pub guard: f32,
    /// Another body follows this one: no blow is great enough to end it before.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub second: bool,
    /// Behind a wall of light until this step, and what the wall held back since it was last asked.
    #[serde(default, skip_serializing_if = "never")]
    pub cover: u32,
    #[serde(default, skip_serializing_if = "none")]
    pub held: f32,
    /// Only an image of this fighter.
    #[serde(default, skip_serializing_if = "never")]
    pub echo: u32,
    /// Under a shield of the sky forge until this step, and what the shield took since it was last asked.
    #[serde(default, skip_serializing_if = "never")]
    pub screen: u32,
    #[serde(default, skip_serializing_if = "none")]
    pub screened: f32,
    /// Slowed by current until this step.
    #[serde(default, skip_serializing_if = "never")]
    pub shocked: u32,
}
fn never(v: &u32) -> bool {
    *v == 0
}

#[derive(Clone, Default, Deserialize, Serialize)]
#[serde(default)]
pub struct Ancient {
    pub id: u32,
    pub kind: Aspect,
    round: usize,
    rest: u32,
    ready: [u32; 3],
    cast: Option<Casting>,
    heat: BTreeMap<u32, (u32, u32)>,
    marked: Vec<u32>,
}
#[derive(Clone, Default, Deserialize, Serialize)]
struct Casting {
    slot: usize,
    start: u32,
    origin: P,
    yaw: f32,
    run: f32,
    hit: BTreeSet<u32>,
}
fn local(p: P, yaw: f32, q: P) -> (f32, f32) {
    let (s, c) = math::sin_cos(yaw);
    let (x, z) = (q.0 - p.0, q.1 - p.1);
    (x * c - z * s, x * s + z * c)
}
impl Wilderness {
    pub(crate) fn spell(&self, kind: Aspect, slot: usize) -> &Spell {
        if kind == FIRE { &self.fire[slot] } else { &self.stag[slot] }
    }
}
impl State {
    pub fn restore_champions(&mut self, r: &Rules) -> bool {
        let mut seen = BTreeSet::new();
        for a in &self.wilderness {
            if !a.kind.active()
                || a.round >= 3
                || !seen.insert(a.id)
                || !self.units.iter().any(|b| b.id == a.id && r.units[b.k].wild == a.kind)
            {
                return false;
            }
            if let Some(c) = &a.cast
                && (c.slot >= 3
                    || c.start > self.step
                    || !self.inside(c.origin)
                    || c.run < 0.
                    || c.run > r.wild.stag[2].run
                    || c.hit.len() > MAX_BODIES
                    || self.step - c.start > ticks(r.wild.spell(a.kind, c.slot).duration))
            {
                return false;
            }
        }
        for b in &self.units {
            if !(0. ..=1.).contains(&b.condition.drain) {
                return false;
            }
            let kind = r.units[b.k].wild;
            if kind.active() && b.alive() && !seen.contains(&b.id) {
                self.wilderness.push(Ancient::new(b.id, kind))
            }
        }
        true
    }
    /// The frame of a cast and how many frames it moved since the step before.
    pub fn ancient_pose(&self, r: &Rules, id: u32) -> Option<(f32, f32)> {
        let a = self.wilderness.iter().find(|a| a.id == id)?;
        let c = a.cast.as_ref()?;
        let d = r.wild.spell(a.kind, c.slot);
        let age = (self.step - c.start) as usize;
        let at = |age: usize| {
            let u = if d.poses.is_empty() { age as f32 * DT / d.duration } else { d.poses[age.min(d.poses.len() - 1)] };
            19. * u.clamp(0., 1.)
        };
        let now = at(age);
        Some((80. + 20. * c.slot as f32 + now, now - at(age.saturating_sub(1))))
    }
    pub fn ancient_info(&self, r: &Rules) -> Vec<serde_json::Value> {
        self.wilderness.iter().filter_map(|a|{
 let b=self.units.iter().find(|b|b.id==a.id&&b.alive())?;
 if !self.friendly(b.seat)&&!self.visible(b.pos){return None}
 Some(serde_json::json!({"p":b.pos,"id":b.id,"k":b.k,"kind":r.units[b.k].wild,"active":!b.asleep,"hp":b.hp/b.max,
 "slot":a.cast.as_ref().map_or(-1,|c|c.slot as i32),"ally":self.friendly(b.seat),"ready":a.ready,"rest":a.rest}))
 }).collect()
    }
}
impl Ancient {
    /// Read the aura's actual targets. A sleeping lord can still hold counters from a previous step.
    pub(crate) fn scorching(&self, id: u32, step: u32) -> bool {
        self.heat.get(&id).is_some_and(|&(seen, _)| seen == step)
    }

    pub(crate) fn ongoing(&self, s: &State, r: &Rules) -> Option<crate::events::Message> {
        let c = self.cast.as_ref()?;
        let b = s.units.iter().find(|u| u.alive() && u.id == self.id)?;
        let life = ticks(r.wild.spell(self.kind, c.slot).duration + 1.25);
        let skill = Act::Wild { actor: self.id, aspect: self.kind, slot: c.slot };
        let cast = crate::events::Cast {
            skill,
            seat: b.seat,
            p: c.origin,
            q: c.origin.along(c.yaw, c.run.max(1.)),
            radius: c.run,
            life,
        };
        Some(crate::events::Message { step: c.start, event: Event::Resumed(cast) })
    }
    pub fn new(id: u32, kind: Aspect) -> Self {
        Self { id, kind, ..Self::default() }
    }
    /// In the laboratory only the asked spell comes, as often as it can.
    pub fn at_it(&self) -> bool {
        self.cast.is_some()
    }
    pub fn rehearse(&mut self, t: u32, slot: Option<usize>) {
        self.ready = [u32::MAX; 3];
        match slot {
            Some(k) if k < 3 => {
                self.ready[k] = 0;
                self.round = k
            }
            _ => self.rest = t + 9,
        }
    }
    fn end(&mut self, s: &mut State, d: &Wilderness) {
        if let Some(c) = self.cast.take()
            && (s.step - c.start) as f32 * DT < d.spell(self.kind, c.slot).contact
        {
            s.emit(Event::Interrupted { actor: self.id, start: c.start });
        }
        self.rest = s.step + ticks(if self.kind == FIRE { d.forge.recover } else { d.choose.recover })
    }
}
fn none(v: &f32) -> bool {
    *v == 0.
}
impl Sim {
    pub fn wild_step(&mut self, r: &Rules) {
        if self.s.wilderness.is_empty() {
            return;
        }
        let mut active = std::mem::take(&mut self.s.wilderness);
        for a in &mut active {
            for id in a.marked.drain(..) {
                if let Some(&j) = self.near.index_of(&id) {
                    self.s.units[j].condition.drain = 0.
                }
            }
        }
        active.retain_mut(|a| {
            let Some(&j) = self.near.index_of(&a.id) else {
                a.end(&mut self.s, &r.wild);
                return false;
            };
            let b = self.s.units[j];
            if !b.alive() {
                a.end(&mut self.s, &r.wild);
                return false;
            }
            if !b.asleep {
                self.ancient_aura(r, a, b)
            }
            if b.asleep || b.stun > self.s.step || b.rise > self.s.step {
                if a.cast.is_some() {
                    a.end(&mut self.s, &r.wild);
                    self.s.units[j].condition.casting = 0
                }
                return true;
            }
            if a.cast.is_none() && self.s.step >= a.rest && b.goal.is_none() && b.windup == 0 {
                self.choose_spell(r, a, b)
            }
            if let Some(c) = a.cast.as_mut() {
                let d = r.wild.spell(a.kind, c.slot);
                let age = self.s.step - c.start;
                let u = &mut self.s.units[j];
                u.yaw = c.yaw;
                u.swing = 0;
                u.condition.casting = c.start + ticks(d.duration);
                for (index, (at, _)) in d.sound.iter().enumerate() {
                    if age == math::ceil(*at * HZ as f32) as u32 {
                        self.s.emit(Event::Contact { p: b.pos, aspect: a.kind, slot: c.slot, index })
                    }
                }
                self.ancient_contact(r, j, a.kind, c);
                if age >= ticks(d.duration) {
                    a.end(&mut self.s, &r.wild)
                }
            }
            true
        });
        self.s.wilderness = active;
    }
}
