//! A full field blocks the spawn, not the calendar. Keep one compact
//! entry per overdue column, including its original rank, road and king.
//! A new endless wave waits only after two final waves' worth are queued.
use super::*;

#[derive(Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Waiting {
    pub number: u32,
    pub direction: usize,
    pub remaining: u32,
    pub sent: u32,
    pub extra: Vec<UnitKind>,
    royal: bool,
}
impl Waiting {
    fn count(&self) -> u64 {
        u64::from(self.remaining) + self.extra.len() as u64 + u64::from(self.royal)
    }
}
impl Wave {
    pub(crate) fn queued(&self) -> bool {
        !self.throne.waiting.is_empty()
    }
    pub(crate) fn arrived(&self) -> bool {
        !self.queued()
            && self.remaining == 0
            && self.king_at == 0
            && self.extra.is_empty()
            && self.throne.ruin.is_none()
    }
    pub(super) fn valid_queue(&self, r: &Rules) -> bool {
        let mut prev = 0;
        self.throne.waiting.iter().all(|a| {
            let valid = a.number > prev
                && a.number < self.number
                && a.direction < 4
                && a.count() > 0
                && a.remaining.saturating_add(a.sent) <= MAX_BODIES as u32
                && a.extra.len() < 10000
                && a.extra.iter().all(|&k| matches!(k, ELITE | SPITTER | CHAMPION))
                && (!a.royal || a.number == r.unsealed.hell.king_wave || a.number == r.unsealed.hell.waves);
            prev = a.number;
            valid
        })
    }
    pub(crate) fn backlog(&self) -> u64 {
        u64::from(self.remaining)
            + self.extra.len() as u64
            + u64::from(self.king_at != 0)
            + self.throne.waiting.iter().map(Waiting::count).sum::<u64>()
    }
}
impl Sim {
    pub(crate) fn more_waves(&mut self, r: &Rules, i: usize) -> bool {
        let w = &self.s.waves[i];
        if self.s.endless(r)
            && w.backlog()
                > u64::from(r.unsealed.endless.backlog) * u64::from(self.wave_size(r, i, r.unsealed.hell.waves))
        {
            return false;
        }
        if w.remaining == 0 && w.king_at == 0 && w.extra.is_empty() {
            return true;
        }
        // An early manual start cannot bring forward a sovereign or an elite.
        if w.king_at > self.s.step || w.extra.first().is_some_and(|e| e.0 > self.s.step) {
            return false;
        }
        let w = &mut self.s.waves[i];
        w.throne.waiting.push_back(Waiting {
            number: w.number,
            direction: w.direction,
            remaining: w.remaining,
            sent: w.count - w.remaining,
            royal: w.king_at != 0,
            extra: w.extra.drain(..).map(|(_, k)| k).collect(),
        });
        w.king_at = 0;
        true
    }
    pub(crate) fn call_waiting(&mut self, r: &Rules, i: usize) {
        while self.s.units.len() < MAX_BODIES {
            let Some(mut a) = self.s.waves[i].throne.waiting.pop_front() else { return };
            let current = self.s.waves[i].direction;
            self.s.waves[i].direction = a.direction;
            if a.royal && self.royal_entry_for(r, i, a.number) {
                a.royal = false
            }
            while self.s.units.len() < MAX_BODIES {
                let kind = if let Some(k) = a.extra.pop() {
                    Some(k)
                } else if a.remaining > 0 {
                    let kind = self.column_unit(r, a.number, a.sent);
                    a.remaining -= 1;
                    a.sent += 1;
                    kind
                } else {
                    break;
                };
                self.arrive_wave(r, i, kind, a.number);
            }
            self.s.waves[i].direction = current;
            if a.count() != 0 {
                self.s.waves[i].throne.waiting.push_front(a);
                break;
            }
        }
    }
}
