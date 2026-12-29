//! Machine cooldowns, target choice, movement and clip playback.
use super::*;
impl Sim {
    pub(super) fn run(&mut self, r: &Rules, e: &mut Engine, i: usize) {
        let now = self.s.step;
        let u = self.s.units[i];
        let Some(m) = r.sky.machine(u.k) else { return };
        e.rest -= DT;
        e.wait -= DT;
        if u.asleep {
            if m.has(Feat::Sleep) || m.role == Role::Ascended {
                self.lull(r, e, i)
            }
            return;
        }
        if e.slept {
            e.slept = false;
            e.begin(Feat::Wake)
        }
        let sealed = e.act.is_some_and(Feat::sealed);
        self.s.units[i].condition.guard = if sealed { 1e9 } else { 0. };
        if !sealed {
            if m.role == Role::Emperor && u.hp < u.max * r.sky.turns && !self.staged() {
                e.begin(Feat::Ascend)
            } else if u.stun > now || u.rise > now {
                // A great move of the emperor is never broken off.
                if m.great.is_empty() || e.act.is_none_or(Feat::common) {
                    if e.act.take().is_some() {
                        self.s.units[i].condition.casting = 0
                    }
                    return;
                }
                self.s.units[i].stun = 0
            }
        }
        if e.act.is_some() {
            return self.act(r, m, e, i);
        }
        if u.goal.is_some() || self.tend(r, m, e, i) {
            return;
        }
        self.choose_machine_move(r, m, e, i, &u)
    }
    fn choose_machine_move(&mut self, r: &Rules, m: &Machine, e: &mut Engine, i: usize, u: &Body) {
        let now = self.s.step;
        let near = self.foes_near(r, u.seat, u.pos, m.cast.max(m.reach) + m.body);
        let Some(foe) = Self::preferred_foe(&near, u.victim) else { return };
        let gap = math::sqrt(foe.p.dist2(u.pos)) - m.body - foe.r;
        let great = self.lab.as_ref().map_or(e.wait <= 0. && gap < m.cast, |l| !l.blows() && l.slot().is_some());
        let act = if great {
            Some(match self.lab.as_ref().and_then(|l| l.slot()) {
                Some(k) => m.slots().get(k).copied().unwrap_or(Feat::Skill),
                None => e.choose(m, gap),
            })
        } else if e.rest <= 0. && self.lab.as_ref().is_none_or(|l| l.blows()) {
            e.pick(m, gap)
        } else {
            None
        };
        if let Some(act) = act
            && e.rest <= 0.
        {
            e.friend = 0;
            e.mark = foe.id;
            e.aim = foe.p;
            self.strike(m, e, i, act, great);
        } else if gap <= m.reach * 0.8 {
            // Out of breath: it stands and faces its foe.
            self.s.units[i].condition.casting = now + 1;
            self.face(i, foe.p, 1.)
        }
    }
    pub(super) fn strike(&mut self, m: &Machine, e: &mut Engine, i: usize, act: Feat, great: bool) {
        e.begin(act);
        if great {
            e.wait = m.wait;
            e.full = m.role == Role::Ascended && e.charge >= 4;
            if e.full {
                e.charge = 0
            }
        }
        let u = &mut self.s.units[i];
        u.condition.casting = self.s.step + ticks(m.clip(act).seconds);
        u.swing = 0
    }
    /// The emperor kneels, whole again in his first form, until somebody wakes him.
    fn lull(&mut self, r: &Rules, e: &mut Engine, i: usize) {
        if !e.slept {
            if let Some(first) = r.sky.form(Role::Emperor) {
                self.become_form(r, e, i, first.unit)
            }
            e.slept = true;
            e.begin(Feat::Sleep)
        }
        e.was = e.t;
        e.t += DT;
        let Some(m) = r.sky.machine(self.s.units[i].k) else { return };
        if e.t >= m.clip(Feat::Sleep).seconds {
            e.t = 0.;
            e.was = 0.
        }
    }
    fn become_form(&mut self, r: &Rules, e: &mut Engine, i: usize, k: UnitKind) {
        let u = &mut self.s.units[i];
        if u.k != k {
            u.max *= r.units[k].hp / r.units[u.k].hp;
            u.k = k
        }
        u.hp = u.max;
        u.condition.second = r.sky.machine(k).is_some_and(|m| m.role == Role::Emperor);
        (e.charge, e.turn, e.full) = (0, 0, false)
    }
    fn act(&mut self, r: &Rules, m: &Machine, e: &mut Engine, i: usize) {
        let act = e.act.unwrap();
        let c = m.clip(act);
        // Overload makes the claws faster, never the great moves.
        let hot = m.role == Role::Ascended && matches!(act, Feat::Attack | Feat::AttackL);
        let delta = DT * if hot { 1. + 0.09 * e.charge as f32 } else { 1. };
        let beats = Beats::advance(&mut e.was, &mut e.t, delta, &mut self.s.units[i], self.s.step);
        let t = beats.t;
        let at = |id: u32| self.near.index_of(&id).map(|&j| &self.s.units[j]).filter(|q| q.alive()).map(|q| q.pos);
        if let Some(p) = at(e.friend) {
            self.face(i, p, 1.)
        } else if let Some(p) = at(e.mark)
            && t < c.hits.first().copied().unwrap_or(0.) - 0.1
        {
            e.aim = p;
            self.face(i, p, 1.2)
        }
        self.dash(r, m, e, i, c);
        self.during(r, m, e, i, act);
        for index in beats.sounds(&c.sound) {
            self.s.emit(crate::events::Event::Forge { p: self.s.units[i].pos, index })
        }
        for k in beats.hits(&c.hits) {
            self.beat(r, m, e, i, acts::Contact { act, k, at: c.at[k] })
        }
        if t < c.seconds {
            return;
        }
        if act == Feat::Dive && e.full {
            // The star falls twice.
            e.full = false;
            return e.begin(Feat::Dive);
        }
        if act == Feat::Ascend
            && let Some(next) = r.sky.form(Role::Ascended)
        {
            self.become_form(r, e, i, next.like(m, self.s.units[i].k));
            e.begin(Feat::Born);
            e.t = t - r.sky.swap;
            e.was = e.t;
            return;
        }
        e.act = None;
        e.rest = if self.staged() { 0.45 } else { m.rest };
        self.s.units[i].condition.casting = self.s.step
    }
    fn dash(&mut self, r: &Rules, m: &Machine, e: &mut Engine, i: usize, c: &Clip) {
        for (k, d) in c.dash.iter().enumerate() {
            if e.t < d.from || e.was >= d.to {
                continue;
            }
            if e.leg != k as i32 {
                if k > 0 {
                    self.next_mark(r, e, i)
                }
                e.leg = k as i32;
                e.pace = match d.way {
                    Some(way) => way,
                    None => {
                        let u = &mut self.s.units[i];
                        u.yaw = u.pos.aim(e.aim);
                        (math::sqrt(u.pos.dist2(e.aim)) - m.body - m.reach * 0.55).max(0.)
                    }
                };
            }
            let by = e.pace * (DT.min(d.to - e.was) / (d.to - d.from)).max(0.);
            let mut u = self.s.units[i];
            let yaw = u.yaw;
            self.slide_foe(&mut u, yaw, by);
            self.s.units[i] = u
        }
    }
    /// The next of several leaps goes for somebody it has not sealed yet.
    fn next_mark(&mut self, r: &Rules, e: &mut Engine, i: usize) {
        let u = self.s.units[i];
        let near = self.foes_near(r, u.seat, u.pos, 11.);
        if let Some(q) = near.iter().find(|q| !e.seals.contains(&q.id)).or(near.iter().find(|q| q.id == e.mark)) {
            e.mark = q.id;
            e.aim = q.p
        }
    }
}
