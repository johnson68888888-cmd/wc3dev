//! Carry the damage kind through armor and faction multipliers. Resistance
//! belongs to the receiver; knowing the attacker's seat is insufficient.
use super::*;

#[derive(Debug, Clone, Copy)]
pub struct Hit {
    pub power: f32,
    attack: DamageKind,
    fire: bool,
}
impl Hit {
    pub fn new(power: f32, attack: DamageKind) -> Self {
        Self { power, attack, fire: false }
    }
    pub fn burning(self, fire: bool) -> Self {
        Self { fire, ..self }
    }
    pub fn max(self, min: f32) -> Self {
        Self { power: self.power.max(min), ..self }
    }
    pub fn against(self, r: &Rules, u: &Body) -> f32 {
        let m = u.strains;
        if m.0 == 0 {
            return self.power;
        }
        let guard = match self.attack {
            DamageKind::MAGIC => m.factor(r, Coldbone),
            DamageKind::NORMAL => m.factor(r, Rotblood),
            DamageKind::PIERCE => m.factor(r, Hide),
            _ => 1.,
        };
        self.power * guard * if self.fire { m.factor(r, Fireproof) } else { 1. }
    }
}
impl From<f32> for Hit {
    fn from(power: f32) -> Self {
        Self::new(power, DamageKind::CHAOS)
    }
}
impl std::ops::Mul<f32> for Hit {
    type Output = Self;
    fn mul(self, f: f32) -> Self {
        Self { power: self.power * f, ..self }
    }
}
impl std::ops::Div<Hit> for f32 {
    type Output = f32;
    fn div(self, hit: Hit) -> f32 {
        self / hit.power
    }
}
impl std::fmt::Display for Hit {
    fn fmt(&self, fmt: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        self.power.fmt(fmt)
    }
}
impl PartialEq<Hit> for f32 {
    fn eq(&self, h: &Hit) -> bool {
        *self == h.power
    }
}
impl PartialOrd<Hit> for f32 {
    fn partial_cmp(&self, h: &Hit) -> Option<std::cmp::Ordering> {
        self.partial_cmp(&h.power)
    }
}

impl Traits {
    pub fn siege(self, r: &Rules) -> f32 {
        self.factor(r, Siege)
    }
    pub fn slow(self, r: &Rules, seconds: f32) -> u32 {
        ticks(seconds * if self.has(Coldbone) { r.colony.mutations.chill } else { 1. })
    }
}
impl Sim {
    // Some courtiers inflict a slow directly. Keep the longer pre-existing
    // effect, and shorten only a new application, once, even if refreshed.
    pub(crate) fn court_effects(&mut self, r: &Rules) {
        let s = &self.s;
        if !s.mode.waves.iter().any(|a| s.strains(a.seat).has(Coldbone)) {
            self.deeds(r);
            return;
        }
        self.slow_start.clear();
        self.slow_start
            .extend(s.units.iter().enumerate().filter(|(_, u)| u.strains.has(Coldbone)).map(|(i, u)| (i, u.chill)));
        self.deeds(r);
        let t = self.s.step;
        for &(i, before) in &self.slow_start {
            let u = &mut self.s.units[i];
            if u.chill > before.max(t) {
                let dt = (u.chill - t) as f32 * DT;
                u.chill = before.max(t + u.strains.slow(r, dt))
            }
        }
    }
}
