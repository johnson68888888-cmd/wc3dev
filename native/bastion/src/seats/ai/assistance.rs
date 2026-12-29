//! City duties and the hero pilot use the same intelligence, command queue and wallet.
use super::*;
use crate::seats::deputy::{Goals, Policy};
impl Sim {
    pub(super) fn schedule_duties(&mut self, r: &Rules, pace: &mut Pace) -> (bool, bool) {
        let seat = self.s.acting;
        let t = self.s.step;
        let p = &r.deputy;
        let wave = self.s.phase();
        let fighting = self.s.fighting_wave(r);
        let imminent = !self.s.mode.waves.is_empty() && wave.next <= t + p.hero.warning * HZ;
        let m = &self.s.seats[seat].ai;
        let pilot = m.deputy.enabled(Domain::Hero);
        let on = m.level() != 0;
        let state = m.control.as_deref();
        let city = on && state.is_none_or(|d| d.next_city <= t);
        let hero = pilot && state.is_none_or(|d| d.next_hero <= t);
        let retreat = hero && self.pilot_retreat(p);
        let c = self.s.seats[seat].ai.control();
        if city {
            c.ruins.retain(|(at, _)| t - *at <= p.ruin_ttl * HZ);
            c.next_city = t + p.think * HZ;
            c.phase = if fighting {
                2
            } else if imminent {
                1
            } else if c.phase == 2 {
                3
            } else {
                0
            };
        }
        if hero {
            c.next_hero = t + ticks(p.hero.think);
            c.retreat = retreat
        }
        let next = match (on, pilot) {
            (true, true) => c.next_city.min(c.next_hero),
            (false, true) => c.next_hero,
            _ => c.next_city,
        };
        pace.interval = next.saturating_sub(t).max(1);
        pace.count = p.acts;
        (city, hero)
    }
    fn pilot_retreat(&self, p: &Policy) -> bool {
        let a = &self.s.seats[self.s.acting];
        if a.leader.id == 0 || a.ai.held(a.leader.id) {
            return false;
        }
        let Some(u) = self.s.units.iter().find(|u| u.id == a.leader.id && u.alive()) else { return false };
        let stats = &p.hero;
        let ratio = if a.ai.control.as_ref().is_some_and(|c| c.retreat) { stats.resume } else { stats.retreat };
        u.hp < u.max * ratio
            || self
                .s
                .units
                .iter()
                .filter(|v| {
                    v.alive()
                        && !v.asleep
                        && self.s.enemy(v.seat)
                        && self.s.visible(v.pos)
                        && v.pos.dist2(u.pos) <= math::square(stats.surround_r)
                })
                .take(stats.surround_count)
                .count()
                >= stats.surround_count
    }
}
impl View<'_> {
    pub(super) fn goals(&self) -> Option<&Goals> {
        self.owner.ai.goals(self.r)
    }
    pub(super) fn full(&self) -> bool {
        self.owner.ai.level() == 4
    }
    pub(super) fn draft(&self, p: &mut Proposals) -> bool {
        let Some(d) = &self.owner.ai.control else { return false };
        if d.reviewing {
            return true;
        }
        let n = d.plans.len();
        let phase = self.g.s.phase();
        if n == 0 || d.level < 2 || phase.remaining > 0 || phase.king_at > 0 || !phase.extra.is_empty() {
            return false;
        }
        let count = if self.full() { n.min(self.r.deputy.sector) } else { 1 };
        for i in 0..count {
            let j = if i + 1 == count && count < n && self.full() { i + self.plan.turns as usize % (n - i) } else { i };
            let plan = d.plans[j];
            if plan.executable(self.g, self.r) {
                p.offer(150, plan.order());
                return true;
            }
        }
        false
    }
}

pub(super) type Wallet = (i32, i32);
/// Reservations overlap. A hero alone can draw on the hero reserve. Research and all
/// construction spend the city allocation, only troop training uses the recruiting fund.
pub(super) struct Purses {
    pub(super) city: Wallet,
    army: Wallet,
    hero: Wallet,
    full: bool,
}
impl Purses {
    pub(super) fn new(v: &View) -> Self {
        let a = v.owner;
        let (g, w) = a.ai.money(v.r);
        let mut out =
            Self { city: ((a.gold - g).max(0), (a.wood - w).max(0)), hero: (0, 0), army: (0, 0), full: false };
        let Some(d) = a.ai.control.as_deref() else { return out };
        let Some(style) = v.goals() else { return out };
        if !v.full() {
            out.hero = ((a.gold - out.city.0).max(0), (a.wood - out.city.1).max(0));
            return out;
        }
        out.full = true;
        let r = v.r;
        let [recruit, hero] = style.quotas[d.phase];
        let keep = &r.deputy.keeps[d.keep];
        let revive = &r.champion.revive;
        let idle = v
            .sites
            .iter()
            .filter(|b| {
                b.k == Building::BARRACKS && b.ready() && !a.ai.held(b.id) && b.queue.is_empty() && !a.tech.busy(b.id)
            })
            .count() as i32;
        let divide = |funds: i32, floor: i32, reserve: i32, revive: i32, gold: bool| {
            let need = if a.hero.is_some() && a.leader.id == 0 { revive } else { 0 };
            let share = if a.hero.is_some() { math::floor(funds as f32 * hero) as i32 } else { 0 };
            let private = funds.min(reserve.max(need).max(share));
            let rest = (funds - floor.max(private)).max(0);
            let mut army = math::floor(rest as f32 * recruit) as i32;
            if gold && v.g.s.phase().number > 0 && d.phase == 0 {
                let price = r.units[UnitKind::RANGER].gold.max(1);
                army = army.max(price * idle.min(rest / price));
            }
            if !v.g.s.night(r) && idle > 0 && v.ready(Building::TOWER).is_some() {
                let rifle = &r.units[UnitKind::SNIPER];
                if v.pop.1 - v.pop.0 >= rifle.pop {
                    army = army.max(rest.min(if gold { rifle.gold } else { rifle.wood }))
                }
            }
            (rest - army, army, private)
        };
        (out.city.0, out.army.0, out.hero.0) = divide(a.gold, keep.gold, d.reserve, revive.gold, true);
        (out.city.1, out.army.1, out.hero.1) = divide(a.wood, keep.wood, 0, revive.wood, false);
        out
    }
    pub(super) fn payer(&mut self, v: &View, domain: Domain, cmd: Option<&Order>, price: Wallet) -> &mut Wallet {
        if v.goals().is_none() {
            return &mut self.city;
        }
        if domain == Domain::Hero && cmd.is_some() {
            if self.full {
                return &mut self.hero;
            }
            let extra = |(cost, have): (i32, i32)| cost.saturating_sub(have).max(0);
            if self.hero.0 + self.city.0 >= price.0 && self.hero.1 + self.city.1 >= price.1 {
                let (g, w) = (extra((price.0, self.hero.0)), extra((price.1, self.hero.1)));
                self.city.0 -= g;
                self.city.1 -= w;
                self.hero.0 += g;
                self.hero.1 += w
            }
            return &mut self.hero;
        }
        if self.full
            && let Some(Order::Train { k, .. }) = cmd
        {
            let enough = self.army.0 >= price.0 && self.army.1 >= price.1;
            let d = &v.r.deputy;
            let needs = v.men.len() < d.floor + d.per_wave * v.g.s.phase().number as usize || v.hurt;
            if enough || (!needs && *k != UnitKind::SNIPER) {
                return &mut self.army;
            }
        }
        &mut self.city
    }
}
impl State {
    pub(super) fn fighting_wave(&self, r: &Rules) -> bool {
        let wave = self.phase();
        wave.remaining > 0 || wave.king_at > 0 || !wave.extra.is_empty() || wave.number > 0 && self.night(r)
    }
}
