//! Deterministic 20 Hz world. The UI and renderer are consumers, never simulation clocks.
use crate::math;
use crate::{model::*, space::*};

#[derive(Default)]
pub struct Sim {
    pub keys: std::sync::Arc<crate::kinds::Keys>,
    pub timings: crate::timing::Timing,
    pub(crate) probe: Option<crate::audit::Probe>,
    pub s: State,
    pub ui: std::sync::Arc<crate::local::Selection>,
    pub(crate) history: crate::orders::History,
    pub field: Field,
    pub near: Nearby,
    pub changed: bool,
    pub terrain: Vec<f32>,
    pub forest: Vec<P>,
    pub data: std::path::PathBuf,
    pub mask_prev: Vec<u8>,
    pub(crate) spent: crate::deeds::horde::Spent,
    pub(crate) slow_start: Vec<(usize, u32)>,
    pub board: Option<std::sync::Arc<crate::world::Board>>,
    pub lab: Option<crate::lab::Lab>,
}

impl Sim {
    pub fn start(&mut self, r: &Rules, seed: u32, difficulty: f32, heavy: bool) {
        self.begin_mode(r, r.mode.clone(), seed, difficulty, heavy);
    }
    pub fn begin_mode(&mut self, r: &Rules, mode: crate::seats::Mode, seed: u32, difficulty: f32, heavy: bool) {
        self.lab = None;
        self.install(None);
        self.seed(r, mode, seed, difficulty, heavy);
        self.s.trees = self.forest.iter().map(|p| Tree { p: *p, stock: r.preset.stock() }).collect();
        self.field.rebuild(&self.s, r);
        if heavy {
            self.stress(r)
        } else {
            for seat in crate::seats::members(self.s.teams.bases) {
                let home = self.s.mode.slot(seat).spawn.offset(-0.5, -0.5);
                for i in 0..r.preset.start_rangers {
                    let p = home.offset(i as f32 - 1., r.distance);
                    self.s.spawn(r, seat, UnitKind::RANGER, p, false);
                }
            }
            if !self.s.mode.waves.is_empty() {
                self.sleepers(r);
            }
        }
        self.near.rebuild(&self.s.units);
        self.changed = false;
    }
    pub fn seed(&mut self, r: &Rules, mode: crate::seats::Mode, seed: u32, difficulty: f32, heavy: bool) {
        self.keys.clone_from(&r.keys);
        self.s = State {
            acting: mode.viewer(),
            teams: crate::seats::Teams::new(&mode),
            mode,
            streams: crate::random::Streams::new(seed),
            difficulty,
            heavy,
            ..State::default()
        };
        self.s.land.seed = seed;
        self.s.waves = self
            .s
            .mode
            .waves
            .iter()
            .map(|src| Wave { next: (r.first + src.approach.delay) * HZ, ..Wave::default() })
            .collect();
        self.seed_seats(r, seed);
        self.history = Default::default();
        self.probe = None;
        self.ui = Default::default();
    }
    pub fn trial(&mut self, r: &Rules, k: UnitKind) {
        self.start(r, 11, 1., false);
        if !is_hero(k) {
            return;
        }
        self.s.trial = true;
        self.s.units.clear();
        self.focus(0);
        let p = P(0., 12.);
        self.s.spawn(r, self.s.acting, k, p, false);
        self.hero_spawned(r, k);
        self.s.seats[self.s.acting].leader.level = 10;
        self.s.seats[self.s.acting].leader.xp = *r.champion.xp_to.last().unwrap();
        self.s.seats[self.s.acting].leader.skills = [1, 1, 1, 1, 2];
        self.recalculate(r, true);
        std::sync::Arc::make_mut(&mut self.ui).picked.insert(self.s.units[0].id);
        self.s.units[0].yaw = 0.;
        self.s.events.rows.clear();
        self.practice_shop(r);
        for j in 0..100 {
            let yaw = j as f32 * 2.3999631;
            let q = p.along(yaw, 3.6 + j as f32 * 0.094);
            if let Some(q) = self.field.opening(q) {
                let foe = match j % 11 {
                    0 | 6 => UnitKind::FATTY,
                    1 | 3 => UnitKind::RUNNER,
                    _ => UnitKind::WALKERS[j % 2],
                };
                self.s.spawn(r, self.s.raider(), foe, q, false);
            }
        }
        self.near.rebuild(&self.s.units);
    }
    fn sleepers(&mut self, r: &Rules) {
        let d = &r.sleep;
        let mut centres: Vec<P> = Vec::new();
        for _ in 0..d.tries {
            if centres.len() >= d.groups as usize || self.s.units.len() >= d.cap {
                break;
            }
            let mut coord = || (self.s.streams.map.unit() * 2. - 1.) * (crate::world::ARENA as f32 * 0.5 - d.edge);
            let centre = P(coord(), coord());
            let distance = math::hypot(centre.0, centre.1);
            if distance < d.near || centres.iter().any(|p| p.dist2(centre) < math::square(d.spacing)) {
                continue;
            }
            centres.push(centre);
            let size = d.size.base + d.size.rand * self.s.streams.map.unit() + d.size.per_metre * distance;
            let n = (size * math::sqrt(self.s.difficulty)) as usize;
            for _ in 0..n.min(d.cap - self.s.units.len()) {
                let offset = |s: &mut State| (s.streams.map.unit() * 2. - 1.) * d.radius;
                let p = centre.offset(offset(&mut self.s), offset(&mut self.s));
                let k = if self.s.streams.map.unit() < d.runner_chance {
                    UnitKind::RUNNER
                } else if distance > d.fat_from && self.s.streams.map.unit() < d.fat_chance {
                    UnitKind::FATTY
                } else {
                    UnitKind::WALKERS[(self.s.streams.map.unit() > 0.5) as usize]
                };
                if self.field.free(p) {
                    let source = self.s.mode.waves[(centres.len() - 1) % self.s.mode.waves.len()].seat;
                    self.s.spawn(r, source, k, p, true)
                }
            }
        }
    }
    fn stress(&mut self, r: &Rules) {
        let cities = crate::seats::members(self.s.teams.bases).collect::<Vec<_>>();
        for (seat, count, inside, width) in [(self.s.acting, 4000, 20., 13.), (self.s.raider(), 10000, 36., 20.)] {
            for i in 0..count {
                let a = i as f32 * 2.3999631;
                let radius = inside + width * i as f32 / count as f32;
                let q = P(math::sin(a) * radius * 1.32, math::cos(a) * radius);
                let k = if count == 4000 {
                    UnitKind::SOLDIERS[i / cities.len() % 4]
                } else if i % 23 == 0 {
                    UnitKind::FATTY
                } else if i % 23 == 1 {
                    UnitKind::RUNNER
                } else {
                    UnitKind::WALKERS[i % 2]
                };
                let seat = if count == 4000 { cities[i % cities.len()] } else { seat };
                self.s.spawn(r, seat, k, self.field.opening(q).unwrap_or(q), false);
            }
        }
    }
    /// A clock tick also expires short-lived counters before this step can issue orders.
    pub(crate) fn begin_tick(&mut self) {
        self.s.step += 1;
        for a in &mut self.s.seats.0 {
            a.streak.expire(self.s.step);
        }
    }
    pub fn step(&mut self, r: &Rules) {
        if self.lab.is_some() && !self.history.clock.paused {
            self.rehearse(r)
        }
        if self.history.clock.paused || self.s.end != 0 {
            return;
        }
        // In a fight everybody follows the rules of a match, not those of a show.
        let fight = self.lab.take_if(|l| l.natural(r));
        self.timings.begin(self.s.step + 1);
        self.begin_tick();
        self.inspect_phase("inputs");
        self.think(r);
        self.colony_step(r);
        self.timings.mark(crate::timing::AI);
        self.inspect_phase("controllers");
        self.city_step(r);
        self.battle_step(r);
        self.aftermath(r);
        self.tally(r);
        self.checkpoint();
        if fight.is_some() {
            self.lab = fight
        }
    }
    fn city_step(&mut self, r: &Rules) {
        self.each_commander(r, Self::research_step);
        self.inspect_phase("research");
        self.each_commander(r, Self::production);
        self.inspect_phase("production");
        self.s.finance(r);
        self.finish_phase(0);
        if self.changed {
            self.field.rebuild(&self.s, r);
            self.changed = false
        }
        self.finish_phase(1);
        if !self.s.mode.waves.is_empty() {
            self.wave_clock(r);
            if self.s.seal.freed > 0 {
                self.chapter_step(r);
            }
        }
        self.finish_phase(2);
    }
    fn battle_step(&mut self, r: &Rules) {
        self.near.rebuild(&self.s.units);
        self.finish_phase(3);
        self.impacts(r);
        self.finish_phase(4);
        self.fire_step(r);
        self.finish_phase(5);
        self.each_commander(r, Self::hero_step);
        self.finish_phase(6);
        self.each_commander(r, Self::site_step);
        self.finish_phase(7);
        for (i, s) in self.s.seats.0.iter().enumerate() {
            self.near.cloaked[i] = if s.leader.wind > self.s.step { s.leader.id } else { 0 };
        }
        self.advance_orders(r);
        self.finish_phase(8);
        self.wild_step(r);
        self.sovereign_moves(r);
        self.finish_phase(9);
        self.weapons(r);
        self.finish_phase(10);
        self.calamities(r);
        self.finish_phase(11);
        self.march(r);
        self.finish_phase(12);
    }
    fn aftermath(&mut self, r: &Rules) {
        self.each_commander(r, Self::hero_after_step);
        self.finish_phase(13);
        self.losses(r);
        self.finish_phase(14);
        self.each_commander(r, Self::step_pickup);
        self.each_commander(r, Self::gear_routine);
        self.finish_phase(15);
        self.admit_crew(r);
        self.return_idle(r);
        self.finish_phase(16);
        self.vision(r);
        self.finish_phase(17);
    }
}
