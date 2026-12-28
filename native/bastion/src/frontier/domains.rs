//! A domain is earned once. Holding all its sites is a condition for the award, never a rental.
use super::*;
const CANYON: u8 = 1;
const GROVE: u8 = 2;
const COURT: u8 = 4;
const SKY: u8 = 8;
const ARCANE: u8 = 16;
impl Domain {
    fn bit(&self) -> u8 {
        match self.id.as_str() {
            "canyon" => CANYON,
            "grove" => GROVE,
            "court" => COURT,
            "sky" => SKY,
            "arcane" => ARCANE,
            _ => 0,
        }
    }
}
#[derive(Clone, Copy, Default, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Conquests {
    full: u8,
    border: u8,
}
impl Conquests {
    pub(super) fn empty(&self) -> bool {
        self.full | self.border == 0
    }
    pub(super) fn valid(self, domains: &[Domain]) -> bool {
        let mask = |march| domains.iter().filter(|d| d.march == march).fold(0, |a, d| a | d.bit());
        self.full & self.border == 0 && self.full & !mask(false) == 0 && self.border & !mask(true) == 0
    }
    pub fn owns(self, d: &Domain) -> bool {
        (self.full | self.border) & d.bit() != 0
    }
    fn mark(&mut self, d: &Domain) {
        if d.march { self.border |= d.bit() } else { self.full |= d.bit() }
    }
    #[inline]
    fn share(self, b: &Boons, bit: u8) -> f32 {
        if self.full & bit != 0 {
            1.
        } else if self.border & bit != 0 {
            b.march_share
        } else {
            0.
        }
    }
    pub fn attack(self, r: &Rules) -> f32 {
        let b = &r.frontier.boons;
        1. + b.canyon * self.share(b, CANYON)
    }
    pub fn recovery(self, r: &Rules) -> f32 {
        let b = &r.frontier.boons;
        b.grove * self.share(b, GROVE)
    }
    pub fn ward(self, r: &Rules) -> f32 {
        let b = &r.frontier.boons;
        b.court * self.share(b, COURT)
    }
    pub fn towers(self, r: &Rules) -> f32 {
        let b = &r.frontier.boons;
        1. + b.sky * self.share(b, SKY)
    }
}
impl State {
    pub(crate) fn domain_left(&self, layer: &Layer, d: &Domain) -> (usize, usize) {
        // Each map garrison has one census. Defeated guards stay at zero, even after losing a landmark.
        let packs = d.camps.iter().filter(|&&i| self.camps[i].left > 0).count();
        let claims = &self.seats[self.acting].frontier.claims;
        let sites = d.sites.iter().filter(|&&i| layer.sites[i].kind != Kind::Seat && !claims[i].own).count();
        (packs, sites)
    }
    pub(crate) fn cooldown_share(&self, r: &Rules) -> f32 {
        let Some(t) = self.trip else { return 1. };
        let b = &r.frontier.boons;
        let land = &self.seats[self.acting].frontier;
        let mut share = 1. - b.arcane * land.won.share(b, ARCANE);
        for (site, c) in r.maps[t.key].layer.sites.iter().zip(&land.claims) {
            if site.kind == Kind::Stele && c.own {
                share -= b.stele
            }
        }
        share.max(0.)
    }
}
impl Sim {
    pub(crate) fn domain_step(&mut self, r: &Rules) {
        let Some(t) = self.s.trip else { return };
        let seat = self.s.acting;
        let layer = &r.maps[t.key].layer;
        let b = &r.frontier.boons;
        for (row, d) in layer.domains.iter().enumerate() {
            if self.s.seats[seat].frontier.won.owns(d) || self.s.domain_left(layer, d) != (0, 0) {
                continue;
            }
            self.s.seats[seat].frontier.won.mark(d);
            if d.bit() == COURT {
                // A body carries damage reduction through all attack types, including garrison duty.
                let cut = self.s.seats[seat].frontier.won.ward(r);
                for u in self.s.units.iter_mut().chain(self.s.sites.iter_mut().flat_map(|b| &mut b.crew)) {
                    if u.seat == seat {
                        u.hide = cut
                    }
                }
            }
            let p = P(d.x, d.z);
            let prize = if d.march { &b.march } else { &b.whole };
            let width = self.s.width();
            let wave = self.s.phase().number;
            let before = self.s.seats[seat].gold;
            self.reward(r, p, prize.gold, None);
            let owner = &mut self.s.seats[seat];
            for i in 0..prize.rolls {
                let next = p.offset(i as f32 * b.offset, 0.);
                let at = if next.in_grid(width) { next } else { p };
                owner.kit.loot_roll(r, prize.loot, (at, width), self.s.step, wave, owner.hero.map(|h| h.hero_slot()));
            }
            let gold = owner.gold - before;
            self.s.emit(Event::Dispatch(crate::dispatch::Notice::Domain { seat, row, gold }));
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::tests::setup;

    fn take(g: &mut Sim, r: &Rules, key: usize, row: usize) {
        let seat = g.s.acting;
        let layer = &r.maps[key].layer;
        let d = &layer.domains[row];
        for u in &mut g.s.units {
            if u.camp != 0 && d.camps.contains(&(u.camp as usize - 1)) {
                u.hp = 0.
            }
        }
        g.losses(r);
        for &i in &d.sites {
            if layer.sites[i].kind == Kind::Seat {
                continue;
            }
            let c = &mut g.s.seats[seat].frontier.claims[i];
            c.own = true;
            c.progress = 1.;
        }
        assert_eq!(g.s.domain_left(layer, d), (0, 0));
    }
    #[test]
    fn a_border_and_a_whole_domain_pay_once_and_survive_recapture_and_restore() {
        let (r, mut g) = setup();
        for (key, gold, drops, regen) in [(0, 600, 2, 3.), (6, 250, 1, 1.5)] {
            g.expedition(&r, key, r.maps[key].home, 1., false, 0).unwrap();
            let seat = g.s.acting;
            let layer = &r.maps[key].layer;
            let d = &layer.domains[0];
            let idx = *d.sites.iter().find(|&&i| layer.sites[i].kind != Kind::Seat).unwrap();
            let i = g.s.units.iter().position(|u| u.seat == seat).unwrap();
            let before = g.stats(&r, &g.s.units[i]).regen;
            take(&mut g, &r, key, 0);
            g.s.seats[seat].frontier.claims[idx].own = false;
            g.domain_step(&r);
            assert!(!g.s.seats[seat].frontier.won.owns(d));
            g.s.seats[seat].frontier.claims[idx].own = true;
            g.s.seats[seat].gold = 0;
            let start = g.s.seats[seat].kit.serial;
            g.domain_step(&r);
            assert_eq!(g.s.seats[seat].gold, gold.min(g.revenue(&r)[2]));
            assert_eq!(g.s.seats[seat].kit.serial, start + drops);
            let after = g.s.seats[seat].gold;
            g.s.seats[seat].frontier.claims[idx] = Claim::default();
            let saved = g.save();
            g.load(&r, &saved).unwrap();
            assert!(g.s.seats[seat].frontier.won.owns(d));
            assert_eq!(g.stats(&r, &g.s.units[i]).regen, before + regen);
            g.s.seats[seat].frontier.claims[idx].own = true;
            g.domain_step(&r);
            assert_eq!(g.s.seats[seat].gold, after);
            assert_eq!(g.s.seats[seat].kit.serial, start + drops);
        }
    }
    #[test]
    fn the_five_persistent_boons_compose_and_only_held_steles_keep_cutting_cooldowns() {
        let (r, mut g) = setup();
        let key = 5;
        g.expedition(&r, key, r.maps[key].home, 1., false, 0).unwrap();
        let seat = g.s.acting;
        let layer = &r.maps[key].layer;
        let index = g.s.units.iter().position(|u| u.seat == seat).unwrap();
        assert_eq!(g.s.cooldown_share(&r), 1.);
        for n in 0..layer.domains.len() {
            take(&mut g, &r, key, n)
        }
        // Clearing the guards can already have started a kill streak. Isolate the reward itself.
        let before = g.stats(&r, &g.s.units[index]);
        g.s.seats[seat].gold = g.revenue(&r)[2] - 9;
        g.domain_step(&r);
        assert_eq!(g.s.seats[seat].gold, g.revenue(&r)[2]);
        let after = g.stats(&r, &g.s.units[index]);
        assert_eq!(after.damage, before.damage * 1.08);
        assert_eq!(after.regen, before.regen + 3.);
        assert_eq!(g.s.seats[seat].frontier.won.towers(&r), 1.12);
        assert_eq!(g.s.units[index].hide, 0.08);
        let p = g.s.units[index].pos;
        let kind = g.s.units[index].k;
        g.s.spawn(&r, seat, kind, p, false);
        let unit = g.s.units.last_mut().unwrap();
        assert!((unit.damage(1, 10., &mut g.s.events) - 9.2).abs() < 0.001);
        let mut steles = 0;
        for (c, site) in g.s.seats[seat].frontier.claims.iter_mut().zip(&layer.sites) {
            if site.kind == Kind::Stele && c.own {
                steles += 1;
                c.own = false
            }
        }
        assert_eq!(g.s.cooldown_share(&r), 0.9);
        let i = layer.sites.iter().position(|d| d.kind == Kind::Stele).unwrap();
        g.s.seats[seat].frontier.claims[i].own = true;
        assert!(steles > 0 && (g.s.cooldown_share(&r) - 0.8).abs() < 0.001);
        g.s.seats[seat].frontier.won.border = GROVE;
        assert!(!g.s.frontier_valid(&r))
    }
}
