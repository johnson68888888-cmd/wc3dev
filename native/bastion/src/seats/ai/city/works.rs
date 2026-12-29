//! Offer one paid project at a time, accounting for every unfinished site on this seat.
use super::super::{
    assistance::Wallet,
    defenses::{Defenses, MAX_LINE, Schedule},
};
use super::*;
use crate::{deeds::sky::Mech, seats::deputy::Plot};
pub(super) fn advise(v: &View, p: &mut Proposals) {
    let s = &v.g.s;
    if s.trip.is_none() {
        return;
    }
    let rules = &v.r.siege.defenses;
    let forge = s.landmark(v.r, s.acting, "sky-works");
    if forge {
        rush(v, p, rules);
    }
    if !forge && !s.landmark(v.r, s.acting, "arcane-college") {
        return;
    }
    if v.count(TOWER) >= rules.towers
        && v.count(Building::BARRACKS) > 0
        && v.count(MILL) > 0
        && v.income[1] >= rules.wood
    {
        p.works(rules.priority);
    }
}

fn rush(v: &View, p: &mut Proposals, d: &Defenses) {
    let s = &v.g.s;
    let plants = &s.war_of_forge.plants;
    let reach = math::square(v.r.sky.yard.overload.r);
    for w in plants {
        if w.id != Mech::P04 || w.seat != s.acting || !w.run || w.off || w.cool > 0. || v.owner.ai.held(w.site) {
            continue;
        }
        // Orders run before the next power update. The grid may still include a destroyed plant.
        if !v.sites.iter().any(|b| b.id == w.site && b.ready()) || Supply::survey(v).spare < 0 {
            continue;
        }
        let firing = plants.iter().filter(|g| {
            g.seat == w.seat
                && g.run
                && !g.off
                && g.gun.as_ref().is_some_and(|gun| gun.since < d.heat)
                && g.p.dist2(w.p) <= reach
        });
        if firing.take(d.rush).count() >= d.rush {
            p.offer(d.drive, Order::Overload { site: w.site });
        }
    }
}

struct Projects<'a> {
    v: &'a View<'a>,
    d: &'a Defenses,
    cash: Wallet,
    tier: usize,
    wave: u32,
    phase: u32,
    turn: u32,
    placing: bool,
}
pub(in crate::seats::ai) fn choose(v: &View, cash: &mut Wallet) -> Option<Plot> {
    let s = &v.g.s;
    let d = &v.r.siege.defenses;
    // A hero-only decision must not advance the deputy's construction calendar.
    let cursor = if v.goals().is_some() { v.t / (v.r.deputy.think * HZ) } else { v.plan.turns.saturating_sub(1) };
    let job = Projects {
        v,
        d,
        cash: *cash,
        tier: v.r.horde_tier(s.difficulty),
        wave: s.phase().number,
        phase: cursor % d.interval,
        turn: cursor / d.interval,
        placing: !s.fighting_wave(v.r) || v.hurt || v.danger.is_some(),
    };
    if s.landmark(v.r, s.acting, "sky-works") {
        let mut saving = None;
        if let Some(plot) = job.machines(&mut saving) {
            return Some(plot);
        }
        if let Some(k) = saving
            && job.full()
        {
            let def = &v.r.buildings[k];
            let ticks = v.r.siege.muster.reserve_ticks;
            if def.gold <= cash.0 + v.income[0] * ticks && def.wood <= cash.1 + v.income[1] * ticks {
                cash.0 = (cash.0 - def.gold).max(0);
                cash.1 = (cash.1 - def.wood).max(0);
            }
        }
    }
    if job.phase == d.turn && job.placing && s.landmark(v.r, s.acting, "arcane-college") {
        return Projects { cash: *cash, ..job }.spires();
    }
    None
}
impl Projects<'_> {
    fn may(&self, k: Building) -> bool {
        self.v.g.s.contract_building(self.v.r, k).is_ok()
    }
    fn pays(&self, k: Building) -> bool {
        let b = &self.v.r.buildings[k];
        b.gold <= self.cash.0 && b.wood <= self.cash.1
    }
    fn full(&self) -> bool {
        let b = &self.d.battery;
        let total = self.v.count(TOWER) + self.v.count(Building::FROST) + self.v.count(Building::BALLISTA);
        total >= b.human[self.tier].min(b.first + self.wave as usize * b.cold_cost)
    }
    fn raise(&self, k: Building) -> Option<Plot> {
        let r = self.v.r;
        let gun = r.sky.yard.work(k).is_some_and(|w| w.id.gun()) || self.d.spires.line.contains(&k);
        let emplace = gun && self.cash.1 >= r.buildings[k].wood + self.d.battery.wall_buffer;
        battery::place(self.v, k, self.turn, emplace)
    }
    fn works<'a>(&'a self, plan: &'a Schedule, n: usize) -> impl Iterator<Item = Building> + 'a {
        plan.works.iter().filter_map(move |&(at, k)| (n >= at && self.v.count(k) == 0 && self.may(k)).then_some(k))
    }
    fn spires(&self) -> Option<Plot> {
        let d = &self.d.spires;
        let n = d.line.iter().map(|&k| self.v.count(k)).sum::<usize>();
        let next = d.line[n % d.line.len()];
        let line = (n < d.target(self.tier, self.wave) && self.may(next)).then_some(next);
        self.works(d, n).chain(line).filter(|&k| self.pays(k)).find_map(|k| self.raise(k))
    }
    fn gun(&self, n: usize) -> Option<Building> {
        let d = &self.d.machines;
        if n >= d.target(self.tier, self.wave) {
            return None;
        }
        let mut allowed = [None; MAX_LINE];
        let mut len = 0;
        for &k in &d.line {
            if self.may(k) {
                allowed[len] = Some(k);
                len += 1;
            }
        }
        if len == 0 { None } else { allowed[n % len] }
    }
    fn plant(&self) -> Option<Building> {
        let mut fallback = None;
        for &k in &self.d.plants {
            if self.may(k) {
                if self.pays(k) {
                    return Some(k);
                }
                fallback = Some(k);
            }
        }
        fallback
    }
    fn machines(&self, saving: &mut Option<Building>) -> Option<Plot> {
        let grid = Supply::survey(self.v);
        let line = self.gun(grid.guns);
        let mut tried = false;
        let mut first = true;
        for k in self.works(&self.d.machines, grid.guns).chain(line) {
            let power = self.v.r.sky.yard.work(k)?.power;
            let next = if grid.spare + power >= self.d.spare {
                k
            } else if tried || grid.spare + grid.pending + power >= self.d.spare {
                continue;
            } else {
                tried = true;
                self.plant()?
            };
            if first && !self.pays(next) {
                *saving = Some(next);
            }
            first = false;
            if !self.placing || self.phase != 0 {
                break;
            }
            if self.pays(next)
                && let Some(plot) = self.raise(next)
            {
                return Some(plot);
            }
        }
        if !tried && grid.spare + grid.pending < self.d.spare && grid.guns > 0 && self.phase == 0 && self.placing {
            let plant = self.plant()?;
            if self.pays(plant) {
                return self.raise(plant);
            }
        }
        None
    }
}
struct Supply {
    guns: usize,
    spare: i32,
    pending: i32,
}
impl Supply {
    fn survey(v: &View) -> Self {
        let s = &v.g.s;
        let y = &v.r.sky.yard;
        let shrine = if s.landmark(v.r, s.acting, "sky-shrine") { y.shrine } else { 0 };
        let mut grid = Self { guns: 0, spare: shrine, pending: 0 };
        for b in &v.sites {
            let Some(w) = y.work(b.k) else { continue };
            grid.guns += usize::from(w.id.gun());
            // Reserve for switched-off guns too. An unfinished generator cannot run a gun yet.
            if w.power > 0 && !b.ready() {
                grid.pending += w.power;
            } else {
                grid.spare += w.power;
            }
        }
        grid
    }
}
