//! Use the director's observations. Neither the wallet nor the map changes until the order is accepted.
use super::*;
use std::f32::consts::{PI, TAU};

impl Sim {
    pub(super) fn plan_side(&self, r: &Rules, i: usize, c: &mut Colony) -> Answer {
        let s = &self.s;
        let d = &r.colony;
        let src = s.mode.waves[i];
        let w = &s.waves[i];
        if c.announced > w.number || s.last_wave(r, w.number) || w.next > s.step + r.wave.warn_before * HZ {
            return Err("未到预警时间");
        }
        c.objective.ok_or("没有攻击目标")?;
        c.announced = w.number + 1;
        if let Some(side) = src.approach.direction.side() {
            c.planned = Some(side);
            return Ok(());
        }
        let open = s.trip.map(|t| r.maps[t.key].sides.as_slice()).filter(|v| !v.is_empty()).unwrap_or(&[0, 1, 2, 3]);
        let peak = |row: [f32; 4]| open.iter().map(|&j| row[j]).fold(0., f32::max);
        let strong = peak(c.fire);
        let rich = peak(c.worth);
        let [weak, value, fresh] = d.weights;
        let rate = |j: usize| {
            let a = if strong > 0. { 1. - c.fire[j] / strong } else { 1. };
            let b = if rich > 0. { c.worth[j] / rich } else { 0. };
            weak * a + value * b + if w.number > 0 && w.direction != j { fresh } else { 0. }
        };
        let offset = c.dice.index(open.len());
        c.planned =
            (0..open.len()).map(|m| open[(m + offset) % open.len()]).max_by(|&a, &b| rate(a).total_cmp(&rate(b)));
        Ok(())
    }

    fn growth(&self, r: &Rules, i: usize) -> Option<Action> {
        let s = &self.s;
        let id = s.acting;
        let d = &r.colony;
        let c = s.seats[id].colony.as_ref()?;
        let w = &s.waves[i];
        let staff = |b: &&Site| b.hp > 0. && b.seat == id;
        let count = |k| s.sites.iter().filter(staff).filter(|b| b.k == k).count();
        let works = |k| s.sites.iter().filter(staff).any(|b| b.k == k && b.ready());
        let can = |k| d.plot(k).is_some_and(|p| c.can_pay(p.goods)) && r.buildings[k].needs.iter().all(|&n| works(n));
        let homes: Vec<_> = s.sites.iter().filter(staff).filter(|b| nest(b.k) && b.ready()).collect();
        let goal = c.objective.or_else(|| s.alive_cities().find(|&p| s.enemy(p)).map(|p| s.mode.slot(p).spawn))?;
        let a = &d.raise;
        let lot = |home: &Site, k| {
            let start = home.p.aim(goal) + if k == B::SPIKE { 0. } else { PI };
            let limit = match k {
                B::SPIKE => a.spike_r,
                B::POOL => a.pool_r,
                _ => [0., r.buildings[home.k].zone],
            };
            for &radius in &d.court {
                if !(limit[0]..=limit[1]).contains(&radius) {
                    continue;
                }
                for j in 0..a.tries {
                    let offset = j.div_ceil(2) as f32 * if j % 2 == 0 { 1. } else { -1. };
                    let angle = start + offset * TAU / a.tries as f32;
                    if let Some(p) = self.plot_at(r, home.p, k, angle, radius)
                        && c.on_soil(p)
                    {
                        return Some(Action::Grow { site: k, p, home: home.id });
                    }
                }
            }
            None
        };
        let near = |h: &Site, k| {
            s.sites
                .iter()
                .filter(staff)
                .filter(|b| b.k == k && h.p.dist2(b.p) <= math::square(r.buildings[h.k].zone))
                .count()
        };
        for &h in &homes {
            if self.under_attack(r, h)
                && can(B::SPIKE)
                && near(h, B::SPIKE) < a.spikes
                && let Some(build) = lot(h, B::SPIKE)
            {
                return Some(build);
            }
        }
        let opening = if c.fire.iter().any(|&n| n > 0.) { B::HOUND } else { B::STITCH };
        for k in [B::FLESH, B::BONE, opening, B::SOUL] {
            if count(k) == 0 {
                if !can(k) {
                    return None;
                }
                if let Some(order) = homes.iter().find_map(|h| lot(h, k)) {
                    return Some(order);
                }
            }
        }
        if let Some((home, p, end)) = c.lane {
            if s.step >= end && can(B::NEST) {
                return Some(Action::Grow { site: B::NEST, p, home });
            }
            return None;
        }
        let room = count(B::NEST) + count(B::HIVE) < d.nests.max;
        if can(B::NEST) && room && w.next > s.step + a.calm * HZ {
            let mut best = None;
            let mut distance = f32::INFINITY;
            for h in &homes {
                for ring in 0..a.rings {
                    let reach = a.reach[0] + (a.reach[1] - a.reach[0]) * ring as f32 / (a.rings - 1).max(1) as f32;
                    for j in 0..a.tries {
                        let angle = h.p.aim(goal) + j as f32 * TAU / a.tries as f32;
                        if let Some(p) = self.plot_at(r, h.p, B::NEST, angle, reach)
                            && p.dist2(h.p) <= math::square(a.reach[1])
                            && p.dist2(goal) < distance
                        {
                            distance = p.dist2(goal);
                            best = Some(Action::Grow { site: B::NEST, home: h.id, p })
                        }
                    }
                }
            }
            if best.is_some() {
                return best;
            }
        }
        let tier = r.horde_tier(s.difficulty);
        if s.endless(r)
            && w.number >= s.wave_limit(r)
            && count(B::FORBIDDEN) == 0
            && can(B::FORBIDDEN)
            && let Some(order) = homes.iter().find_map(|h| lot(h, B::FORBIDDEN))
        {
            return Some(order);
        }
        let reserve = if d.rate[tier] < 100 { d.campaign_reserve[tier] } else { d.stock[tier] };
        if c.goods[0] >= 2 * d.reserve
            && count(B::DEPOT) == 0
            && can(B::DEPOT)
            && let Some(order) = homes.iter().find_map(|h| lot(h, B::DEPOT))
        {
            return Some(order);
        }
        for (j, k) in [B::FLESH, B::BONE, B::SOUL].into_iter().enumerate() {
            if count(k) < d.stacks[j]
                && c.goods[0] >= reserve + d.plot(k).unwrap().goods[0]
                && can(k)
                && let Some(order) = homes.iter().find_map(|h| lot(h, k))
            {
                return Some(order);
            }
        }
        for &h in &homes {
            for k in [B::POOL, B::TOTEM, B::PIT] {
                let need = if k == B::POOL { w.number >= a.pool_wave && near(h, k) < a.pools } else { near(h, k) == 0 };
                if can(k)
                    && c.goods[0] >= d.reserve + d.plot(k).unwrap().goods[0]
                    && need
                    && let Some(build) = lot(h, k)
                {
                    return Some(build);
                }
            }
        }
        None
    }
    fn under_attack(&self, r: &Rules, h: &Site) -> bool {
        let a = &r.colony.raise;
        h.hit > 0 && self.s.step <= h.hit + a.threat_t * HZ
            || self.s.units.iter().any(|u| {
                u.alive()
                    && self.s.enemy(u.seat)
                    && self.s.teams.guided(u.seat)
                    && h.p.dist2(u.pos) <= math::square(a.threat_r)
                    && self.near.cloaked[u.seat.index()] != u.id
                    && self.s.visible(u.pos)
            })
    }
    pub(super) fn develop(&mut self, r: &Rules, i: usize) {
        let id = self.s.acting;
        if let Some(cmd) = self.growth(r, i) {
            let _ = self.direct_horde(r, id, cmd);
        }
        self.adapt(r, i);
        if let Some(home) = self
            .s
            .sites
            .iter()
            .filter(|b| b.seat == id && b.ready() && matches!(b.k, B::STITCH | B::HOUND))
            .min_by_key(|b| b.produced)
            .map(|b| b.id)
        {
            let _ = self.direct_horde(r, id, Action::Train { home });
        }
    }
}
