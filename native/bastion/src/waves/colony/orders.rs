//! Use the director's observations. Neither the wallet nor the map changes until the order is accepted.
use super::*;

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

    pub(super) fn under_attack(&self, r: &Rules, h: &Site) -> bool {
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
        self.expansion_orders(r, i);
        let works = || {
            let own = self.s.sites.iter().filter(|b| b.seat == id && b.ready() && r.workshop(b.k).is_some());
            own.min_by_key(|b| b.produced).map(|b| b.id)
        };
        if let Some(home) = if r.colony.expansion { self.next_works(r) } else { works() } {
            let _ = self.direct_horde(r, id, Action::Train { home });
        }
    }
}
