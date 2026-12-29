//! The sunken court chooses moves, tracks its mark and plays each beat.
use super::*;
impl Sim {
    pub(super) fn break_off(&mut self, m: &mut Performer) {
        m.act = None;
        m.thrown = false;
        let now = self.s.step;
        for c in self.s.house.casts.iter_mut().filter(|c| c.by == m.id && !c.loose && c.end < 0.) {
            c.end = (now - c.start) as f32 * DT;
            c.cut = true
        }
    }
    pub(super) fn perform(&mut self, r: &Rules, m: &mut Performer, i: usize) {
        let t = self.s.step;
        let f = r.tide.fighter(self.s.units[i].k).unwrap();
        self.tend_veil(r, m, i);
        let u = self.s.units[i];
        self.tread(r, m, &u);
        if u.asleep || u.stun > t || u.rise > t {
            if m.act.is_some() {
                self.break_off(m);
                self.s.units[i].condition.casting = 0
            }
            return;
        }
        if let Some(key) = m.act {
            self.play(r, m, i, f.deed(key));
            return;
        }
        if u.goal.is_some() || tide::heals(self, r, m, f, i) {
            return;
        }
        self.pick_deed(r, m, i, f, &u)
    }
    fn pick_deed(&mut self, r: &Rules, m: &mut Performer, i: usize, f: &Fighter, u: &Body) {
        let t = self.s.step;
        let near = self.foes_near(r, u.seat, u.pos, f.reach());
        let Some(foe) = Self::preferred_foe(&near, u.victim) else { return };
        let far = (math::sqrt(foe.p.dist2(u.pos)) - foe.r).max(0.);
        if m.rest > t {
            // Out of breath: it stands and faces its foe.
            if far <= f.blow.range {
                self.s.units[i].condition.casting = t + 1;
                self.s.units[i].yaw = u.pos.aim(foe.p)
            }
            return;
        }
        let led = self.s.teams.guided(u.seat);
        for d in f.skills.iter().rev() {
            if m.wait.get(&d.key).is_some_and(|w| *w > t) || far > d.range || matches!(d.key, Move::Mend | Move::Left) {
                continue;
            }
            let whole = u.hp / u.max;
            if !self.staged()
                && (d.key == Move::Depths && !led && whole > 0.6
                    || d.key == Move::Veil && (m.veil_end > t || whole > 0.75)
                    || led && (self.foes_near(r, u.seat, foe.p, 4.5).len() as f32) < d.crowd)
            {
                continue;
            }
            self.commence(r, m, i, d, foe.id, foe.p);
            return;
        }
        if far <= f.blow.range && self.lab.as_ref().is_none_or(|l| l.blows()) {
            let d = if m.left && f.skills.iter().any(|d| d.key == Move::Left) { f.deed(Move::Left) } else { &f.blow };
            m.left = !m.left;
            self.commence(r, m, i, d, foe.id, foe.p);
        }
    }
    /// The drowned guard's weight: the right foot lands as a stride begins, the left one halfway.
    fn tread(&mut self, r: &Rules, m: &mut Performer, u: &Body) {
        let right = u.phase < 0.5;
        if right == m.foot || u.prev.dist2(u.pos) < 0.0001 {
            return;
        }
        m.foot = right;
        if r.tide.fighter(u.k).is_some_and(|f| f.skills.iter().any(|d| d.key == Move::Slam)) {
            let p = tide::ahead(u.pos, u.yaw, 0.78, if right { 0.67 } else { -0.67 });
            self.s.splash(Drip::Step, p, 0., 1., u.yaw)
        }
    }
    pub(super) fn commence(&mut self, r: &Rules, m: &mut Performer, i: usize, d: &Deed, mark: u32, aim: P) {
        let t = self.s.step;
        *m = Performer { act: Some(d.key), start: t, beats: 0, mark, aim, thrown: false, ..m.clone() };
        if !matches!(d.key, Move::Blow | Move::Left) {
            m.wait.insert(d.key, t + ticks(d.cd));
        }
        let u = &mut self.s.units[i];
        if u.pos.dist2(aim) > 0.01 {
            u.yaw = u.pos.aim(aim)
        }
        u.condition.casting = t + ticks(d.seconds);
        u.swing = 0;
        tide::forewarn(self, r, m, i, d.key);
    }
    fn play(&mut self, r: &Rules, m: &mut Performer, i: usize, d: &Deed) {
        let t = self.s.seconds(m.start);
        let water = matches!(d.key, Move::Slam | Move::Walls | Move::Depths | Move::Eddy | Move::Mend);
        if t < d.lock
            && let Some(&j) = self.near.index_of(&m.mark)
            && self.s.units[j].alive()
        {
            m.aim = self.s.units[j].pos;
            if !water {
                let u = &mut self.s.units[i];
                let turn = u.pos.aim(m.aim) - u.yaw;
                u.yaw += math::atan2(math::sin(turn), math::cos(turn)) * (DT * 7.).min(1.)
            }
        }
        self.s.units[i].prev = self.s.units[i].pos;
        self.s.units[i].condition.casting = m.start + ticks(d.seconds);
        if d.key == Move::Shear {
            tide::rush(self, r, m, i, t)
        }
        for index in (Beats { was: t - DT, t }).sounds(&d.sound) {
            self.s.emit(crate::events::Event::Water { p: self.s.units[i].pos, index })
        }
        while m.beats < d.hits.len() && t >= d.hits[m.beats] {
            tide::beat(self, r, m, i, d, m.beats);
            m.beats += 1
        }
        if t >= d.seconds {
            m.act = None;
            m.thrown = false;
            let now = self.s.step;
            let u = &self.s.units[i];
            // The next ordinary blow keeps the pace of the row. A skill leaves a short breath.
            m.rest = now
                + if matches!(d.key, Move::Blow | Move::Left) {
                    ticks((r.units[u.k].rate - d.seconds).max(0.05))
                } else {
                    ticks(REST)
                };
        }
    }
    /// Blows on the veil leave dents. A broken or spent one comes down as water.
    fn tend_veil(&mut self, r: &Rules, m: &mut Performer, i: usize) {
        if m.veil_end == 0 {
            return;
        }
        let t = self.s.step;
        let u = self.s.units[i];
        if u.condition.guard < m.guard {
            m.guard = u.condition.guard;
            let from = self.foes_near(r, u.seat, u.pos, 14.).first().map_or(u.yaw, |q| u.pos.aim(q.p));
            if m.dents.len() >= DENTS {
                m.dents.remove(0);
            }
            m.dents.push((from, t));
            self.s.sound(r, "court:dent", u.pos);
            self.s.splash(Drip::Block, u.pos, 2., 1., from)
        }
        if u.condition.guard <= 0. || m.veil_end <= t {
            m.veil_end = 0;
            self.s.units[i].condition.guard = 0.;
            let by = self.s.who(&u);
            self.s.cast(Kind::Spill, by, u.pos, u.yaw).loose = true;
        }
    }
}
