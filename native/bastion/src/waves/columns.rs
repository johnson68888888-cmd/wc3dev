//! Each director has its own schedule. Their only common limits are the global body cap and the field.
use super::*;
use serde::{Serialize, Serializer};
use serde_json::{Value, json};

pub(crate) fn clocks<S: Serializer>(v: &[Wave], out: S) -> Result<S::Ok, S::Error> {
    if !out.is_human_readable()
        && let [one] = v
    {
        return one.serialize(out);
    }
    v.serialize(out)
}
impl State {
    pub fn phase(&self) -> &Wave {
        static QUIET: std::sync::LazyLock<Wave> = std::sync::LazyLock::new(Wave::default);
        self.waves.first().unwrap_or_else(|| &QUIET)
    }
    pub fn valid_waves(&self, r: &Rules) -> bool {
        self.waves.len() == self.mode.waves.len()
            && self.waves.iter().all(|w| {
                w.extra.len() < 10000
                    && w.extra
                        .iter()
                        .all(|&(t, k)| t >= w.start && t < 100_000_000 && matches!(k, SPITTER | ELITE | CHAMPION))
                    && (w.number <= self.wave_limit(r) || self.endless(r))
                    && w.direction < 4
                    && w.remaining <= w.count
                    && w.count <= MAX_BODIES as u32
                    && w.start <= self.step
                    && w.next < 100_000_000
                    && (w.targets.is_empty() || w.targets.len() == self.mode.seats.len())
                    && w.targets.iter().all(|count| *count <= self.next_id)
            })
    }
    pub fn approaches(&self) -> Vec<Value> {
        if self.waves.len() < 2 {
            return vec![];
        }
        self.waves
            .iter()
            .zip(&self.mode.waves)
            .map(|(w, c)| {
                json!({"seat":c.seat,"number":w.number,"side":c.approach.direction.side().unwrap_or(w.direction),
             "next":w.next.saturating_sub(self.step),"active":w.remaining>0,"start":w.start})
            })
            .collect()
    }
    pub(crate) fn factor(&self, r: &Rules, i: usize) -> f32 {
        let count = if self.mode.victory == crate::seats::Victory::SurviveWaves {
            self.alive_cities().count().max(1)
        } else {
            1
        };
        self.mode.waves[i].approach.scale * r.wave.cooperation[count - 1]
    }
    pub(super) fn assign_front(&mut self, i: usize) -> Option<SeatId> {
        if !self.combined() {
            return None;
        }
        let owner = self.mode.waves[i].seat;
        let alive = self.teams.foes(owner) & self.teams.bases;
        let targets = &mut self.waves[i].targets;
        targets.resize(self.seats.0.len(), 0);
        let choice = crate::seats::members(alive)
            .filter(|&a| !self.seats[a].eliminated)
            .min_by_key(|a| (targets[a.index()], (a.index() + i) % self.seats.0.len()))?;
        targets[choice.index()] += 1;
        Some(choice)
    }
    pub fn ready_to_skip(&self, r: &Rules) -> bool {
        !self.waves.is_empty()
            && self.waves.iter().all(|w| !self.last_wave(r, w.number) && w.arrived() && w.number == self.phase().number)
    }
}
impl Sim {
    pub fn expedite(&mut self, r: &Rules) -> crate::research::Answer {
        if !self.s.ready_to_skip(r) {
            return Err("当前无法提前迎战");
        }
        let delay = self.s.waves.iter().map(|w| w.next).min().unwrap().saturating_sub(self.s.step + 1);
        for w in &mut self.s.waves {
            w.next -= delay
        }
        Ok(())
    }
}
