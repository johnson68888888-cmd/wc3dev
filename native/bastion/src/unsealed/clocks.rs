//! Difficulty is a property of the match. The catalog is shared by saved
//! games, replay readers and new games, so changing its preset would leak.
use super::*;

impl State {
    pub(crate) fn endless(&self, r: &Rules) -> bool {
        self.difficulty >= HELL && r.preset.endless
    }
    pub(crate) fn elite_wave(&self, r: &Rules, n: u32) -> u32 {
        if self.endless(r) { self.growth_wave(r, n).min(r.unsealed.hell.waves + r.unsealed.endless.crowd) } else { n }
    }
    pub(crate) fn wave_limit(&self, r: &Rules) -> u32 {
        if self.difficulty >= HELL { r.unsealed.hell.waves } else { r.waves }
    }
    pub(crate) fn last_wave(&self, r: &Rules, n: u32) -> bool {
        !self.endless(r) && n >= self.wave_limit(r)
    }
    pub(crate) fn father_wave(&self, r: &Rules, n: u32) -> bool {
        self.difficulty >= HELL && n == self.wave_limit(r)
    }
    pub(crate) fn growth_wave(&self, r: &Rules, n: u32) -> u32 {
        let last = r.unsealed.hell.waves;
        if self.endless(r) && n > last { last + (n - last).div_ceil(r.unsealed.endless.period) } else { n }
    }
    pub(crate) fn wave_span(&self, r: &Rules, n: u32) -> f32 {
        let span = &r.wave.spread;
        if n < self.wave_limit(r) {
            return span.base + span.per_wave * n as f32;
        }
        let e = &r.unsealed.endless;
        let extra = self.growth_wave(r, n).saturating_sub(r.unsealed.hell.waves).min(e.crowd);
        span.last + if self.endless(r) { extra as f32 * e.extra_spread } else { 0. }
    }
    pub(crate) fn mix_shares(&self, r: &Rules, n: u32) -> [f32; 2] {
        if self.difficulty < HELL {
            return [self.journey.runner_share(r, n), crate::waves::mix(&r.wave.fats, n)];
        }
        let h = &r.unsealed.hell;
        let idx = n.saturating_sub(1) as usize;
        let phase = if idx < h.accent.len() { idx } else { idx % r.dispatch.titles.len() };
        let [fast, heavy] = h.accent.get(phase).copied().unwrap_or_default();
        let rule = &r.legacy.trials.runners;
        let early = self.journey.tier >= rule.at;
        let level = n.min(h.waves) as f32;
        let f = &r.wave.fats;
        let u = &r.wave.runners;
        let runner = if early || n >= u.from {
            u.base + u.per_wave * level + fast + if early { rule.add } else { 0. }
        } else {
            0.
        };
        let fat = if n >= f.from { f.base + f.per_wave * level + heavy } else { 0. };
        [runner, fat]
    }
}
