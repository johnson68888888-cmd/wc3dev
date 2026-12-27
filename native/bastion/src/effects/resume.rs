//! Recreate sustained effects from the current ability phase. Never replay an old impact or voice.
use super::*;
use crate::{game::Sim, hero};
impl Sim {
    pub(crate) fn resume_marks(&mut self, r: &Rules) {
        let s = &self.s;
        let mut rows = Vec::new();
        for slot in &s.mode.seats {
            let seat = slot.id;
            let h = &s.seats[seat].leader;
            let mut resume = |skill, p, q, radius, start: u32, end: u32| {
                if start <= s.step && s.step < end {
                    rows.push(Message {
                        step: start,
                        event: Event::Resumed(Cast { skill, seat, p, q, radius, life: end - start }),
                    })
                }
            };
            if let Some(c) = h.cast {
                if !c.fired {
                    resume(Act::Focus(c.skill), h.p, c.target, 0., c.start, c.release)
                } else if c.skill == hero::STORM
                    && let Some(v) = s.ability(seat, r, c.skill)
                {
                    resume(Act::Hero(c.skill), h.p, h.p, v.r, c.release, h.storm)
                }
            }
            for (k, end) in [(hero::BULWARK, h.wall), (hero::UNBOWED, h.ward)] {
                if end > s.step
                    && let Some(v) = s.ability(seat, r, k)
                {
                    resume(Act::Hero(k), h.p, h.p, v.r, h.raised, end);
                }
            }
            if let Some(v) = s.ability(seat, r, hero::FLARE) {
                for z in h.zones.iter().filter(|z| z.skill == hero::FLARE) {
                    resume(Act::Hero(z.skill), h.p, z.p, z.range, z.end.saturating_sub(ticks(v.dur)), z.end)
                }
            }
            for f in &h.relics.traces {
                let Some(skill) = hero::ground_action(f.key) else { continue };
                resume(skill, f.p, f.p, f.r, f.until.saturating_sub(ticks(r.stores.legends[f.key].dur)), f.until);
            }
        }
        for ancient in &s.wilderness {
            if let Some(m) = ancient.ongoing(s, r) {
                rows.push(m)
            }
        }
        self.s.events.rows.extend(rows)
    }
}
