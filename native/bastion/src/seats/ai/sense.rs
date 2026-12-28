//! Seat-local observations. Only visible contacts enter memory. A visible empty plot retires a lead.
use super::*;
pub(super) struct View<'a> {
    pub g: &'a Sim,
    pub r: &'a Rules,
    pub pace: &'a Pace,
    pub plan: &'a Plan,
    pub owner: &'a Seat,
    pub home: P,
    pub t: u32,
    pub men: Vec<&'a Body>,
    pub escorts: Vec<&'a Body>,
    pub champion: Option<&'a Body>,
    pub foes: Vec<&'a Body>,
    pub sites: Vec<&'a Site>,
    pub roads: Vec<P>,
    pub zones: Vec<(P, f32)>,
    pub danger: Option<P>,
    pub hurt: bool,
    pub income: [i32; 4],
    pub pop: (i32, i32),
}
impl Plan {
    fn observe(&mut self, s: &State, r: &Rules, a: &Seat, income: [i32; 4]) {
        for (i, stock) in [a.gold, a.wood].into_iter().enumerate() {
            let gap = HZ * r.income;
            let paid = ((s.step - 1) / gap - self.measured.saturating_sub(1) / gap) as i32;
            let spent = (self.previous[i] - stock + paid * income[i]).max(0);
            self.demand[i] = (3 * self.demand[i] + spent.min(5000)) / 4;
            self.previous[i] = stock;
        }
        self.measured = s.step;
        if !s.opposing_sites() {
            return;
        }
        self.intel.retain(|v| !s.visible(v.p) && (v.base || v.seen + HZ * 300 > s.step));
        for b in &s.sites {
            if !s.enemy(b.seat) || b.hp <= 0. || b.wall() || !s.sees_site(r, b) {
                continue;
            }
            let seen = Intel { id: b.id, p: b.p, base: b.k == CC, armed: b.defensive(r), seen: s.step };
            if let Some(old) = self.intel.iter_mut().find(|v| v.id == b.id) {
                *old = seen
            } else if self.intel.len() < 96 {
                self.intel.push(seen)
            } else if seen.base
                && let Some(old) = self.intel.iter_mut().find(|v| !v.base)
            {
                *old = seen
            }
        }
    }
}
impl<'a> View<'a> {
    pub fn gather(g: &'a Sim, r: &'a Rules, pace: &'a Pace, plan: &'a mut Plan) -> Option<Self> {
        let s = &g.s;
        let a = &s.seats[s.acting];
        let home = s.base(s.acting)?.p;
        let sites = s.sites.iter().filter(|b| b.seat == s.acting && b.hp > 0.).collect::<Vec<_>>();
        let hurt = sites.iter().any(|b| b.hit != 0 && b.hit + 8 * HZ >= s.step);
        let locks = g.manual();
        let mut men = Vec::new();
        let mut escorts = Vec::new();
        // Borrowed soldiers can defend a trusted ally. Never count them against its budget or send them scouting.
        let mut lent = 0;
        for owner in s.live_seats().filter(|&id| id != s.acting && s.controls(id)) {
            if members(s.seats[owner].grants & s.teams.ai).find(|&id| !s.seats[id].eliminated) == Some(s.acting) {
                lent |= owner.bit();
            }
        }
        let recent = (lent != 0).then(|| g.recently_ordered(r));
        let mut foes = Vec::new();
        let mut champion = None;
        let mut nearest = math::square(32.);
        let mut danger = None;
        for u in &s.units {
            if !u.alive() {
                continue;
            }
            if u.seat == s.acting {
                if locks.contains(&u.id) || u.post > 0 || u.k == GHOUL {
                    continue;
                }
                if u.hero() { champion = Some(u) } else { men.push(u) }
            } else if u.seat.in_set(lent)
                && !u.hero()
                && recent.as_ref().is_none_or(|ids| !ids.contains(&u.id))
                && !locks.contains(&u.id)
                && u.post == 0
                && u.k != GHOUL
            {
                escorts.push(u)
            } else if s.enemy(u.seat) && s.visible(u.pos) && !(u.hero() && !s.seats[u.seat].leader.visible(s.step)) {
                if !u.asleep && u.camp == 0 && home.dist2(u.pos) < nearest {
                    danger = Some(u.pos);
                    nearest = home.dist2(u.pos);
                }
                foes.push(u);
            }
        }
        // Score hundreds of candidate lots against a single snapshot of owned land and allied roads.
        let roads = s.sites.iter().filter(|b| b.k == CC && s.friendly(b.seat)).map(|b| b.p).collect();
        let zones =
            sites.iter().filter(|b| b.ready()).map(|b| (b.p, r.preset.zone(a.tech.design(r, b.k).zone))).collect();
        let income = g.revenue(r);
        plan.observe(s, r, a, income);
        Some(Self {
            g,
            r,
            pace,
            plan,
            owner: a,
            home,
            t: s.step,
            men,
            escorts,
            champion,
            foes,
            sites,
            roads,
            zones,
            danger,
            hurt,
            income,
            pop: g.population(r),
        })
    }
    pub fn count(&self, k: Building) -> usize {
        self.sites.iter().filter(|b| b.k == k).count()
    }
    pub fn ready(&self, k: Building) -> Option<&Site> {
        self.sites.iter().copied().find(|b| b.k == k && b.ready() && !self.owner.ai.held(b.id))
    }
    pub fn number(&self, k: UnitKind) -> usize {
        self.men.iter().filter(|u| u.k == k).count()
            + self.sites.iter().flat_map(|b| b.queue.iter()).filter(|&&q| q == k).count()
    }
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
    pub fn patrol_site(&self, starts: &[P], patrol: u32) -> P {
        // Inspect nearby public strongholds from a different starting point in each city.
        let i = starts.iter().position(|&q| q == self.home).unwrap_or_default();
        let k = patrol as usize % (starts.len() + 3);
        let (offset, len) = if k < 3 { (k, 3) } else { (k - 3, starts.len()) };
        let forward = self.g.s.land.seed.is_multiple_of(2);
        let delta = if forward { 1 + offset } else { len - 1 - offset };
        starts[(i + delta) % len]
    }
    // When the first line holds, look for an approach deeper in the town. Consider public
    // starts near observed buildings. A visible but empty start is never evidence.
    fn foothold(&self) -> Option<P> {
        let t = self.g.s.trip?;
        if !self.relief() || self.plan.intel.is_empty() || self.plan.intel.iter().any(|b| b.base) {
            return None;
        }
        self.r.maps[t.key]
            .starts
            .iter()
            .copied()
            .filter(|&q| q != self.home && !self.g.s.visible(q))
            .filter_map(|q| {
                let count = self.plan.intel.iter().filter(|b| b.p.dist2(q) <= math::square(self.r.siege.near)).count();
                // A patrol can cross the edge of a town between two decisions. On ground
                // it once saw, require several corroborating sightings before turning inland.
                let clustered = self.t >= self.r.siege.muster.rotation.after * HZ && count >= self.r.siege.screen;
                (count > 0 && (self.g.s.shade(q) == 0 || clustered)).then_some((count, q))
            })
            .max_by_key(|&(n, _)| n)
            .map(|(_, q)| q)
    }
    pub fn pvp(&self) -> bool {
        self.g.s.opposing_cities()
    }
    pub fn front(&self) -> P {
        let p = self.danger.or_else(|| self.objective().map(|k| k.p)).unwrap_or_else(|| {
            let w = self.g.s.phase();
            if self.wave() && w.number > 0 {
                let (x, z) = [(0., -1.), (1., 0.), (0., 1.), (-1., 0.)][w.direction];
                self.home.offset(x, z)
            } else {
                P::default()
            }
        });
        let (x, z) = (p.0 - self.home.0, p.1 - self.home.1);
        if x.abs() > z.abs() {
            P(math::sign(x), 0.)
        } else if z == 0. {
            P(0., 1.)
        } else {
            P(0., math::sign(z))
        }
    }
    pub fn objective(&self) -> Option<&Intel> {
        // Contact with the garrison should not redirect the entire army onto
        // a different, distant front in the middle of its attack.
        if self.plan.task == Task::Advance
            && self.plan.issued + 25 * HZ > self.t
            && self.pace.level >= 3
            && let Some(b) = self.plan.intel.iter().find(|b| b.base && b.p.dist2(self.plan.point) < 22. * 22.)
        {
            return Some(b);
        }
        // Scout the other approach after a failed attack. Do not change the
        // reference point between the muster and the assault. A public start
        // alone is never an objective. Only intelligence from visible sites is used.
        let marching = matches!(self.plan.task, Task::Regroup | Task::Advance);
        let attempts = self.offensives().saturating_sub(u32::from(marching));
        let opening =
            self.g.s.trip.filter(|_| attempts < 3).map(|t| self.patrol_site(&self.r.maps[t.key].starts, attempts % 2));
        let start = self.foothold().unwrap_or(self.home);
        let cost = |k: &Intel| {
            let level = if k.base { 0.08 } else { 1. };
            let defenders = if k.base && self.pace.level >= 3 && k.seen == self.t {
                self.foes.iter().filter(|u| u.camp == 0 && u.pos.dist2(k.p) < 24. * 24.).count() as f32
            } else {
                0.
            };
            let keep = if self.plan.task == Task::Advance && self.plan.point.dist2(k.p) < 25. * 25. { 0.4 } else { 1. };
            let front = if opening.is_some_and(|q| q.dist2(k.p) < 27. * 27.) { 0.02 } else { 1. };
            let route = (start.dist2(k.p) * level + defenders * 45.) * keep * front;
            if k.base && self.pace.level >= 3 && attempts >= 4 { route * self.r.siege.prefer_keep } else { route }
        };
        self.plan.intel.iter().min_by(|a, b| cost(a).total_cmp(&cost(b)))
    }
    pub fn returning(&self) -> bool {
        self.g.s.waves.iter().any(|w| !self.g.s.last_wave(self.r, w.number) && w.next.saturating_sub(self.t) < HZ * 22)
    }
    pub fn allies(&self) -> impl Iterator<Item = &Slot> {
        let s = &self.g.s;
        s.mode.seats.iter().filter(move |v| v.id != s.acting && v.base && s.friendly(v.id) && !s.seats[v.id].eliminated)
    }
}
