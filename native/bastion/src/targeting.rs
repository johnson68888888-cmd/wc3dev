//! Global ids survive casualties. Use a row index only within the current phase.
use crate::{
    game::Sim,
    math,
    model::*,
    space::footprint,
    space::reach::{Reach, gap, shoulder},
};

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Target {
    Unit(usize),
    Site(usize),
}
impl Target {
    pub fn id(self, s: &State) -> u32 {
        match self {
            Self::Unit(j) => s.units[j].id,
            Self::Site(j) => s.sites[j].id,
        }
    }
    pub fn pos(self, s: &State) -> P {
        match self {
            Self::Unit(j) => s.units[j].pos,
            Self::Site(j) => s.sites[j].p,
        }
    }
    pub fn contact(self, s: &State, r: &Rules, p: P) -> P {
        match self {
            Self::Unit(j) => s.units[j].pos,
            Self::Site(j) => s.sites[j].edge(r, p),
        }
    }
}
impl Site {
    pub fn edge(&self, r: &Rules, p: P) -> P {
        let (w, h) = r.buildings[self.k].dims(self.vertical);
        let (x, z) = (w as f32 * 0.5, h as f32 * 0.5);
        self.p.offset((p.0 - self.p.0).clamp(-x, x), (p.1 - self.p.1).clamp(-z, z))
    }
    pub fn wall(&self) -> bool {
        self.k.wall()
    }
    /// Friends walk through it. The maw of the horde parts for them while it still grows.
    pub fn passage(&self) -> bool {
        self.k.gate() && (self.ready() || self.k == Building::MAW && self.hp > 0.)
    }
    pub fn defensive(&self, r: &Rules) -> bool {
        r.buildings[self.k].damage > 0. || self.wall() || !self.crew.is_empty()
    }
}
impl State {
    pub fn opposing_cities(&self) -> bool {
        self.teams.foes(self.acting) & self.teams.bases != 0
    }
    pub fn opposing_sites(&self) -> bool {
        self.opposing_cities()
            || self
                .mode
                .waves
                .iter()
                .any(|src| self.enemy(src.seat) && self.seats[src.seat].colony.as_ref().is_some_and(|c| c.full))
    }
    pub fn sees_site(&self, r: &Rules, b: &Site) -> bool {
        self.teams.shares_sight(self.acting, b.seat)
            || self.visible(b.p)
            || footprint(b.p, r.buildings[b.k].dims(b.vertical)).any(|c| self.visible(P::center(c)))
    }
    pub fn strike_site(&mut self, r: &Rules, j: usize, attack: DamageKind, power: f32) {
        let owner = self.sites[j].seat;
        if !self.enemy(owner) || self.sites[j].hp <= 0. || power <= 0. {
            return;
        }
        let factor = self.fort_factor(r, owner) * self.strains(self.acting).siege(r);
        let b = &mut self.sites[j];
        let armor = (1. - r.studies.garrison.armor * b.crew.len() as f32).max(0.);
        let spec = b.spec(r, &self.seats[owner].tech);
        b.damage(self.step, armor * r.damage(power * factor, attack, spec, 0.).power, &mut self.events);
        if let Some(shell) = &mut b.shell {
            shell.attacker = Some(self.acting);
        }
        if b.hp <= 0. && b.k == Building::HOUSE {
            self.feed(r, self.acting, owner, r.colony.troops.feed_house);
        }
    }
    pub fn damage_sites(&mut self, r: &Rules, attack: DamageKind, power: f32, inside: impl Fn(&Site) -> bool) {
        if !self.opposing_sites() || power <= 0. {
            return;
        }
        for j in 0..self.sites.len() {
            let b = &self.sites[j];
            if self.enemy(b.seat) && b.hp > 0. && inside(b) {
                self.strike_site(r, j, attack, power)
            }
        }
    }
}
impl Sim {
    pub fn marked_target(&self, r: &Rules, id: u32) -> Option<Target> {
        if let Some(&i) = self.near.index_of(&id) {
            let u = &self.s.units[i];
            return (u.alive()
                && self.s.enemy(u.seat)
                && self.s.visible(u.pos)
                && self.near.cloaked[u.seat.index()] != id)
                .then_some(Target::Unit(i));
        }
        self.s
            .sites
            .iter()
            .position(|b| b.id == id && b.hp > 0. && self.s.enemy(b.seat) && self.s.sees_site(r, b))
            .map(Target::Site)
    }
    pub fn acquire(&self, r: &Rules, id: u32, p: P, range: f32, d: &Spec) -> Option<Target> {
        let can_siege = self.s.opposing_sites() && d.damage > 0.;
        let siege = can_siege && d.attack == DamageKind::SIEGE;
        let mut fort = None;
        if can_siege {
            if let Some(shooter) = self.s.tactics.attacker(id, self.s.step)
                && let Some(mark) = self.marked_target(r, shooter)
                && self.in_arc(r, p, mark.contact(&self.s, r, p), Reach::of(d, range), self.girth(r, d, mark))
            {
                return Some(mark);
            }
            if siege {
                fort = self.fort_in_range(r, p, range, d, siege);
                if let Some(Target::Site(i)) = fort
                    && self.s.sites[i].defensive(r)
                {
                    return fort;
                }
            }
        }
        if let Some(i) = self.aim_at(r, p, Reach::of(d, range), id) {
            return Some(Target::Unit(i));
        }
        if can_siege && !siege {
            return self.fort_in_range(r, p, range, d, siege);
        }
        fort
    }
    /// Share of a reach that is seen. A move on show in the laboratory is not cut short by the dark.
    pub(crate) fn eyesight(&self, r: &Rules) -> f32 {
        if self.staged() { 1. } else { self.s.sight(r) }
    }
    fn in_arc(&self, r: &Rules, p: P, q: P, reach: Reach, body: f32) -> bool {
        let d = p.dist2(q);
        reach.holds(d, body)
            && (gap(d, body) <= reach.range * self.eyesight(r) || self.s.lit(r, q))
            && self.clear_shot(r, p, q)
    }
    fn fort_in_range(&self, r: &Rules, p: P, range: f32, d: &Spec, siege: bool) -> Option<Target> {
        let (reach, arm) = (Reach::of(d, range), shoulder(d));
        let mut out = None;
        let mut best = (u8::MAX, f32::INFINITY);
        // No middle of a building in reach lies beyond this. A metre is left over for rounding.
        let far = math::square(range.max(0.) + arm + r.half_site + 1.);
        for (i, b) in self.s.sites.iter().enumerate() {
            if b.hp <= 0. || !self.s.enemy(b.seat) || b.p.dist2(p) > far {
                continue;
            }
            let q = b.edge(r, p);
            let distance = q.dist2(p);
            if !reach.holds(distance, arm) {
                continue;
            }
            let tier = if b.wall() && !siege { 2 } else { u8::from(!b.defensive(r)) };
            let rank = (tier, distance);
            if rank < best && self.s.sees_site(r, b) && self.in_arc(r, p, q, reach, arm) {
                best = rank;
                out = Some(Target::Site(i));
            }
        }
        out
    }
}
#[cfg(test)]
mod tests;
