//! Summoned fighters share the army grid. The dragon has a flight path and no ground collision.
use super::*;
use crate::math;
use crate::space::reach::{Reach, gap};
use std::f32::consts::TAU;
const WYRM_SPEED: f32 = 8.5;
const WYRM_TURN: f32 = 5.;

impl Sim {
    pub(super) fn raise(&mut self, r: &Rules, p: P, v: Rank) {
        let lv = self.s.seats[self.s.acting].leader.skills[1] - 1;
        let take = v.count.min(MAX_BODIES.saturating_sub(self.s.units.len()));
        let mut living: Vec<_> = self
            .s
            .units
            .iter()
            .enumerate()
            .filter(|(_, u)| u.seat == self.s.acting && u.k == GHOUL && u.alive())
            .map(|(i, u)| (u.expiry, i))
            .collect();
        living.sort_unstable();
        for &(_, i) in living.iter().take((take + living.len()).saturating_sub(v.max)) {
            let u = &mut self.s.units[i];
            u.hp = 0.;
            u.expiry = 0;
            let pos = u.pos;
            self.s.action(Act::Dismiss, pos, pos, 0.6, 0.7);
        }
        let start = self.s.streams.combat.unit() * TAU;
        for j in 0..take {
            let angle = start + TAU * j as f32 / take as f32;
            let Some(pos) = self.field.opening(p.along(angle, v.ring)) else { continue };
            self.s.spawn(r, self.s.acting, GHOUL, pos, false);
            let u = self.s.units.last_mut().unwrap();
            u.rank = lv;
            u.max = self.s.seats[self.s.acting].sheet.ghoul[lv as usize].hp;
            u.hp = u.max;
            u.yaw = angle;
            u.rise = self.s.step + ticks(v.rise);
            u.expiry = self.s.step + ticks(v.dur);
            self.s.action(Act::Summon, pos, pos, 0.74, v.rise);
        }
    }
    pub(super) fn reap_ghouls(&mut self, r: &Rules) {
        if self.s.seats[self.s.acting].hero != Some(UnitKind::FROST_KNIGHT) {
            return;
        }
        for i in 0..self.s.units.len() {
            let g = &mut self.s.units[i];
            if g.seat != self.s.acting || g.k != GHOUL || g.expiry == 0 || g.alive() && g.expiry > self.s.step {
                continue;
            }
            g.expiry = 0;
            g.hp = 0.;
            let p = g.pos;
            let v = self.s.seats[self.s.acting].kit.mods.rank(RAISE, r.champion.spells[RAISE].ranks[g.rank as usize]);
            let stun = if self.s.relic(MARROW) { r.stores.legends[MARROW].dur } else { 0. };
            let s = Strike {
                summon: true,
                stun,
                chill: v.burst_slow,
                buildings: r.champion.spells[RAISE].affects_buildings,
                ..Strike::magic(r, v.burst * self.s.seats[self.s.acting].sheet.summon)
            };
            let kills = self.area(r, p, v.burst_r, s);
            self.s.action(Act::GhoulBurst, p, p, v.burst_r, 0.82);
            self.souls(r, kills);
        }
    }
    pub(super) fn souls(&mut self, r: &Rules, n: u32) {
        let cap = &r.champion.summon.souls;
        let h = &mut self.s.seats[self.s.acting].leader;
        let stacks = h.souls / cap.per;
        h.souls = h.souls.saturating_add(n).min(cap.per * cap.max);
        if h.souls / cap.per != stacks {
            let p = h.p;
            self.recalculate(r, false);
            self.s.action(Act::Soul, p, p, 1.65, 1.);
        }
    }
    pub(super) fn dragon(&mut self, r: &Rules) {
        let t = self.s.step;
        let mut w = self.s.seats[self.s.acting].leader.dragon;
        if w.until <= t {
            return;
        }
        let v = r.champion.spells[WYRM].ranks[w.lv];
        if t - w.born < ticks(v.arrive) {
            return;
        }
        let anchor = self.s.seats[self.s.acting].leader.p;
        let prey = self.near.nearest(r, &self.s.units, anchor, Reach::to(v.leash), self.s.teams.foes(self.s.acting));
        let q = prey.map_or_else(
            || anchor.along(std::f32::consts::FRAC_PI_2 - t as f32 * DT * 0.65, 4.2),
            |j| self.s.units[j].pos,
        );
        let d = math::sqrt(w.pos.dist2(q));
        let angle = w.pos.aim(q);
        if d > 0.2 {
            let diff = angle - w.yaw;
            w.yaw += math::atan2(math::sin(diff), math::cos(diff)) * (DT * WYRM_TURN).min(1.);
            if w.shot == 0 && prey.is_some() {
                w.yaw = angle;
            }
        }
        w.prev = w.pos;
        let stop = if prey.is_some() { v.range * 0.65 } else { 0.4 };
        if d > stop {
            w.pos = w.pos.along(angle, (d - stop).min(WYRM_SPEED * DT))
        }
        if let Some(j) = prey
            && d <= v.range
            && t >= w.next
        {
            w.next = t + ticks(v.rate);
            w.shot = t;
            self.breathe(r, w.pos, q, v);
            let k = &r.champion.perks.wyrm_storm;
            if self.s.seats[self.s.acting].sheet.has(Perk::WyrmStorm)
                && k.targets > 1
                && let Some(next) = self.second_target(r, q, v.range, j)
            {
                self.breathe(r, w.pos, self.s.units[next].pos, v);
            }
        }
        self.s.seats[self.s.acting].leader.dragon = w;
    }
    pub(super) fn second_target(&self, r: &Rules, p: P, range: f32, skip: usize) -> Option<usize> {
        let mut best = range;
        let mut target = None;
        self.near.visit(p, range + r.widest, |j| {
            let u = &self.s.units[j];
            let d = gap(u.pos.dist2(p), r.units[u.k].body);
            if skip != j && self.s.teams.hostile(self.s.acting, u.seat) && u.alive() && d <= best {
                best = d;
                target = Some(j);
            }
            true
        });
        target
    }
    fn breathe(&mut self, r: &Rules, p: P, q: P, v: Rank) {
        let d = self.s.seats[self.s.acting].sheet.stats;
        let k = &r.champion.perks.wyrm_storm;
        let crit = self.s.streams.combat.unit() < d.crit * r.champion.summon.inherit.crit;
        let bonus = d.damage * r.champion.summon.wyrm_hero_dmg;
        let raw = (v.dmg * self.s.seats[self.s.acting].sheet.amp[4] + bonus) * self.s.seats[self.s.acting].sheet.summon;
        let power = if crit { raw * d.mul } else { raw };
        let stun = v.stun + if self.s.seats[self.s.acting].sheet.has(Perk::WyrmStorm) { k.stun_add } else { 0. };
        let kills = self.area(r, q, v.r, Strike { summon: true, chill: v.slow, stun, ..Strike::new(r, WYRM, power) });
        self.souls(r, kills);
        if self.s.relic(DRAKE) {
            self.s.relic_zone(r, DRAKE, q, v.r, 0.)
        }
        self.s.action(Act::Breath, p, q, v.r, 0.85);
    }
}
