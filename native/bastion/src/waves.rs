//! Staged waves with independent arrival and attack clocks.
use crate::rules::Mix;
use crate::{game::Sim, model::*};
fn mix(d: &Mix, n: u32) -> f32 {
    if n < d.from { 0. } else { d.base + (n - d.from) as f32 * d.per_wave }
}
impl Wave {
    pub fn can_skip(&self, r: &Rules) -> bool {
        !r.final_wave(self.number) && self.remaining == 0
    }
}
impl Sim {
    fn begin_wave(&mut self, r: &Rules) {
        let direction = self.wave_side(r);
        let w = &mut self.s.wave;
        w.direction = direction;
        w.number += 1;
        w.start = self.s.step;
        let last = r.final_wave(w.number);
        let size = &r.wave.size;
        let base = if let Some(plan) = r.plans.get(&w.number) {
            plan.count as f32
        } else if last {
            size.last
        } else {
            size.base + size.per_wave * w.number as f32
        };
        w.count = ((base * self.s.difficulty).round() as u32).min(MAX_BODIES as u32);
        w.remaining = w.count;
        w.next = w.start + r.gap * HZ;
        if last {
            w.king_at = w.start + r.wave.boss_delay * HZ
        }
        self.night_queue(r);
        self.sound |= 1 << 6;
    }
    pub fn wave_clock(&mut self, r: &Rules) {
        let t = self.s.step;
        if !r.final_wave(self.s.wave.number) && t >= self.s.wave.next {
            self.begin_wave(r)
        }
        self.night_arrivals(r);
        let w = &self.s.wave;
        if !r.final_wave(w.number) && w.next == t + r.wave.warn_before * HZ {
            self.sound |= 1 << 11
        }
        if w.remaining > 0 {
            let sp = &r.wave.spread;
            let plan = r.plans.get(&w.number);
            let time = ticks(if let Some(entry) = plan {
                entry.spread
            } else if r.final_wave(w.number) {
                sp.last
            } else {
                sp.base + sp.per_wave * w.number as f32
            });
            let due = ((u64::from(t - w.start + 1) * u64::from(w.count)) / u64::from(time) + 1).min(u64::from(w.count))
                as u32;
            while self.s.wave.count - self.s.wave.remaining < due {
                self.arrive(r, plan.map(|v| v.unit));
                self.s.wave.remaining -= 1;
            }
        }
        if self.s.wave.king_at == t {
            self.arrive(r, Some(KING));
            self.s.wave.king_at = 0;
        }
    }
    pub fn arrive(&mut self, r: &Rules, kind: Option<UnitKind>) {
        let n = self.s.wave.number;
        let side = (self.s.wave.direction + if n >= r.wave.two_sides_from && self.s.rand() > 0.5 { 2 } else { 0 }) % 4;
        let p = self.wave_point(r, side);
        let roll = self.s.rand();
        let fat = mix(&r.wave.fats, n);
        let k = if let Some(k) = kind {
            k
        } else if roll < fat {
            UnitKind::FATTY
        } else if roll < fat + mix(&r.wave.runners, n) {
            UnitKind::RUNNER
        } else {
            UnitKind::WALKERS[(self.s.rand() > 0.5) as usize]
        };
        let at = self.field.opening(p).unwrap_or(p);
        if self.s.units.len() < MAX_BODIES {
            self.s.spawn(r, k, at, false)
        }
    }
    pub fn losses(&mut self, r: &Rules) {
        if self.s.sites[0].hp <= 0. {
            self.s.end = -1;
            return;
        }
        for i in (1..self.s.sites.len()).rev() {
            if self.s.sites[i].hp > 0. {
                continue;
            }
            self.release_crew(r, i, None);
            let b = self.s.sites.remove(i);
            self.s.tech.jobs.retain(|j| j.site != b.id);
            if b.id == self.s.selected {
                self.s.selected = 0;
            }
            self.changed = true;
            self.sound |= 1 << 5;
            if b.k == Building::HOUSE {
                let n = if self.s.tech.active(crate::research::MILITIA) || self.s.tech.level(Building::HOUSE) > 0 {
                    r.build.manor_zombies
                } else {
                    r.build.house_zombies
                };
                for j in 0..n {
                    let a = j as f32 * 2.4;
                    self.s.spawn(r, UnitKind::WALKER, b.p.offset(a.cos(), a.sin()), false);
                }
            }
        }
        self.reward_kills(r);
        let mut live = false;
        let width = self.s.width();
        self.s.units.retain_mut(|u| {
            if u.alive() {
                if !u.ally() && !u.asleep && u.camp == 0 {
                    live = true
                }
                return true;
            }
            if u.age == 0 {
                if u.ally() {
                    self.s.deaths += 1
                } else {
                    self.s.kit.loot_roll(
                        r,
                        if u.camp == 0 { crate::gear::source(u.k) } else { r.units[u.k].spoils.max(2) },
                        (u.pos, width),
                        self.s.step,
                        self.s.wave.number,
                        self.s.hero.map(|h| h.hero_slot()),
                    );
                    self.s.kills += 1;
                    self.s.gold += r.units[u.k].gold;
                }
                self.sound |= 1 << 9;
            }
            if u.ash {
                return false;
            }
            u.selected = false;
            u.age += 1;
            u.age <= ticks(if u.hero() { r.champion.body_t } else { r.zombie.corpse_t })
        });
        if self.s.matchup.active() {
            if !live {
                self.s.end = 1
            } else if self.s.soldier_count() == 0 {
                self.s.end = -1
            }
            return;
        }
        if r.final_wave(self.s.wave.number)
            && self.s.wave.remaining == 0
            && self.s.wave.extra.is_empty()
            && self.s.wave.king_at == 0
            && !live
        {
            self.s.end = 1
        }
    }
}
