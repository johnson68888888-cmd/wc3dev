//! Clip times, contacts and effects share one clock. Zones that have already appeared outlive a slain caster.
use super::*;
use crate::math;
#[derive(Clone, Copy)]
pub enum Contact {
    Main(usize),
    After(usize),
    Pass { j: usize, back: bool },
    Pull,
}
impl Rite {
    fn cannon_contacts(c: &Council, hits: &[f32], age: u32, list: &mut Vec<Contact>) {
        use Contact::*;
        for (k, &t) in hits.iter().enumerate() {
            if k < 2 {
                if age == step(t) {
                    list.push(Main(k))
                }
                continue;
            }
            let duration = if k == 2 { c.beats.flight } else { c.beats.back };
            for i in 0..8 {
                if age == step(t) + step(duration * (i as f32 + 0.5) / 8.) {
                    list.push(Pass { j: if k == 2 { i } else { 7 - i }, back: k != 2 })
                }
            }
        }
    }
    fn schedule(&self, c: &Council, age: u32, list: &mut Vec<Contact>) {
        use Contact::*;
        let clip = &c.forms[self.form].clips[self.clip];
        let hits = &clip.hits;
        let phase = age.saturating_sub(step(hits[0]));
        if self.clip == BASIC {
            for (i, &t) in hits.iter().enumerate() {
                if age == step(t) {
                    list.push(Main(i))
                }
            }
            if self.form == SLAB && age == step(hits[1]) + step(0.21) {
                list.push(After(1))
            }
            return;
        }
        if age < step(hits[0]) {
            return;
        }
        let mut at = |t: f32, contact| {
            if phase == step(t) {
                list.push(contact)
            }
        };
        match self.form {
            SLAB => {
                at(c.slab.heave, Main(0));
                at(c.slab.slam, Main(1))
            }
            SUNDER => {
                at(0., Main(0));
                at(c.fault.slam, Main(1))
            }
            VIGIL => {
                at(c.vigil.lands, Main(0));
                at(c.vigil.breaks, Main(1))
            }
            JAWS => {
                at(c.jaws.bite, Main(0));
                if phase >= step(c.jaws.opens) && phase <= step(c.jaws.still) {
                    list.push(Pull)
                }
            }
            CANNON => Self::cannon_contacts(c, hits, age, list),
            _ => {}
        }
    }
    pub fn limit(&self, c: &Council) -> u32 {
        let clip = &c.forms[self.form].clips[self.clip];
        if self.clip == ULT {
            step(clip.seconds.max(clip.hits[0] + if self.form == VIGIL { 4. } else { 4.8 }))
        } else {
            step(clip.seconds)
        }
    }
}
impl State {
    pub fn begin_rite(&mut self, r: &Rules, a: &mut Lord, clip: usize, number: usize) {
        let form = &r.war.forms[a.form];
        let d = &form.clips[clip];
        let reach = math::sqrt(a.last.dist2(a.target)) / form.scale;
        let range = match a.form {
            SLAB => reach.clamp(r.war.slab.near, r.war.slab.far),
            JAWS => reach.clamp(r.war.jaws.near, r.war.jaws.far),
            _ => reach,
        };
        let target = if clip != ULT {
            a.target
        } else if matches!(a.form, SUNDER | CANNON) {
            a.last
        } else {
            a.last.along(a.yaw, range * form.scale)
        };
        let might = r.war.hard.might[self.war.tier] * (1. + r.war.bond.might * number.saturating_sub(1) as f32);
        self.emit(Event::Rite { actor: a.id, form: a.form, clip });
        self.war.serial += 1;
        self.war.rites.push(Rite {
            seat: a.seat,
            id: self.war.serial,
            form: a.form,
            clip,
            start: self.step,
            origin: a.last,
            target,
            yaw: a.yaw,
            might,
            ..Rite::default()
        });
        a.clip = clip;
        a.start = self.step;
        let rest = if a.wrath > self.step { form.rest / (1. + r.war.bond.haste) } else { form.rest };
        a.ready = self.step + step(d.seconds + rest);
        if clip == ULT {
            a.next = self.step + step(d.wait)
        }
    }
}
impl Sim {
    pub fn run_rites(&mut self, r: &Rules) {
        let t = self.s.step;
        let mut rites = std::mem::take(&mut self.s.war.rites);
        let mut events = Vec::new();
        for rite in &mut rites {
            let age = t - rite.start;
            let c = &r.war;
            let f = &c.forms[rite.form];
            let clip = &f.clips[rite.clip];
            if age == 0 {
                continue;
            }
            let fixed = step(clip.hits[0]);
            if age <= fixed
                && let Some(actor) = self.s.war.actors.iter().find(|a| a.form == rite.form && a.clip != DEATH)
            {
                rite.yaw = actor.yaw;
                if rite.clip == ULT && matches!(rite.form, SLAB | JAWS | VIGIL) {
                    self.follow_mark(r, rite, actor)
                }
            }
            for (idx, (s, _)) in clip.sounds.iter().enumerate() {
                if age != step(*s).max(1) {
                    continue;
                }
                let p = if age < fixed { rite.origin } else { rite.target };
                self.s.emit(Event::Beat { p, form: rite.form, clip: rite.clip, index: idx });
            }
            rite.schedule(c, age, &mut events);
            for event in events.drain(..) {
                self.contact(r, rite, event);
            }
        }
        rites.retain(|q| t - q.start < q.limit(&r.war));
        self.s.war.rites = rites;
    }
    fn follow_mark(&self, r: &Rules, a: &mut Rite, actor: &Lord) {
        let Some(&j) = self.near.index_of(&actor.mark) else { return };
        let p = self.s.units[j].pos;
        let c = &r.war;
        let scale = c.forms[a.form].scale;
        let dist = math::sqrt(p.dist2(a.origin)) / scale;
        let span = match a.form {
            SLAB => dist.clamp(c.slab.near, c.slab.far),
            JAWS => dist.clamp(c.jaws.near, c.jaws.far),
            _ => dist.min(26.),
        };
        a.target = a.origin.along(a.yaw, span * scale)
    }
}
