//! Cap individual wounds, never an army's aggregate damage. Duel and regeneration timers survive a save.
use super::*;
impl Body {
    pub fn wound(
        &mut self,
        r: &Rules,
        t: u32,
        hit: impl Into<crate::waves::colony::mutations::Hit>,
        champion: bool,
        out: &mut Events,
    ) -> f32 {
        let amount = hit.into().against(r, self);
        let mut dealt = amount;
        if lord(self.k) {
            let hard = &r.war.hard;
            dealt = (amount * (1. - self.hide)).min(self.max * hard.wound);
            if champion {
                if self.limit_at <= t {
                    self.limit_at = t + step(hard.duel.within);
                    self.used = 0.;
                }
                dealt = dealt.min((self.max * hard.duel.share - self.used).max(0.));
                self.used += dealt;
            }
        }
        self.damage(t, dealt, out)
    }
}
impl Sim {
    pub fn calamities(&mut self, r: &Rules) {
        self.run_doom(r);
        if self.s.war.actors.is_empty() && self.s.war.rites.is_empty() {
            return;
        }
        let mut actors = std::mem::take(&mut self.s.war.actors);
        let t = self.s.step;
        let active =
            actors.iter().filter(|a| self.near.index_of(&a.id).is_some_and(|&j| self.s.units[j].alive())).count();
        let lost = actors.iter().filter(|a| a.clip != DEATH).count() > active;
        for a in &mut actors {
            if a.clip == DEATH {
                continue;
            }
            let entry = self.near.index_of(&a.id).copied();
            let Some(j) = entry.filter(|j| self.s.units[*j].alive()) else {
                self.end_lord(r, a);
                continue;
            };
            if lost {
                if self.s.seal.freed > 0 {
                    a.next = t + a.next.saturating_sub(t) / 2;
                }
                a.wrath = t + step(r.war.bond.wrath)
            }
            let form = a.form;
            self.lord_step(r, a, j, active);
            if self.s.seal.freed != 0 && a.form != form {
                self.s.emit(Event::Dispatch(crate::dispatch::Notice::Woken { row: slot(form), form: a.form }));
            }
        }
        actors.retain(|a| a.clip != DEATH || t - a.start < step(r.war.forms[a.form].clips[DEATH].seconds));
        self.s.war.actors = actors;
        self.run_rites(r);
    }
    // A marching soldier or a hero's follow-through can land the killing blow
    // after calamities(). Close its cast before the end-of-step snapshot.
    pub(crate) fn close_late_kills(&mut self, r: &Rules) {
        let mut actors = std::mem::take(&mut self.s.war.actors);
        let t = self.s.step;
        let mut lost = false;
        for a in &mut actors {
            if a.clip != DEATH && self.s.seal.lairs[slot(a.form)].who != a.id {
                lost = true;
                self.end_lord(r, a);
            }
        }
        if lost {
            for a in actors.iter_mut().filter(|a| a.clip != DEATH) {
                a.next = t + a.next.saturating_sub(t) / 2;
                a.wrath = t + step(r.war.bond.wrath);
            }
        }
        self.s.war.actors = actors;
    }
    fn end_lord(&mut self, r: &Rules, a: &mut Lord) {
        let t = self.s.step;
        let c = &r.war.forms[a.form].clips;
        self.s.war.rites.retain(|e| e.form != a.form || t - e.start >= step(c[e.clip].hits[0]));
        self.call_off(a.id);
        a.clip = DEATH;
        a.hp = 0.;
        a.start = t;
        a.prev = a.last;
        self.s.war.fallen += 1;
        self.s.emit(Event::LordDown);
    }
    fn lord_step(&mut self, r: &Rules, a: &mut Lord, i: usize, n: usize) {
        let t = self.s.step;
        let mut u = self.s.units[i];
        u.prev = u.pos;
        a.prev = u.pos;
        a.old_yaw = a.yaw;
        a.hurt = u.hit;
        // Below the ground nothing reaches it.
        let below = self.s.buried(r, a);
        u.hide = if below { 1. } else { r.war.bond.hide * n.saturating_sub(1) as f32 };
        if u.burn > 0 {
            u.burn -= 1;
            if u.burn.is_multiple_of(ticks(r.burn.tick)) {
                let dmg = r.damage(r.burn.dps * r.burn.tick, r.burn.attack, &r.units[u.k], 0.);
                u.wound(r, t, dmg.burning(true), false, &mut self.s.events);
                if !u.alive() {
                    self.s.units[i] = u;
                    self.end_lord(r, a);
                    return;
                }
            }
        }
        if t.saturating_sub(u.hit) > step(r.war.hard.calm) {
            u.heal(u.max * r.war.hard.mends * DT)
        }
        let spent = self.tires(a, u.hp);
        a.hp = u.hp;
        self.lord_action(r, a, &mut u, n, spent);
        a.last = u.pos;
        u.yaw = a.yaw;
        self.s.units[i] = u;
    }
    fn lord_action(&mut self, r: &Rules, a: &mut Lord, u: &mut Body, n: usize, spent: bool) {
        let t = self.s.step;
        let f = &r.war.forms[a.form];
        let elapsed = t - a.start;
        let clip = &f.clips[a.clip];
        if told(a.form, a.clip) {
            let over = self.play_doom(r, a, u, n);
            if over || elapsed < step(clip.seconds) {
                return;
            }
        }
        if a.clip >= ULT && elapsed < step(clip.seconds) {
            if elapsed < step(clip.hits[0]) && a.form != SUNDER {
                self.pivot(f, a);
            }
            if a.form == CANNON && a.clip == ULT {
                let start = step(clip.hits[2]);
                let duration = step(0.28);
                if elapsed >= start && elapsed < start + duration {
                    let p = u.pos.along(a.yaw, -r.war.beats.recoil * f.scale / duration as f32);
                    if self.field.free(p) {
                        u.pos = p
                    }
                }
            }
        } else {
            if a.clip >= ULT {
                a.clip = IDLE;
                a.start = t;
            }
            if spent {
                self.waken(r, a)
            } else if self.lab.as_ref().is_some_and(|l| l.leads(a.id)) {
                self.parade(r, a, u)
            } else if t >= a.ready {
                self.decide(r, a, u, n);
            }
        }
        if self.s.seal.freed > 0 {
            self.land_lord(r, a, u);
        }
    }
}
