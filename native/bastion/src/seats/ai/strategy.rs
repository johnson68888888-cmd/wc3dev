//! Read the campaign clock and choose a siege doctrine for the current expedition.
use super::*;
impl View<'_> {
    pub fn wave(&self) -> bool {
        // Reserve a garrison while waves are expected and during the last approach.
        // In a skirmish the clock running out frees the field army for the other front.
        !self.g.s.mode.waves.is_empty()
            && (!self.pvp()
                || self.g.s.waves.iter().any(|w| {
                    !self.g.s.last_wave(self.r, w.number)
                        || w.remaining > 0
                        || w.king_at != 0
                        || !w.extra.is_empty()
                        || self.t < w.start + (self.r.wave.boss_delay + self.r.siege.wave_grace) * HZ
                }))
    }
    pub fn offensives(&self) -> u32 {
        self.plan.missions[Task::Regroup as usize]
    }
    pub fn mobilize(&self) -> bool {
        self.t >= HZ * self.r.siege.muster.after && self.pace.level >= 3 && self.pvp() && !self.wave()
    }
    // Long supply lines make waiting for a third failed push very expensive.
    // Choose an escort before leaving home, using only public map dimensions.
    pub fn campaign(&self) -> Option<&super::doctrine::Expedition> {
        let e = &self.r.siege.muster.expedition;
        (self.g.s.width() >= e.span
            && self.t >= e.after * HZ
            && self.pace.level >= 3
            && self.pvp()
            && self.goals().is_none()
            && !self.wave())
        .then_some(e)
    }
    pub fn charge(&self) -> Option<&super::doctrine::Breakthrough> {
        // Only rival cities commit to an extended siege. A deputy follows the player's policy.
        let m = &self.r.siege.muster;
        if self.goals().is_some() || !self.mobilize() || self.offensives() < self.r.siege.push {
            return None;
        }
        if let Some(e) = self.campaign() {
            return (self.t >= e.attack.after * HZ).then_some(&e.attack);
        }
        if self.t < m.attack.after * HZ {
            return None;
        }
        let far = self.t >= m.relay_after * HZ && self.long_front();
        Some(if m.rotate(self.t / HZ, far) { &m.rotation } else { &m.attack })
    }
    // Only a remembered keep establishes a long supply line. Public starts cannot do this.
    fn long_front(&self) -> bool {
        let reach = self.r.siege.reach;
        self.plan.intel.iter().any(|b| b.base && b.p.dist2(self.home) > math::square(reach + reach))
    }
    pub fn relief_force(&self) -> usize {
        let m = &self.r.siege.muster;
        let size = if !self.relief() {
            &m.threshold
        } else if self.long_front() {
            // The relief train has farther to travel. Send its escort in time to join the first wave.
            &m.relay_force
        } else {
            &m.relief_force
        };
        size[self.doctrine()]
    }
    pub fn relief(&self) -> bool {
        self.goals().is_none()
            && self.t >= self.r.siege.muster.relief_after * HZ
            && self.offensives() >= self.r.siege.push
            && self.mobilize()
    }
    pub fn prolonged(&self) -> bool {
        self.pvp() && self.pace.level >= 3 && self.offensives() >= [5, 8, 3][self.doctrine()]
    }
    pub fn large_muster(&self) -> bool {
        self.prolonged() && self.count(Building::HOUSE) > 31
    }
    // Each leader chooses a stable opening, independently of order of execution and of combat rolls.
    pub fn doctrine(&self) -> usize {
        let s = &self.g.s;
        if self.offensives() >= 4 || self.campaign().is_some() {
            crate::random::Dice::siege(s.land.seed, s.acting)
        } else {
            crate::random::Dice::strategy(s.land.seed, s.acting).index(3)
        }
    }
}
