//! In endless hell, two fallen sovereigns unlock a single funded altar.
use super::*;

#[derive(Default, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Trial {
    pub kills: [u32; 2],
    waiting: Vec<(usize, u32)>,
    pub(super) active: Option<(usize, u32)>,
    pub paused: bool,
    next: u32,
}
impl Trial {
    pub(super) fn valid(&self, s: &State, r: &Rules) -> bool {
        let d = &r.unsealed.endless;
        s.endless(r)
            && s.difficulty >= HELL
            && self.next <= s.step + HZ
            && self.kills.iter().all(|&n| n <= s.next_id)
            && self.active.is_none_or(|(k, t)| k < 2 && t <= d.rites[k].seconds)
            && self.waiting.len() <= 2
            && self.waiting.iter().enumerate().all(|(i, &(k, n))| {
                k < 2
                    && n < 100000000
                    && self.waiting[..i].iter().all(|row| row.0 != k)
                    && self.active.is_none_or(|a| a.0 != k)
            })
    }
    pub(super) fn record(&mut self, r: &Rules, n: u32, k: usize) {
        if self.active.is_some_and(|a| a.0 == k) || self.waiting.iter().any(|a| a.0 == k) {
            return;
        }
        let wave = if self.kills[k] == 0 { r.unsealed.hell.waves + 1 } else { n + r.unsealed.endless.cooldown };
        self.kills[k] += 1;
        self.waiting.push((k, wave));
    }
}
impl Sim {
    fn continue_rite(&mut self, r: &Rules, i: usize, t: &mut Trial) {
        let n = self.s.waves[i].number;
        if n <= r.unsealed.hell.waves || t.kills.contains(&0) || self.s.step < t.next {
            return;
        }
        t.next = self.s.step + HZ;
        let seat = self.s.mode.waves[i].seat;
        let has = |k| self.s.sites.iter().any(|b| b.seat == seat && b.ready() && b.k == k);
        if !has(Building::HIVE) {
            return;
        }
        let altar = has(Building::FORBIDDEN);
        if let Some((k, remaining)) = &mut t.active {
            t.paused = !altar;
            if !altar {
                return;
            }
            *remaining = remaining.saturating_sub(1);
            if *remaining > 0 || self.s.units.len() >= MAX_BODIES {
                return;
            }
            if let Some(p) = self.hive_door(r, seat) {
                self.s.enthrone(r, i, *k == 1, p);
                t.active = None;
            }
        } else if altar && let Some(j) = t.waiting.iter().position(|a| a.1 <= n) {
            let k = t.waiting[j].0;
            let d = &r.unsealed.endless.rites[k];
            if let Some(c) = self.s.seats[seat].colony.as_mut()
                && c.can_pay(d.price)
            {
                c.pay(d.price);
                t.waiting.remove(j);
                t.active = Some((k, d.seconds));
                t.paused = false;
            }
        }
    }
    pub(crate) fn revive_sovereigns(&mut self, r: &Rules) {
        if !self.s.endless(r) || self.s.difficulty < HELL {
            return;
        }
        for i in 0..self.s.waves.len() {
            if let Some(mut t) = self.s.waves[i].throne.trial.take() {
                self.continue_rite(r, i, &mut t);
                self.s.waves[i].throne.trial = Some(t);
            }
        }
    }
}
