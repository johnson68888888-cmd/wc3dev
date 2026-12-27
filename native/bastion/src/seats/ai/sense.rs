//! Seat-local observations. Only visible contacts enter memory. A visible empty plot retires a lead.
use super::*;
use std::collections::BTreeSet;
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
    pub danger: Option<P>,
    pub hurt: bool,
    pub income: [i32; 4],
    pub pop: (i32, i32),
}
impl Sim {
    fn manual(&self) -> BTreeSet<u32> {
        let mut locks = BTreeSet::new();
        locks.extend(self.history.released.iter().filter(|(t, _)| *t + 30 * HZ > self.s.step).map(|x| x.1));
        for o in self.history.orders.iter().rev().take_while(|o| o.step + 30 * HZ > self.s.step) {
            match &o.input {
                Order::Move { units, .. }
                | Order::Attack { units, .. }
                | Order::Hold { units }
                | Order::Stop { units } => locks.extend(units),
                Order::Gear { .. }
                | Order::Buy { .. }
                | Order::Sell { .. }
                | Order::Rearrange { .. }
                | Order::Use { .. }
                | Order::Cast { .. }
                | Order::Gift { .. }
                | Order::Learn { .. }
                | Order::Toggle { .. } => {
                    locks.insert(self.s.seats[o.seat].leader.id);
                }
                _ => {}
            }
        }
        locks
    }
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
        self.intel.retain(|v| !s.visible(v.p) && v.seen + HZ * 300 > s.step);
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
            } else if u.seat.in_set(lent) && !u.hero() && !locks.contains(&u.id) && u.post == 0 && u.k != GHOUL {
                escorts.push(u)
            } else if s.enemy(u.seat) && s.visible(u.pos) && !(u.hero() && !s.seats[u.seat].leader.visible(s.step)) {
                if !u.asleep && u.camp == 0 && home.dist2(u.pos) < nearest {
                    danger = Some(u.pos);
                    nearest = home.dist2(u.pos);
                }
                foes.push(u);
            }
        }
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
        self.sites.iter().copied().find(|b| b.k == k && b.ready())
    }
    pub fn number(&self, k: UnitKind) -> usize {
        self.men.iter().filter(|u| u.k == k).count()
            + self.sites.iter().flat_map(|b| b.queue.iter()).filter(|&&q| q == k).count()
    }
    pub fn wave(&self) -> bool {
        !self.g.s.mode.waves.is_empty()
    }
    pub fn pvp(&self) -> bool {
        self.g.s.opposing_sites()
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
        let cost = |k: &Intel| {
            let level = if k.base { 0.08 } else { 1. };
            let defenders = if k.base && self.pace.level >= 3 && k.seen == self.t {
                self.foes.iter().filter(|u| u.camp == 0 && u.pos.dist2(k.p) < 24. * 24.).count() as f32
            } else {
                0.
            };
            self.home.dist2(k.p) * level + defenders * 45.
        };
        self.plan.intel.iter().min_by(|a, b| cost(a).total_cmp(&cost(b)))
    }
    pub fn returning(&self) -> bool {
        self.g.s.waves.iter().any(|w| !self.r.final_wave(w.number) && w.next.saturating_sub(self.t) < HZ * 22)
    }
    pub fn allies(&self) -> impl Iterator<Item = &Slot> {
        let s = &self.g.s;
        s.mode.seats.iter().filter(move |v| v.id != s.acting && v.base && s.friendly(v.id) && !s.seats[v.id].eliminated)
    }
}
