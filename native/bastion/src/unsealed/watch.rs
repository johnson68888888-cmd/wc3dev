//! The clocks and life bars are public. Knowing a nest does not give
//! terrain sight. A moving creature has a map marker only while visible.
use super::*;
use crate::{deeds::doom::birth, war::Lord};
use serde_json::{Value, json};

impl State {
    pub(crate) fn report_lairs(&mut self, r: &Rules) {
        for i in 0..self.seal.lairs.len() {
            let c = &self.seal.lairs[i];
            if c.site != 0
                && !self.acting.in_set(c.seen)
                && self.sites.iter().find(|b| b.id == c.site).is_some_and(|b| self.sees_site(r, b))
            {
                self.seal.lairs[i].seen |= self.acting.bit();
            }
        }
    }
    pub(crate) fn lair_front(&self, b: &Site) -> Option<f32> {
        b.shell?;
        self.seal.lairs.iter().find(|c| c.site == b.id).map(|c| c.yaw)
    }
    pub(crate) fn emergence(&self, r: &Rules, a: &Lord) -> f32 {
        let k = war::slot(a.form);
        let Some(c) = self.seal.lairs.get(k) else { return 1. };
        // It has the size of its lair until it is out of it.
        let out = c.born + ticks(birth::seconds(r, k));
        let t = ((self.step.saturating_sub(out)) as f32 * DT / r.unsealed.hunt.growth).min(1.);
        let start = r.unsealed.seal.sites[k].scale / r.war.forms[a.form].scale;
        start + (1. - start) * t * t * (3. - 2. * t)
    }
    fn site_known(&self, r: &Rules, c: &Cradle) -> bool {
        c.site != 0
            && (self.acting.in_set(c.seen)
                || self.visible(c.p)
                || c.due != 0 && c.due.saturating_sub(self.step) <= r.unsealed.breed.shown * HZ)
    }
}
impl Sim {
    fn saving_for(&self, r: &Rules) -> Option<usize> {
        let s = &self.s;
        let u = &s.seal;
        let last = s.last_chapter(r);
        if u.freed == 0
            || u.closed
            || !last && u.lairs.iter().filter(|c| c.due > 0).count() >= r.unsealed.breed.slots[s.war.tier]
        {
            return None;
        }
        self.wanted(r).into_iter().find(|&k| {
            let c = &u.lairs[k];
            c.site != 0 && c.who == 0 && c.due == 0 && c.until <= s.step && (!last || c.dead == 0)
        })
    }
    fn calamity_row(&self, r: &Rules, k: usize, c: &Cradle, next: Option<usize>) -> Value {
        let s = &self.s;
        let d = &r.unsealed.breed;
        let t = s.step;
        let actor = s.war.actors.iter().find(|a| a.id == c.who && a.clip != war::DEATH);
        let beast = actor.filter(|a| s.visible(a.last) && !s.buried(r, a)).map(|a| a.last);
        let lair = s.site_known(r, c).then_some(c.p);
        let left = c.due.saturating_sub(t).div_ceil(HZ);
        let fate = if c.due != 0 {
            if c.due <= t { "barred" } else { "grows" }
        } else if actor.is_some() {
            "out"
        } else if next == Some(k) {
            "saves"
        } else if c.dead != 0 {
            "dead"
        } else if c.site == 0 {
            "razed"
        } else {
            "sleeps"
        };
        let share = if c.due == 0 { 0. } else { ((t - c.start) as f32 / (c.due - c.start) as f32).min(1.) };
        json!({"form":actor.map_or(k,|a|a.form),"left":left,"fate":fate,"at":beast.or(lair),"nest":lair,"beast":beast,
            "hp":actor.map_or(0.,|a|a.hp),"max":actor.map_or(0.,|a|a.max),"share":share,
            "soon":c.due!=0 && left<=d.told[d.told.len()-1],"wake":c.due!=0 && c.due.saturating_sub(t)<=ticks(d.grows),
            "wrath":actor.is_some_and(|a|a.wrath>t),"reborn":c.dead>0 && c.who!=0})
    }
    pub(crate) fn chapter_board(&self, r: &Rules) -> Value {
        let s = &self.s;
        let u = &s.seal;
        let hell = s.difficulty >= HELL;
        if !hell && u.freed == 0 {
            return json!({});
        }
        let next = self.saving_for(r);
        let rows: Vec<_> = u
            .lairs
            .iter()
            .enumerate()
            .filter(|_| s.end == 0 && (!u.closed || u.looming()))
            .map(|(k, c)| self.calamity_row(r, k, c, next))
            .collect();
        let moving = self.moving_lairs(r);
        let mut kills = [0u64; 2];
        let mut breach = None;
        for w in &s.waves {
            if let Some(ruin) = &w.throne.ruin {
                *breach.get_or_insert(0u64) += ruin.waiting();
            }
            if let Some(z) = &w.throne.trial {
                for (sum, n) in kills.iter_mut().zip(z.kills) {
                    *sum += u64::from(n)
                }
            }
        }
        let rites = self.visible_rites(r);
        let alive = u.lairs.iter().filter(|c| c.who != 0).count();
        let left = u.lairs.iter().filter(|c| c.who != 0 || c.site != 0).count();
        json!({"hell":hell,
"kills":kills,
"breach":breach,
"restored":s.journey.rewound>0&&!u.by_father,
"rewound":s.journey.rewound>0,
"kneeling":u.kneels!=0,
"closed":u.closed,
"final":s.last_chapter(r),
        "active":alive,
"left":left,
"rows":rows,
"rising":moving,
"rites":rites,
        "hide":r.war.bond.hide*alive.saturating_sub(1)as f32,
"might":r.war.bond.might*alive.saturating_sub(1)as f32})
    }
    fn moving_lairs(&self, r: &Rules) -> Vec<Value> {
        let s = &self.s;
        let u = &s.seal;
        let d = &r.unsealed.seal;
        u.lairs
            .iter()
            .enumerate()
            .filter_map(|(k, c)| {
                let down = c.sunken > 0;
                let elapsed = if down { s.step.saturating_sub(c.sank) } else { s.step.saturating_sub(c.rose) };
                let phase = elapsed as f32 * DT / if down { d.sinks } else { d.rises };
                if phase >= 1. || !(s.visible(c.p) || s.acting.in_set(c.seen)) {
                    return None;
                }
                let y = if down { math::square(phase) } else { math::powi(1. - phase, 3) };
                Some(json!([if down { c.sunken } else { c.site }, d.deep * d.sites[k].scale * y, down]))
            })
            .collect()
    }
    fn visible_rites(&self, r: &Rules) -> Vec<Value> {
        let s = &self.s;
        s.waves
            .iter()
            .zip(&s.mode.waves)
            .filter_map(|(w, source)| {
                let z = w.throne.trial.as_ref()?;
                let (k, left) = z.active?;
                let site = s
                    .sites
                    .iter()
                    .find(|b| b.seat == source.seat && b.k == Building::HIVE && b.ready() && s.sees_site(r, b))?;
                Some(json!({"kind":k,
"site":site.id,
"left":left,
"paused":z.paused,
"total":r.unsealed.endless.rites[k].seconds}))
            })
            .collect()
    }
}
