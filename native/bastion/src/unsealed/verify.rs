//! A replay checkpoint must own every scheduled birth and every throne.
//! Losing a body may leave an id on a throne, never an unowned live actor.
use super::*;
impl State {
    pub(crate) fn valid_chapter(&self, r: &Rules) -> bool {
        let s = &self.seal;
        let d = &r.unsealed;
        let at = self.journey.rewound;
        let t = self.step;
        if self.waves.len() != self.mode.waves.len()
            || s.knelt > t
            || s.freed > t
            || s.called > t
            || s.meets > t
            || s.storms > t
            || at > t
            || (at > 0
                && (self.difficulty < HELL
                    || s.freed == 0
                    || s.knelt == 0
                    || at != s.knelt.saturating_add(d.rewind.opens * HZ)))
        {
            return false;
        }
        if !self.valid_thrones(r) {
            return false;
        }
        if s.kneels > 0
            && (s.knelt == 0
                || t - s.knelt >= d.rewind.dust * HZ
                || !self.waves.iter().any(|w| w.throne.father == s.kneels)
                || !self.units.iter().any(|u| u.id == s.kneels && !u.alive() && u.age == 1))
        {
            return false;
        }
        if self.sites.iter().any(|b| match d.seal.sites.iter().position(|row| row.site == b.k) {
            Some(i) => s.lairs.get(i).is_none_or(|c| c.site != b.id) || b.shell.is_none(),
            None => b.shell.is_some(),
        }) {
            return false;
        }
        self.valid_seal(r)
    }
    fn valid_thrones(&self, r: &Rules) -> bool {
        let d = &r.unsealed;
        for (w, a) in self.waves.iter().zip(&self.mode.waves) {
            let q = &w.throne;
            if q.empty() {
                continue;
            }
            if !w.valid_queue(r)
                || self.difficulty < HELL && (q.king != 0 || q.father != 0 || q.ruin.is_some() || q.trial.is_some())
                || q.ruin.as_ref().is_some_and(|v| !v.valid(self, r))
                || q.trial.as_ref().is_some_and(|v| !v.valid(self, r))
                || (q.father > 0 && q.father == q.king)
            {
                return false;
            }
            for (id, k) in [(q.king, KING), (q.father, d.hell.father)] {
                if id > self.next_id
                    || id != 0 && self.units.iter().any(|u| u.id == id && (u.seat != a.seat || u.k != k))
                {
                    return false;
                }
            }
        }
        true
    }
    fn valid_seal(&self, r: &Rules) -> bool {
        let s = &self.seal;
        let d = &r.unsealed;
        let at = self.journey.rewound;
        if s.freed == 0 {
            return s.lairs.is_empty()
                && s.seat.is_none()
                && !s.closed
                && !s.by_father
                && !s.gift
                && (s.knelt == 0 || s.kneels > 0)
                && (self.war.mode != 0 || self.war.actors.is_empty());
        }
        let Some(seat) = s.seat else { return false };
        let tier = self.war.tier;
        if !self.mode.waves.iter().any(|a| a.seat == seat)
            || self.war.mode != 0
            || tier != r.horde_tier(self.difficulty)
            || s.lairs.len() != d.seal.sites.len()
            || s.by_father && at != s.freed
            || s.fund.iter().zip(d.breed.price).any(|(&f, p)| !(0.0..=p as f64 * d.breed.hoard).contains(&f))
        {
            return false;
        }
        self.valid_lairs(r, seat, tier)
    }
    fn valid_lairs(&self, r: &Rules, seat: SeatId, tier: usize) -> bool {
        let s = &self.seal;
        let d = &r.unsealed;
        let t = self.step;
        s.lairs.iter().enumerate().all(|(k, c)| {
            c.sunken <= self.next_id
                && (c.site == 0 || c.sunken == 0)
                && c.trail.valid(self)
                && c.rose <= t
                && c.sank <= t
                && c.start <= t
                && c.struck <= t
                && c.born <= t
                && c.dead <= self.next_id
                && c.told <= d.breed.told.len()
                && c.yaw.is_finite()
                && self.inside(c.p)
                && (c.site == 0
                    || self.sites.iter().any(|b| {
                        b.id == c.site
                            && b.k == d.seal.sites[k].site
                            && b.seat == seat
                            && b.p == c.p
                            && b.hp > 0.
                            && b.shell.is_some_and(|v| v.valid(r, self, b))
                    }))
                && ((c.due == 0 && c.start == 0) || (c.due > c.start && c.start > 0 && c.site != 0 && c.who == 0))
                && (0.0..=1.).contains(&c.share)
                && c.lane.is_none_or(|v| v < 4)
                && c.post.is_none_or(|v| self.inside(v.point))
                && c.guards.len() <= r.war.hard.guards[tier]
                && c.guards.iter().all(|&id| id != 0 && id <= self.next_id)
                && (if c.who == 0 {
                    c.guards.is_empty() && c.post.is_none()
                } else {
                    self.war
                        .actors
                        .iter()
                        .any(|a| a.id == c.who && a.seat == seat && war::slot(a.form) == k && a.clip != war::DEATH)
                })
        })
    }
}
