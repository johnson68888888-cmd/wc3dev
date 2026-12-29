//! Decisions, movement and contact events of a raider.
use super::*;
impl Sim {
    pub(super) fn raid(&mut self, r: &Rules, m: &mut Raider, i: usize) {
        let now = self.s.step;
        let u = self.s.units[i];
        let Some(kin) = r.legion.kin(u.k) else { return };
        if u.asleep {
            return;
        }
        let me = &mut self.s.units[i];
        // It never strikes the common blow of the crowd or of a soldier.
        (me.windup, me.swing) = (0, 0);
        if kin.id == "E02" {
            me.hide = r.legion.passive.hide * (1. - u.hp / u.max)
        }
        if self.s.teams.guided(u.seat) {
            self.s.units[i].cool = now + 3
        }
        if kin.moves.iter().any(|d| d.chore) && self.toil(r, kin, m, i) {
            return;
        }
        if let Some(reign) = &kin.reign
            && self.rule(kin, reign, m, i)
        {
            return;
        }
        if let Some(n) = m.act {
            // A daze breaks a plain blow, never a skill.
            if n == 0 && (u.stun > now || u.rise > now) {
                m.act = None;
                self.s.units[i].condition.casting = 0;
                return;
            }
            return self.swing_on(r, kin, m, i, n);
        }
        if u.goal.is_some() || u.stun > now || u.rise > now {
            return;
        }
        if let Some((n, p, wide)) = self.opening(r, kin, m, &u) {
            self.set_out(kin, m, i, n, p, wide)
        }
    }
    /// What a helper does with nobody near. True while it is at it.
    fn toil(&mut self, r: &Rules, kin: &Kin, m: &mut Raider, i: usize) -> bool {
        let (now, u) = (self.s.step, self.s.units[i]);
        let at = m.act.filter(|n| kin.moves[*n].chore);
        let asked = self.lab.as_ref().and_then(|l| l.slot()).map(|n| n + 1);
        if !self.staged() && (u.goal.is_some() || u.victim != 0 || u.stun > now || u.rise > now) {
            if at.is_some() {
                m.act = None;
                self.s.units[i].condition.casting = 0
            }
            m.ready.clear();
            return false;
        }
        if let Some(n) = at {
            self.swing_on(r, kin, m, i, n);
            return true;
        }
        if m.act.is_some() {
            return false;
        }
        let Some(n) = kin.moves.iter().enumerate().position(|(n, d)| match self.lab {
            Some(_) => d.chore && asked == Some(n),
            None => d.every > 0.,
        }) else {
            return false;
        };
        if m.ready.is_empty() {
            m.ready = vec![now; kin.moves.len()];
            m.ready[n] = now + ticks(kin.moves[n].first)
        }
        if m.ready[n] > now {
            return false;
        }
        self.set_out(kin, m, i, n, u.pos.along(u.yaw, 1.), 0.);
        m.ready[n] = now + ticks(kin.moves[n].every);
        true
    }
    /// The move it makes now, where, and how far its victim's hide lies beyond that of an ordinary body.
    fn opening(&self, r: &Rules, kin: &Kin, m: &Raider, u: &Body) -> Option<(usize, P, f32)> {
        let mut near = self.foes_near(r, u.seat, u.pos, kin.sight + 0.05);
        near.retain(|q| !self.near.cloaked.contains(&q.id));
        let far = |p: P| math::sqrt(p.dist2(u.pos));
        let Some(foe) = near.iter().find(|q| q.id == u.victim).or(near.first()).copied() else {
            let id = self.field.site_near(u.seat, u.pos, kin.range);
            let b = self.s.sites.iter().find(|b| b.id == id && id != 0)?;
            let p = b.edge(r, u.pos);
            return self.choose(kin, m, far(p), 0., false).map(|n| (n, p, 0.));
        };
        let wide = |q: &Foe| (q.r - PLAIN).max(0.);
        // The king tears down the wall he stands at while his next victim is out of reach.
        let wall = || {
            let id = kin.reign.as_ref().map_or(0, |_| self.field.site_near(u.seat, u.pos, kin.range));
            let p = self.s.sites.iter().find(|b| b.id == id && id != 0)?.edge(r, u.pos);
            self.choose(kin, m, far(p), 0., false).map(|n| (n, p, 0.))
        };
        let n = self.choose(kin, m, far(foe.p), wide(&foe), true).or_else(|| {
            // The one it hunts is still out of reach. Whoever stands in the way is struck.
            let q = near.first().filter(|q| q.id != foe.id)?;
            self.choose(kin, m, far(q.p), wide(q), true)
        });
        let Some(n) = n else { return wall() };
        let d = &kin.moves[n];
        let reach = d.range.unwrap_or(kin.range);
        let fits = |q: &&Foe| far(q.p) - wide(q) - 0.05 <= reach;
        let to = if d.pick {
            near.iter().rev().find(fits)
        } else {
            near.iter().find(|q| q.id == foe.id && fits(q)).or(near.first())
        }?;
        Some((n, to.p, wide(to)))
    }
    /// The last skill that is ready and whose distance fits, or else the plain blow.
    fn choose(&self, kin: &Kin, m: &Raider, d: f32, wide: f32, alive: bool) -> Option<usize> {
        let off = (d - wide - 0.05).max(0.);
        if !kin.order.is_empty() && !self.staged() {
            // A building only ever gets the plain one.
            let n = if alive { kin.order[m.count as usize % kin.order.len()] } else { 0 };
            return (off <= kin.range).then_some(n);
        }
        (0..kin.moves.len()).rev().find(|&n| {
            let q = &kin.moves[n];
            if q.chore || !self.staged() && !m.rage.allows(kin, n) {
                return false;
            }
            let ready = m.ready.get(n).is_none_or(|t| *t <= self.s.step);
            let asked = self
                .lab
                .as_ref()
                .is_none_or(|l| if l.blows() { n == 0 } else { l.slot() == Some(n - n.min(1)) && n > 0 });
            ready && asked && (alive || !q.troops) && off <= q.range.unwrap_or(kin.range) && off >= q.near
        })
    }

    pub(super) fn set_out(&mut self, kin: &Kin, m: &mut Raider, i: usize, n: usize, p: P, wide: f32) {
        let now = self.s.step;
        let d = &kin.moves[n];
        m.act = Some(n);
        (m.t, m.was) = (0., 0.);
        m.struck.clear();
        m.past.clear();
        m.whole = 0.;
        m.ready.resize(kin.moves.len(), 0);
        m.ready[n] = now + ticks(d.cd);
        m.count += u32::from(!kin.order.is_empty());
        let u = &mut self.s.units[i];
        let far = math::sqrt(u.pos.dist2(p));
        if far > 0.01 {
            u.yaw = u.pos.aim(p) + d.veer
        }
        let go = if d.rush.is_some() { (far - (kin.range - SLACK + wide)).max(0.) } else { 0. };
        let go = if d.dash > 0. { go.min(d.dash) } else { go };
        m.reach = far - go;
        m.leap = P(0., 0.).along(u.yaw, go);
        u.condition.casting = now + 2;
        u.prev = u.pos;
        let at = u.pos;
        for &(_, index, _) in d.sound.iter().filter(|s| s.0 <= 0.) {
            self.s.emit(Event::Horde { p: at, index })
        }
    }
    /// Its mark may walk on while it sings: the verse goes with whoever stands nearest to where it was.
    fn follow(&mut self, r: &Rules, m: &mut Raider, i: usize) {
        let u = self.s.units[i];
        let near = self.foes_near(r, u.seat, u.pos.along(u.yaw, m.reach), 1.2);
        if let Some(q) = near.iter().find(|q| !self.near.cloaked.contains(&q.id)) {
            self.s.units[i].yaw = u.pos.aim(q.p);
            m.reach = math::sqrt(q.p.dist2(u.pos))
        }
    }
    /// One step of the move it is in the middle of. Its bearing was fixed when it set out.
    fn swing_on(&mut self, r: &Rules, kin: &Kin, m: &mut Raider, i: usize, n: usize) {
        let now = self.s.step;
        let d = &kin.moves[n];
        let u = &mut self.s.units[i];
        let beats = Beats::advance(&mut m.was, &mut m.t, DT, u, now);
        if let Some((from, to)) = d.rush {
            let share = (m.t.min(to) - m.was.max(from)) / (to - from);
            let (q, seat) = (u.pos.offset(m.leap.0 * share, m.leap.1 * share), u.seat);
            if share > 0. && self.field.pass(q, seat) {
                self.s.units[i].pos = q;
                self.near.moved(i, q)
            }
        }
        if d.pace > 0. {
            let u = self.s.units[i];
            let q = u.pos.along(u.yaw, d.pace * DT);
            if self.field.pass(q, u.seat) {
                self.s.units[i].pos = q;
                self.near.moved(i, q)
            }
        }
        if d.follows && m.past.is_empty() && d.events.last().is_some_and(|e| m.t < e.time + DT) {
            self.follow(r, m, i)
        }
        let u = self.s.units[i];
        for (_, &(_, index, lands)) in beats.due(&d.sound, |s| s.0) {
            let p = if lands { u.pos.along(u.yaw, m.reach) } else { u.pos };
            self.s.emit(Event::Horde { p, index })
        }
        for (_, e) in beats.due(&d.events, |e| e.time) {
            if d.follows && e.amount > 0. {
                let p = u.pos.along(u.yaw, m.reach);
                self.s.band.verses.push(Verse { n, p, yaw: u.yaw, reach: m.reach, at: now, king: false })
            }
            if e.stage > m.rage.stage && !self.staged() {
                continue;
            }
            self.come_down(r, m, i, e, n == 0)
        }
        if m.t >= d.lasts() {
            m.act = None;
            self.s.units[i].condition.casting = now;
            if self.staged() {
                m.ready[n] = now + ticks(PAUSE)
            }
        }
    }
}
