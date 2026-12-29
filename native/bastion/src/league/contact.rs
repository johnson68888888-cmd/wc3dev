//! Match observed wounds to end-of-step credit and fatal melee to the preceding windup.
use super::*;
use crate::seats::Cause;

pub(super) struct Contact {
    swings: Vec<(u32, UnitKind)>,
    killers: Vec<u32>,
    damage: [f64; 4],
    hits: Vec<u32>,
    overlap: f64,
    fatalities: u32,
}

impl Contact {
    pub fn new(r: &Rules) -> Self {
        Self {
            swings: Vec::with_capacity(MAX_BODIES),
            killers: vec![0; r.units.len()],
            damage: [0.; 4],
            hits: vec![0; MAX_BODIES],
            overlap: 0.,
            fatalities: 0,
        }
    }

    pub fn prepare(&mut self) {
        self.swings.clear();
    }

    pub fn windup(&mut self, u: &Body, r: &Rules) {
        if u.windup == 1 && !u.target_site && u.victim != 0 && r.units[u.k].skill != crate::rules::Skill::Acid {
            self.swings.push((u.victim, u.k));
        }
    }

    fn melee(&self, target: u32) -> Option<UnitKind> {
        let start = self.swings.partition_point(|v| v.0 < target);
        let end = self.swings.partition_point(|v| v.0 <= target);
        let candidates = &self.swings[start..end];
        let &(_, first) = candidates.first()?;
        (candidates.last()?.1 == first).then_some(first)
    }

    fn fatal(&mut self, s: &State, i: usize, target: u32, burst: Option<(P, f32, UnitKind)>, p: P) {
        self.fatalities += 1;
        let events = &s.events.rows;
        let acid = i > 0 && matches!(events[i-1].event, Event::Cast(c) if c.skill == Act::Acid);
        let source = if acid {
            Some(SPITTER)
        } else if matches!(events.get(i + 1).map(|v| v.event), Some(Event::Melee)) {
            self.melee(target)
        } else {
            burst.filter(|(q, r, _)| q.dist2(p) <= r * r).map(|(_, _, k)| k)
        };
        if let Some(k) = source {
            self.killers[k.index()] += 1;
        }
    }

    pub fn observe(&mut self, s: &State, r: &Rules) {
        self.swings.sort_unstable();
        // A burst posts its sound after all its wounds. Read a contiguous run backwards.
        use crate::deeds::horde::Trace;
        let mut burst = None;
        let c = &r.legion.crowd;
        for (i, msg) in s.events.rows.iter().enumerate().rev() {
            if !matches!(msg.event, Event::Hit { .. }) {
                burst = None;
                if let Event::Horde { p, .. } = msg.event
                    && let Some(v) = s.band.rabble.scars.last().filter(|v| v.at == s.step && v.p == p)
                {
                    burst = match v.kind {
                        Trace::Venom | Trace::FireVenom => Some((p, c.bloat.r, c.bloat.unit)),
                        Trace::Rubble => Some((p, c.breaker.r, c.breaker.unit)),
                        _ => None,
                    };
                }
            }
            let Event::Hit { target, amount, body: Some(body) } = msg.event else { continue };
            if body.seat == s.acting {
                if body.fatal {
                    self.fatal(s, i, target, burst, body.p);
                }
            } else if s.teams.hostile(s.acting, body.seat) {
                let group = self.source(s, target, amount);
                self.damage[group] += f64::from(amount);
            }
        }
    }

    // A second wound on the same target may have come from a different source. Keep the ambiguity visible.
    fn source(&mut self, s: &State, target: u32, amount: f32) -> usize {
        let Ok(i) = s.units.binary_search_by_key(&target, |u| u.id) else { return 3 };
        let u = &s.units[i];
        if u.credit != Some(s.acting) {
            return 3;
        }
        if self.hits[i] == s.step {
            self.overlap += f64::from(amount);
        }
        self.hits[i] = s.step;
        match u.cause {
            Cause::Tower | Cause::Siege => 0,
            Cause::Soldier => 1,
            Cause::Hero | Cause::Skill => 2,
            Cause::Other => 3,
        }
    }

    pub fn summary(&self, r: &Rules) -> Value {
        json!({"damage":self.damage, "repeatDamage":self.overlap,"fatalHits":self.fatalities,
            "likelyKillers": counts(r, &self.killers)})
    }
}

pub(super) fn counts(r: &Rules, values: &[u32]) -> Value {
    values.iter().enumerate().filter(|&(_, n)| *n > 0).map(|(i, n)| (r.keys.units[i].clone(), json!(n))).collect()
}
