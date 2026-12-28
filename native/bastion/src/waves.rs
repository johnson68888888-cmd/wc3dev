//! Staged waves with independent arrival and attack clocks.
mod assault;
pub(crate) mod colony;
mod columns;
use crate::math;
use crate::rules::Mix;
use crate::{game::Sim, model::*};
pub(crate) use columns::clocks;
/// The two highest difficulties, as their share of the horde.
pub const NIGHTMARE: f32 = 2.2;
pub const HELL: f32 = 2.5;
pub(crate) fn mix(d: &Mix, n: u32) -> f32 {
    if n < d.from { 0. } else { d.base + (n - d.from) as f32 * d.per_wave }
}
impl State {
    pub(crate) fn royal_wave(&self, r: &Rules, n: u32) -> bool {
        n == self.wave_limit(r) || self.difficulty >= HELL && n == r.unsealed.hell.king_wave
    }
    pub(crate) fn twin_front(&self, r: &Rules, i: usize, n: u32) -> bool {
        self.mode.waves[i].approach.direction.side().is_none() && n >= r.wave.two_sides_from
    }
    /// Health and damage that every wave adds, by difficulty.
    pub fn wave_growth(&self, r: &Rules) -> (f32, f32) {
        let w = &r.wave;
        if self.difficulty >= HELL {
            (w.hell_hp_per_wave, w.hell_dmg_per_wave)
        } else if self.difficulty >= NIGHTMARE {
            (w.night_hp_per_wave, w.night_dmg_per_wave)
        } else {
            (w.hp_per_wave, w.dmg_per_wave)
        }
    }
    pub(crate) fn late_boss(&self, r: &Rules, u: &Body) -> bool {
        if self.teams.guided(u.seat) || u.camp != 0 || u.victim != 0 {
            return false;
        }
        self.mode.waves.iter().zip(&self.waves).any(|(route, w)| {
            if route.seat != u.seat || !self.last_wave(r, w.number) || !w.arrived() {
                return false;
            }
            let width = self.width() as f32;
            let travel = ticks(width / r.units[u.k].speed);
            let delay = if u.id == w.throne.father {
                r.unsealed.hell.delay
            } else if u.k == KING {
                r.wave.boss_delay
            } else {
                return false;
            };
            let departure = w.start + HZ * delay;
            self.step.saturating_sub(departure.max(u.swing).max(u.hit)) >= travel
        })
    }
    /// The public wave has fully arrived, including reinforcements. The last survivors must still fight.
    pub(crate) fn last_approach(&self, r: &Rules, index: usize) -> Option<(SeatId, bool)> {
        let w = self.waves.get(index)?;
        if !self.last_wave(r, w.number) || !w.arrived() {
            return None;
        }
        let seat = self.mode.waves[index].seat;
        if self.teams.guided(seat) {
            return None;
        }
        let mut left = 0;
        let mut slowest = r.units[UnitKind::FATTY].speed;
        let assault = self.assault(r);
        for u in &self.units {
            if u.alive() && !u.asleep && assault.column(u) == Some(seat) {
                if u.k == KING || u.id == w.throne.father {
                    return None;
                }
                left += 1;
                slowest = slowest.min(r.units[u.k].speed);
            }
        }
        if left == 0 {
            return None;
        }
        // Detached packs on different roads can pin each other against stationary camp guards.
        // When the last formation has had time to cross the map, allow the same single-file
        // passage as for the last few stragglers. March still tests terrain, targets and windups.
        let span = r.plans.get(&w.number).map_or(r.wave.spread.last, |p| p.spread);
        let delay = if self.father_wave(r, w.number) { r.unsealed.hell.delay } else { r.wave.boss_delay };
        let arrival = span.max(r.wave.spread.last).max(delay as f32);
        let crossing = ticks(arrival + self.width() as f32 / slowest);
        let overdue = self.step.saturating_sub(w.start) >= crossing;
        Some((seat, left <= r.zombie.stragglers || overdue))
    }
}
impl Sim {
    pub fn wave_size(&self, r: &Rules, i: usize, number: u32) -> u32 {
        let size = &r.wave.size;
        let base = if let Some(plan) = r.plans.get(&number) {
            plan.count as f32
        } else if number >= self.s.wave_limit(r) {
            size.last
        } else {
            size.base + size.per_wave * number as f32
        };
        (math::round(base * self.s.difficulty * self.s.factor(r, i)) as u32).min(MAX_BODIES as u32)
    }
    fn begin_wave(&mut self, r: &Rules, i: usize) {
        let src = self.s.mode.waves[i];
        let planned = self.s.seats[src.seat].colony.as_mut().and_then(|c| c.planned.take());
        let direction = src.approach.direction.side().or(planned).unwrap_or_else(|| self.wave_side(r));
        let factor = self.s.factor(r, i);
        let w = &mut self.s.waves[i];
        w.direction = direction;
        w.targets.clear();
        w.number += 1;
        w.start = self.s.step;
        let number = w.number;
        let royal = self.s.royal_wave(r, number);
        let count = self.wave_size(r, i, number);
        let delay = if self.s.father_wave(r, number) { r.unsealed.hell.delay } else { r.wave.boss_delay };
        let w = &mut self.s.waves[i];
        w.count = count;
        w.remaining = w.count;
        w.next = w.start + ticks(r.gap as f32 * r.legacy.trials.rush.at(self.s.journey.tier));
        // Hell sends the king and the father on separate waves.
        if royal {
            w.king_at = w.start + delay * HZ
        }
        if self.s.last_wave(r, number) {
            self.s.final_assault(r, src.seat)
        }
        self.night_queue(r, i, factor);
        self.s.emit(Event::Wave(self.s.waves[i].number));
    }
    pub fn wave_clock(&mut self, r: &Rules) {
        for i in 0..self.s.waves.len() {
            self.column_clock(r, i)
        }
        self.revive_sovereigns(r);
        self.night_heir(r);
        self.night_events(r)
    }
    fn column_clock(&mut self, r: &Rules, i: usize) {
        let t = self.s.step;
        if self.s.waves[i].throne.ruin.is_some() {
            return self.release_breach(r, i);
        }
        if !self.s.last_wave(r, self.s.waves[i].number) && t >= self.s.waves[i].next && self.more_waves(r, i) {
            self.begin_wave(r, i)
        }
        if self.s.waves[i].queued() {
            self.call_waiting(r, i)
        }
        self.night_arrivals(r, i);
        let w = &self.s.waves[i];
        if !self.s.last_wave(r, w.number) && w.next == t + r.wave.warn_before * HZ {
            self.s.events.push(self.s.step, Event::Warning)
        }
        if w.remaining > 0 {
            let plan = r.plans.get(&w.number);
            let time = ticks(plan.map_or_else(|| self.s.wave_span(r, w.number), |entry| entry.spread));
            let due = ((u64::from(t - w.start + 1) * u64::from(w.count)) / u64::from(time) + 1).min(u64::from(w.count))
                as u32;
            while self.s.units.len() < MAX_BODIES && self.s.waves[i].count - self.s.waves[i].remaining < due {
                let w = &self.s.waves[i];
                let kind = self.column_unit(r, w.number, w.count - w.remaining);
                self.arrive(r, i, kind);
                self.s.waves[i].remaining -= 1;
            }
        }
        if self.s.waves[i].king_at != 0 && self.s.waves[i].king_at <= t && self.royal_entry(r, i) {
            self.s.waves[i].king_at = 0;
        }
    }
    /// A delayed column or a breached hive resumes at the same row as an ordinary wave.
    pub(crate) fn column_unit(&self, r: &Rules, n: u32, sent: u32) -> Option<UnitKind> {
        r.plans.get(&n).map(|v| v.unit).or_else(|| (sent < self.witches(r, n)).then_some(r.legion.crowd.witch.unit))
    }
    pub fn arrive(&mut self, r: &Rules, i: usize, kind: Option<UnitKind>) {
        self.arrive_wave(r, i, kind, self.s.waves[i].number);
    }
    pub(crate) fn arrive_wave(&mut self, r: &Rules, i: usize, kind: Option<UnitKind>, n: u32) {
        if self.s.units.len() >= MAX_BODIES {
            return;
        }
        let side = (self.s.waves[i].direction
            + if self.s.twin_front(r, i, n)
                && self.s.streams.spawn.unit()
                    > if self.s.seats[self.s.mode.waves[i].seat].colony.is_some() { r.colony.main_share } else { 0.5 }
            {
                2
            } else {
                0
            })
            % 4;
        let owner = self.s.mode.waves[i].seat;
        let goal = self.s.assign_front(i);
        let p = self.wave_point(r, side, goal);
        let roll = self.s.streams.spawn.unit();
        let [runner, fat] = self.s.mix_shares(r, n);
        let k = if let Some(k) = kind {
            k
        } else if roll < fat {
            UnitKind::FATTY
        } else if roll < fat + runner {
            UnitKind::RUNNER
        } else {
            UnitKind::WALKERS[(self.s.streams.spawn.unit() > 0.5) as usize]
        };
        let k = if kind.is_none() { self.crafted(r, owner, k, n) } else { k };
        let at = self.field.opening(p).unwrap_or(p);
        if self.s.can_arrive(r, owner, k) {
            self.s.spawn_wave(r, owner, k, at, n)
        }
    }
    pub fn losses(&mut self, r: &Rules) {
        let lost = self.s.resolve_bases();
        if self.s.end != 0 {
            return;
        }
        if lost != 0 {
            self.eliminate(r, lost)
        }
        for i in (0..self.s.sites.len()).rev() {
            if self.s.sites[i].hp > 0. {
                continue;
            }
            self.release_crew(r, i, None);
            let b = self.s.sites.remove(i);
            if b.shell.is_some() {
                self.lair_lost(r, &b);
            }
            self.nest_lost(r, &b);
            self.remember_ruin(r, &b);
            let wave = self.s.phase().number;
            let record = &mut self.s.seats[b.seat].record;
            record.ruins += 1;
            record
                .run
                .loses(matches!(b.k, Building::WOOD | Building::STONE | Building::GATE), wave.min(r.legacy.score.last));
            self.s.seats[b.seat].tech.jobs.retain(|j| j.site != b.id);
            self.changed = true;
            self.s.emit(Event::Removed(b.id));
            if b.k == Building::HOUSE && !self.s.mode.waves.is_empty() {
                let n = if self.s.seats[b.seat].tech.active(crate::research::MILITIA)
                    || self.s.seats[b.seat].tech.level(Building::HOUSE) > 0
                {
                    r.build.manor_zombies
                } else {
                    r.build.house_zombies
                };
                for j in 0..n {
                    let a = j as f32 * 2.4;
                    if self.s.units.len() >= MAX_BODIES {
                        break;
                    }
                    let source = self.s.mode.waves[(b.id as usize + j) % self.s.mode.waves.len()].seat;
                    self.s.spawn(r, source, UnitKind::WALKER, b.p.offset(math::cos(a), math::sin(a)), false);
                }
            }
        }
        self.s.assign_credit();
        self.release_crown(r);
        let mut xp = self.camp_losses(r);
        if self.s.seal.freed > 0 {
            self.collect_fallen(r, &mut xp);
        }
        for seat in self.s.live_seats() {
            self.as_seat(seat, |g| g.reward_kills(r, xp[seat.index()]))
        }
        let mut live = false;
        let foes = crate::seats::members(self.s.teams.bases)
            .filter(|&s| !self.s.seats[s].eliminated)
            .fold(0, |m, id| m | self.s.teams.foes(id));
        let width = self.s.width();
        let loot_wave = self.s.phase().number;
        let kneeling = self.s.seal.kneels;
        let assault = self.s.assault(r);
        self.s.units.retain_mut(|u| {
            if kneeling != 0 && u.id == kneeling {
                return true;
            }
            if u.hurt > 0. {
                if let Some(id) = u.credit {
                    self.s.seats[id].record.run.dealt += u.hurt
                }
                u.hurt = 0.
            }
            if u.alive() {
                if u.seat.in_set(foes) && !u.asleep && assault.column(u).is_some() {
                    live = true
                }
                return true;
            }
            if u.age == 0 {
                if let Some(c) = self.s.seats[u.seat].colony.as_mut() {
                    c.research.born.retain(|&(_, id)| id != u.id);
                }
                if u.k == KING {
                    self.s.journey.king = true
                }
                self.s.seats[u.seat].deaths += 1;
                if let Some(id) = u.credit
                    && self.s.teams.hostile(id, u.seat)
                {
                    let owner = &mut self.s.seats[id];
                    owner.kills += 1;
                    owner.record.run.kills[u.cause as usize] += 1;
                    if self.s.teams.guided(id) && !self.s.teams.guided(u.seat) {
                        owner.streak.kill(r, id, self.s.step, &mut self.s.events);
                        if self.s.seal.freed == 0 || !crate::war::lord(u.k) {
                            let source =
                                if u.camp == 0 { crate::gear::source(u.k) } else { r.units[u.k].spoils.max(2) };
                            owner.kit.loot_roll(
                                r,
                                source,
                                (u.pos, width),
                                self.s.step,
                                loot_wave,
                                owner.hero.map(|h| h.hero_slot()),
                            );
                            owner.gold = (owner.gold + r.units[u.k].gold).min(99_999_999);
                        }
                    }
                }
                self.s.events.push(self.s.step, Event::Death(u.id));
            }
            if u.ash {
                return false;
            }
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
        if self.s.looming(r) {
            return;
        }
        if self.s.mode.victory == crate::seats::Victory::SurviveWaves && self.s.razed(r) {
            self.s.survive();
            return;
        }
        if self.s.mode.victory == crate::seats::Victory::SurviveWaves
            && self.s.waves.iter().all(|w| self.s.last_wave(r, w.number) && w.arrived())
            && !live
            && self.s.seats.0.iter().all(|s| s.colony.as_ref().is_none_or(|c| c.hatch.is_empty()))
        {
            self.s.survive()
        }
    }
}
