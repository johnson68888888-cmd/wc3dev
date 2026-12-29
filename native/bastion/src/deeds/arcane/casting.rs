//! Mage cooldowns, target selection and clip playback.
use super::*;
impl Sim {
    pub(super) fn conduct(&mut self, r: &Rules, m: &mut Mage, i: usize) {
        let now = self.s.step;
        let u = self.s.units[i];
        let Some(kin) = r.arcane.mage(u.k) else { return };
        m.rest -= DT;
        for w in &mut m.waits {
            *w -= DT
        }
        if u.asleep {
            return self.lull_mage(r, m, i);
        }
        let turning = m.act.is_some_and(Verse::turning);
        let great = m.act.is_some_and(|a| kin.great(a));
        self.ripen(m, kin, i);
        self.mage_guard(m, i, turning);
        if m.ripe && !great && !turning {
            return self.turn_form(r, m, i);
        }
        if u.stun > now || u.rise > now {
            if !great && !turning && !kin.lord() {
                if m.act.take().is_some() {
                    self.s.units[i].condition.casting = 0
                }
                return;
            }
            self.s.units[i].stun = 0
        }
        if kin.id == Id::Empress && m.trio.is_none() && !turning {
            self.accompany(r, m, i)
        }
        if m.act.is_some() {
            return self.recite(r, kin, m, i);
        }
        if u.goal.is_some() {
            return;
        }
        if self.lab.as_ref().is_some_and(|l| kin.lord() && l.slot() == Some(kin.moves.len() - 1)) {
            // The exhibit shows her changes one after another, and begins anew.
            if m.rest <= 0. {
                self.practise_turn(r, m, i)
            }
            return;
        }
        if kin.id == Id::Witch {
            self.slip_away(r, m, i)
        }
        self.choose_verse(r, kin, m, i)
    }
    fn mage_guard(&mut self, m: &Mage, i: usize, turning: bool) {
        let now = self.s.step;
        let guard = &mut self.s.units[i].condition.guard;
        if turning || m.ripe {
            *guard = 1e9
        } else if *guard > 1e8 || m.shield_end <= now && !self.s.realm.shelter.contains_key(&m.id) {
            *guard = 0.
        }
    }
    /// The move it makes now, the greatest first; or it stands and faces its foe.
    fn choose_verse(&mut self, r: &Rules, kin: &Kin, m: &mut Mage, i: usize) {
        let u = self.s.units[i];
        let far = kin.moves.iter().map(|w| w.cast).fold(0., f32::max);
        let near = self.foes_near(r, u.seat, u.pos, far + kin.body);
        let foe = Self::preferred_foe(&near, u.victim);
        let gap = foe.map_or(1e9, |q| math::sqrt(q.p.dist2(u.pos)) - kin.body - q.r);
        if m.rest <= 0. {
            for (k, w) in kin.moves.iter().enumerate().rev() {
                let asked = self.lab.as_ref().map_or(m.waits[k] <= 0., |l| {
                    if m.ghost.is_some() { k == 0 } else { l.slot() == k.checked_sub(1) && (k > 0 || l.blows()) }
                });
                // An image has her ordinary blow only.
                if !asked || m.ghost.is_some() && kin.id == Id::Weaver && k > 0 {
                    continue;
                }
                let friend = self.friendly_aim(r, kin.id, m, &u, w.act);
                let aim = match (friend, foe) {
                    (Some(None), _) => continue,
                    (Some(Some(p)), _) => {
                        m.mark = 0;
                        p
                    }
                    (None, Some(q)) if gap < w.cast => {
                        m.mark = q.id;
                        if w.great { self.thickest(r, &u, q, w.cast + kin.body + 4.) } else { q.p }
                    }
                    _ => continue,
                };
                m.aim = aim;
                m.waits[k] = w.wait;
                m.begin(w.act);
                self.s.realm.serial += 1;
                m.cast = self.s.realm.serial;
                self.followed(kin, m, w.act);
                let u = &mut self.s.units[i];
                u.condition.casting = self.s.step + ticks(kin.clip(w.act).seconds);
                u.swing = 0;
                return;
            }
        }
        if let Some(q) = foe
            && gap <= kin.moves[0].cast * 0.8
        {
            self.s.units[i].condition.casting = self.s.step + 1;
            self.face(i, q.p, 1.)
        }
    }
    fn friendly_aim(&self, r: &Rules, id: Id, m: &Mage, u: &Body, act: Verse) -> Option<Option<P>> {
        match (id, act) {
            (Id::Dawn, act) => Some(self.wounded(r, u, 12.).get(usize::from(act == Verse::Skill)).map(|q| q.p)),
            (Id::Weaver, Verse::Ultimate) => Some((!self.strays(r, m, u).is_empty()).then(|| spot(u, 9., 0.))),
            _ => None,
        }
    }
    /// The heart of the thickest crowd in reach: a great move is not spent on whoever stands in front.
    fn thickest(&self, r: &Rules, u: &Body, q: Foe, reach: f32) -> P {
        let mut all = self.foes_near(r, u.seat, u.pos, reach);
        all.truncate(80);
        let (mut best, mut most) = (q.p, 0);
        for p in &all {
            let own: Vec<P> = all.iter().filter(|e| e.p.dist2(p.p) < 25.).map(|e| e.p).collect();
            if own.len() > most {
                most = own.len();
                let n = most as f32;
                best = P(own.iter().map(|p| p.0).sum::<f32>() / n, own.iter().map(|p| p.1).sum::<f32>() / n)
            }
        }
        best
    }
    /// One step of the move it is in.
    fn recite(&mut self, r: &Rules, kin: &Kin, m: &mut Mage, i: usize) {
        let act = m.act.unwrap();
        let c = kin.clip(act);
        let beats = Beats::advance(&mut m.was, &mut m.t, DT, &mut self.s.units[i], self.s.step);
        let left = c.hits.first().copied().unwrap_or(0.) - m.t;
        let mark = self.near.index_of(&m.mark).map(|&j| self.s.units[j]).filter(|q| q.alive());
        if let Some(q) = mark
            && !kin.great(act)
        {
            if left > 0.1 {
                m.aim = q.pos;
                self.face(i, q.pos, 1.3)
            }
        } else if left > 0. && !act.turning() {
            self.face(i, m.aim, 1.)
        }
        self.sustain(r, kin, m, i, act);
        for index in beats.sounds(&c.sound) {
            self.s.emit(crate::events::Event::Arcane { p: self.s.units[i].pos, index })
        }
        for k in beats.hits(&c.hits) {
            self.beat_of(r, kin, m, i, act, k)
        }
        if m.t < c.seconds {
            return;
        }
        if act == Verse::Change {
            return self.become_next(r, m, i);
        }
        m.act = None;
        m.rest = if self.staged() { 0.45 } else { kin.rest };
        self.s.units[i].condition.casting = self.s.step
    }
}
