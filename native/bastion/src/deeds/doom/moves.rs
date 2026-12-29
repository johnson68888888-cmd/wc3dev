//! Select and play calamity moves, including changes of form.
use super::*;
impl Sim {
    /// Counts what one that can wake has lost since the step before. True once that is enough.
    pub fn tires(&mut self, a: &Lord, hp: f32) -> bool {
        let Some(w) = waking(a.form).filter(|_| !self.staged()) else { return false };
        let lost = (a.hp - hp).max(0.);
        if lost > 0. {
            let mut m = self.mind(a.id);
            m.lost += lost;
            self.s.doom.minds.push(m)
        }
        self.s.doom.minds.iter().any(|m| m.id == a.id && m.lost > a.max * w.lost)
    }
    /// It begins to become its second form.
    pub fn waken(&mut self, r: &Rules, a: &mut Lord) {
        if let Some(w) = waking(a.form)
            && let Some(clip) = r.war.forms[a.form].clips.iter().position(|c| c.key == w.goes)
        {
            self.begin_doom(r, a, clip);
            self.s.emit(crate::events::Event::Warning)
        }
    }
    fn mind(&mut self, id: u32) -> Mind {
        let all = &mut self.s.doom.minds;
        match all.iter().position(|m| m.id == id) {
            Some(i) => all.swap_remove(i),
            None => Mind { id, ..Mind::default() },
        }
    }
    pub(super) fn hand(&self, r: &Rules, a: &Lord, clip: usize, n: usize) -> (Hand, f32) {
        let born = r.war.forms[a.form].clips[clip].key == Stunt::Birth;
        let reach = if born { 1. } else { reach_of(r, a.form, clip) };
        let might = r.war.hard.might[self.s.war.tier] * (1. + r.war.bond.might * n.saturating_sub(1) as f32);
        let scale = if born { birth::lens(r, a.form) } else { r.war.forms[a.form].scale };
        (Hand { id: a.id, seat: a.seat, form: a.form, might, k: scale * reach }, reach)
    }
    /// The best of its moves that is ready, if it has one for whom it hunts. In the laboratory the one asked for.
    pub fn doom_choice(&mut self, r: &Rules, a: &Lord, u: &Body, n: usize) -> Option<usize> {
        let f = &r.war.forms[a.form];
        if let Some(i) = birth::clip(r, a.form).filter(|_| self.births(r)) {
            return Some(i);
        }
        let mut m = self.mind(a.id);
        let mut best = None;
        for wide in [false, true] {
            // The great move by its own size first, then the lesser ones by their longer reach.
            let clip = if wide { war::BASIC } else { war::ULT };
            let (h, reach) = self.hand(r, a, clip, n);
            let sense = Sense::new(self, r, a, u, &m, h);
            let act = choose(self, r, &sense);
            best = act.and_then(|act| f.clips.iter().position(|c| c.key == act));
            if reach == 1. && !wide && reach_of(r, a.form, war::BASIC) > 1. && best != Some(war::ULT) {
                best = None;
                continue;
            }
            break;
        }
        if a.form == war::CANNON && best == Some(war::ULT) {
            m.count = 0
        }
        self.s.doom.minds.push(m);
        best
    }
    pub fn doom_ready(&self, m: &Mind, clip: usize) -> bool {
        m.waits.get(&clip).is_none_or(|t| *t <= self.s.step)
    }
    /// Begins clip number `clip`. The first five forms' great moves run as rites instead.
    pub fn begin_doom(&mut self, r: &Rules, a: &mut Lord, clip: usize) {
        let now = self.s.step;
        let f = &r.war.forms[a.form];
        let c = &f.clips[clip];
        if c.key == Stunt::Birth {
            return self.deliver(r, a);
        }
        self.s.emit(crate::events::Event::Rite { actor: a.id, form: a.form, clip });
        a.clip = clip;
        a.start = now;
        let rest = if a.wrath > now { f.rest / (1. + r.war.bond.haste) } else { f.rest };
        a.ready = now + war::step(c.seconds + rest);
        if clip == war::ULT {
            a.next = now + war::step(c.wait)
        }
        let mut m = self.mind(a.id);
        m.waits.insert(clip, now + ticks(c.wait));
        m.picks.clear();
        m.gate = a.last;
        matriarch::started(self, c.key, &mut m);
        engine::started(c.key, &mut m);
        if c.key == Stunt::Redden {
            let (h, _) = self.hand(r, a, clip, 1);
            let at = [a.last.0 / h.k, 0., a.last.1 / h.k];
            self.portend(Sign::Bud, h, at, a.yaw, 1., &[]).bound = true
        }
        m.skip = 0;
        m.spare = 0.;
        self.s.doom.minds.push(m)
    }
    /// One step of the move `a` is in. True once it has gone over into another clip.
    pub fn play_doom(&mut self, r: &Rules, a: &mut Lord, u: &mut Body, n: usize) -> bool {
        let f = &r.war.forms[a.form];
        let c = &f.clips[a.clip];
        let t = self.s.seconds(a.start);
        let (h, reach) = self.hand(r, a, a.clip, n);
        let mut m = self.mind(a.id);
        let was = t - DT * (1 + m.skip) as f32;
        let mut turn = Turn { r, f, a, u, m: &mut m, act: c.key, h, reach, was, t };
        let hit = c.hits.first().copied().unwrap_or(0.);
        if follows(c.key) && t < hit - 0.12 {
            self.pivot_by(f, turn.a, 0.8)
        }
        during(self, &mut turn);
        let beats = Beats { was, t };
        for k in beats.hits(&c.hits) {
            land(self, &mut turn, k)
        }
        let mut turned = false;
        if t >= c.seconds {
            turned = self.over(&mut turn)
        }
        for (index, _) in beats.due(&c.sounds, |cue| cue.0) {
            self.s.emit(crate::events::Event::Beat { p: u.pos, form: a.form, clip: a.clip, index })
        }
        // The clip runs ahead by whole steps; what is left over waits for the next one.
        m.spare += engine::rate(c.key, m.both, &c.hits, t) - 1.;
        m.skip = if turned { 0 } else { m.spare as u32 };
        m.spare -= m.skip as f32;
        a.start -= m.skip;
        a.ready -= m.skip;
        self.s.doom.minds.push(m);
        turned
    }
    /// What a clip that has run out goes over into.
    fn over(&mut self, q: &mut Turn) -> bool {
        let next = match q.act {
            Stunt::Dive => Stunt::Under,
            Stunt::Under => {
                matriarch::rise(q);
                Stunt::Breach
            }
            act => {
                let Some(w) = waking(q.a.form).filter(|w| w.goes == act) else { return false };
                q.a.form = w.into;
                q.a.next = self.s.step;
                q.u.k = UnitKind::LORDS[w.into];
                q.f = &q.r.war.forms[w.into];
                // The waits are told by the place of a clip, and it has other clips now.
                q.m.waits.clear();
                w.comes
            }
        };
        let clip = q.f.clips.iter().position(|c| c.key == next).expect("the clip it goes over into");
        q.a.clip = clip;
        q.a.start = self.s.step;
        q.a.ready = self.s.step + war::step(q.f.clips[clip].seconds + q.f.rest);
        true
    }
}
/// Whether it goes on turning after its mark until its first blow.
fn follows(act: Stunt) -> bool {
    use Stunt::*;
    !matches!(act, Sweep | Breach | Under | Dive | Spikes | Ram | Starfall | Shroud | Arise | Birth)
        && !matches!(act, Shower | Swap | Redden | Lance | Swarm | Puppets | Banquet | Unfurl)
}
fn choose(g: &Sim, r: &Rules, q: &Sense) -> Option<Stunt> {
    match q.form {
        war::JAWS => matriarch::choose(g, r, q),
        war::SLAB => ossuary::choose(g, r, q),
        war::CANNON => engine::choose(g, r, q),
        war::SUNDER => eclipse::choose(g, r, q),
        war::GOD => god::choose(g, r, q),
        war::VIGIL => widow::choose(g, r, q),
        war::ANCESTOR => crimson::choose(g, r, q),
        _ => None,
    }
}
fn land(g: &mut Sim, q: &mut Turn, k: usize) {
    if q.act == Stunt::Birth {
        return birth::land(g, q, k);
    }
    match q.a.form {
        war::JAWS => matriarch::land(g, q, k),
        war::SLAB => ossuary::land(g, q, k),
        war::CANNON => engine::land(g, q, k),
        war::SUNDER => eclipse::land(g, q, k),
        war::GOD => god::land(g, q, k),
        war::VIGIL => widow::land(g, q, k),
        war::ANCESTOR => crimson::land(g, q, k),
        _ => {}
    }
}
fn during(g: &mut Sim, q: &mut Turn) {
    if q.act == Stunt::Birth {
        return birth::during(g, q);
    }
    match q.a.form {
        war::JAWS => matriarch::during(g, q),
        war::SLAB => ossuary::during(g, q),
        war::CANNON => engine::during(g, q),
        war::SUNDER => eclipse::during(g, q),
        war::GOD => god::during(g, q),
        war::VIGIL => widow::during(g, q),
        war::ANCESTOR => crimson::during(g, q),
        _ => {}
    }
}
