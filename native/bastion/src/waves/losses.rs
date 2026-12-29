//! Resolve ruins, rewards, corpse lifetimes and wave victory in step order.
use super::*;
struct Deaths<'a> {
    seats: &'a mut crate::seats::Seats,
    teams: &'a crate::seats::Teams,
    events: &'a mut Events,
    step: u32,
    width: usize,
    wave: u32,
    freed: u32,
    king: &'a mut bool,
}
impl Deaths<'_> {
    fn record(&mut self, r: &Rules, u: &Body) {
        if let Some(c) = self.seats[u.seat].colony.as_mut() {
            c.research.born.retain(|&(_, id)| id != u.id);
        }
        if u.k == KING {
            *self.king = true
        }
        self.seats[u.seat].deaths += 1;
        if let Some(id) = u.credit
            && self.teams.hostile(id, u.seat)
        {
            let owner = &mut self.seats[id];
            owner.kills += 1;
            owner.record.run.kills[u.cause as usize] += 1;
            if self.teams.guided(id) && !self.teams.guided(u.seat) {
                owner.streak.kill(r, id, self.step, self.events);
                if self.freed == 0 || !crate::war::lord(u.k) {
                    let source = if u.camp == 0 { crate::gear::source(u.k) } else { r.units[u.k].spoils.max(2) };
                    owner.kit.loot_roll(
                        r,
                        source,
                        (u.pos, self.width),
                        self.step,
                        self.wave,
                        owner.hero.map(|h| h.hero_slot()),
                    );
                    owner.gold = (owner.gold + r.units[u.k].gold).min(99_999_999);
                }
            }
        }
        self.events.push(self.step, Event::Death(u.id));
    }
}
impl Sim {
    pub fn losses(&mut self, r: &Rules) {
        let lost = self.s.resolve_bases();
        if self.s.end != 0 {
            return;
        }
        if lost != 0 {
            self.eliminate(r, lost)
        }
        self.remove_ruins(r);
        self.s.assign_credit();
        self.release_crown(r);
        let mut xp = self.camp_losses(r);
        if self.s.seal.freed > 0 {
            self.collect_fallen(r, &mut xp);
        }
        for seat in self.s.live_seats() {
            self.as_seat(seat, |g| g.reward_kills(r, xp[seat.index()]))
        }
        let live = self.reap_units(r);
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
    fn remove_ruins(&mut self, r: &Rules) {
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
    }
    fn reap_units(&mut self, r: &Rules) -> bool {
        let mut live = false;
        let foes = crate::seats::members(self.s.teams.bases)
            .filter(|&s| !self.s.seats[s].eliminated)
            .fold(0, |m, id| m | self.s.teams.foes(id));
        let width = self.s.width();
        let loot_wave = self.s.phase().number;
        let kneeling = self.s.seal.kneels;
        let assault = self.s.assault(r);
        let mut deaths = Deaths {
            seats: &mut self.s.seats,
            teams: &self.s.teams,
            events: &mut self.s.events,
            step: self.s.step,
            width,
            wave: loot_wave,
            freed: self.s.seal.freed,
            king: &mut self.s.journey.king,
        };
        self.s.units.retain_mut(|u| {
            if kneeling != 0 && u.id == kneeling {
                return true;
            }
            if u.hurt > 0. {
                if let Some(id) = u.credit {
                    deaths.seats[id].record.run.dealt += u.hurt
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
                deaths.record(r, u);
            }
            if u.ash {
                return false;
            }
            u.age += 1;
            u.age <= ticks(if u.hero() { r.champion.body_t } else { r.zombie.corpse_t })
        });
        live
    }
}
