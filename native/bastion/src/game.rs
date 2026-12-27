//! Deterministic 20 Hz world. The UI and renderer are consumers, never simulation clocks.
use crate::{model::*, space::*};
use serde::{Deserialize, Serialize};

#[derive(Default)]
pub struct Sim {
    pub s: State,
    pub sheet: crate::hero::Sheet,
    pub field: Field,
    pub near: Nearby,
    pub changed: bool,
    pub sound: u32,
    pub flashes: Vec<(P, u8, u32)>,
    pub terrain: Vec<f32>,
    pub forest: Vec<P>,
}
#[derive(Serialize, Deserialize)]
struct Save<T> {
    version: u8,
    state: T,
}
impl Sim {
    pub fn start(&mut self, r: &Rules, seed: u32, difficulty: f32, heavy: bool) {
        self.sheet = Default::default();
        self.s =
            State { rng: seed.max(1), difficulty, gold: r.start.gold, wood: r.start.wood, heavy, ..State::default() };
        self.flashes.clear();
        self.sound = 0;
        self.s.land.seed = seed;
        self.s.kit.seed(seed);
        self.s.wave.next = r.first * HZ;
        self.s.trees = self.forest.iter().map(|p| Tree { p: *p, stock: r.build.wood_per_tree }).collect();
        let id = self.s.next();
        self.s.sites.push(Site { id, k: CC, p: P(0.5, 0.5), hp: r.buildings[CC].hp, ..Site::default() });
        self.s.selected = id;
        self.field.rebuild(&self.s, r);
        if heavy {
            self.stress(r)
        } else {
            for i in 0..r.rangers {
                self.s.spawn(r, 0, P(i as f32 - 1., r.distance), false);
            }
            self.sleepers(r);
        }
        self.near.rebuild(&self.s.units);
        self.changed = false;
    }
    pub fn trial(&mut self, r: &Rules, k: usize) {
        self.start(r, 11, 1., false);
        if !is_hero(k) {
            return;
        }
        self.s.trial = true;
        self.s.units.clear();
        self.s.selected = 0;
        let p = P(0., 12.);
        self.s.spawn(r, k, p, false);
        self.hero_spawned(r, k);
        self.s.leader.level = 10;
        self.s.leader.xp = *r.champion.xp_to.last().unwrap();
        self.s.leader.skills = [1, 1, 1, 1, 2];
        self.recalculate(r, true);
        self.s.units[0].selected = true;
        self.s.units[0].yaw = 0.;
        self.s.cues.clear();
        self.practice_shop(r);
        for j in 0..100 {
            let yaw = j as f32 * 2.3999631;
            let q = p.along(yaw, 3.6 + j as f32 * 0.094);
            if let Some(q) = self.field.opening(q) {
                let foe = match j % 11 {
                    0 | 6 => 13,
                    1 | 3 => 12,
                    _ => 10 + j % 2,
                };
                self.s.spawn(r, foe, q, false);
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
            let mut coord = || (self.s.rand() * 2. - 1.) * (EDGE - d.edge);
            let centre = P(coord(), coord());
            let distance = centre.0.hypot(centre.1);
            if distance < d.near || centres.iter().any(|p| p.dist2(centre) < d.spacing.powi(2)) {
                continue;
            }
            centres.push(centre);
            let size = d.size.base + d.size.rand * self.s.rand() + d.size.per_metre * distance;
            let n = (size * self.s.difficulty.sqrt()) as usize;
            for _ in 0..n.min(d.cap - self.s.units.len()) {
                let offset = |s: &mut State| (s.rand() * 2. - 1.) * d.radius;
                let p = centre.offset(offset(&mut self.s), offset(&mut self.s));
                let k = if self.s.rand() < d.runner_chance {
                    12
                } else if distance > d.fat_from && self.s.rand() < d.fat_chance {
                    13
                } else {
                    10 + (self.s.rand() > 0.5) as usize
                };
                if self.field.free(p) {
                    self.s.spawn(r, k, p, true)
                }
            }
        }
    }
    fn stress(&mut self, r: &Rules) {
        for (count, inside, width) in [(4000, 20., 13.), (10000, 36., 20.)] {
            for i in 0..count {
                let a = i as f32 * 2.3999631;
                let radius = inside + width * i as f32 / count as f32;
                let q = P(a.sin() * radius * 1.32, a.cos() * radius);
                let k = if count == 4000 {
                    i % 4
                } else if i % 23 == 0 {
                    13
                } else if i % 23 == 1 {
                    12
                } else {
                    10 + i % 2
                };
                self.s.spawn(r, k, self.field.opening(q).unwrap_or(q), false);
            }
        }
    }
    pub fn save(&self) -> String {
        serde_json::to_string(&Save { version: 2, state: &self.s }).unwrap()
    }
    pub fn restore(&mut self, r: &Rules, data: &str) -> bool {
        let Ok(Save { version: 2, state: s }) = serde_json::from_str::<Save<State>>(data) else { return false };
        if !self.valid(r, &s) {
            return false;
        }
        self.s = s;
        self.s.tech.refresh(r);
        self.s.refresh_gear(r);
        self.sheet = self.s.hero_sheet(r);
        self.near.rebuild(&self.s.units);
        self.field.rebuild(&self.s, r);
        self.changed = false;
        self.sound = 0;
        self.flashes.clear();
        true
    }
    fn valid(&self, r: &Rules, s: &State) -> bool {
        let mut ids = std::collections::HashSet::new();
        let mut id = |i| i > 0 && i <= s.next_id && ids.insert(i);
        s.next_id < u32::MAX - 100000
            && s.step < 100_000_000
            && s.rng != 0
            && s.difficulty > 0.
            && s.difficulty <= 1.5
            && s.leader.valid(r, s.hero, s.step)
            && s.war_valid(r)
            && s.kit.valid(r)
            && (s.hero.is_some() || s.kit.slots[..6].iter().all(Option::is_none))
            && s.environment_valid()
            && s.wave.extra.len() < 10000
            && s.wave.extra.iter().all(|&(t, k)| t > s.step && matches!(k, SPITTER | ELITE | CHAMPION))
            && s.tech.valid(r, s)
            && s.valid_perches(r)
            && (s.leader.id == 0 || s.units.iter().any(|u| u.id == s.leader.id && Some(u.k) == s.hero && u.alive()))
            && s.cues.len() <= 160
            && s.cues.iter().all(|e| e.start <= s.step && e.life > 0 && e.life < 100_000)
            && s.wave.number <= r.waves
            && s.wave.direction < 4
            && s.trees.len() == self.forest.len()
            && s.trees.iter().zip(&self.forest).all(|(t, p)| t.p == *p && t.stock <= r.build.wood_per_tree)
            && s.wave.remaining <= s.wave.count
            && s.wave.count <= MAX_BODIES as u32
            && s.wave.start <= s.step
            && s.wave.next < 100_000_000
            && s.gold < 100_000_000
            && s.wood < 100_000_000
            && s.gold >= 0
            && s.wood >= 0
            && s.sites.first().is_some_and(|b| b.k == CC)
            && s.units.len() <= MAX_BODIES
            && s.units.iter().all(|u| {
                id(u.id)
                    && u.k < r.units.len()
                    && u.side == u8::from(hostile(u.k))
                    && u.max > 0.
                    && u.pos.inside()
                    && u.prev.inside()
                    && u.hit <= s.step
                    && u.swing <= s.step
                    && u.age <= ticks(if u.hero() { r.champion.body_t } else { r.zombie.corpse_t })
                    && u.rank < 3
                    && u.due < 100_000_000
                    && u.phase >= 0.
                    && u.phase <= 1.
                    && (!u.selected || u.ally())
                    && u.goal.is_none_or(P::inside)
            })
            && s.sites.iter().all(|b| {
                id(b.id)
                    && b.p.inside()
                    && b.k < r.buildings.len()
                    && (!b.deep || b.k == crate::research::FROST && b.winter == 0)
                    && (b.winter == 0 || b.k == crate::research::FROST && b.winter > s.step)
                    && b.queue.len() <= r.build.queue
                    && b.hit <= s.step
                    && b.trained < 100_000_000
                    && b.produced >= 0
                    && b.produced < 100_000_000
                    && b.rally.is_none_or(P::inside)
                    && b.queue.iter().all(|k| r.buildings[b.k].train.contains(k))
                    && b.trees.iter().all(|i| *i < s.trees.len())
            })
            && s.shots.iter().all(|m| {
                m.attack < r.matrix.len() && m.fired <= s.step && m.due > s.step && m.src.inside() && m.dst.inside()
            })
    }
    pub fn step(&mut self, r: &Rules) {
        if self.s.end != 0 {
            return;
        }
        self.s.step += 1;
        self.s.cues.retain(|c| self.s.step - c.start < c.life + c.tail());
        self.research_step(r);
        self.production(r);
        if self.changed {
            self.field.rebuild(&self.s, r);
            self.changed = false
        }
        self.wave_clock(r);
        self.near.rebuild(&self.s.units);
        self.impacts(r);
        self.fire_step(r);
        self.hero_step(r);
        self.near.cloaked = if self.s.leader.wind > self.s.step { self.s.leader.id } else { 0 };
        self.weapons(r);
        self.calamities(r);
        self.march(r);
        self.hero_after_step(r);
        self.losses(r);
        self.step_pickup(r);
        self.admit_crew(r);
        self.flashes.retain(|f| f.2 > self.s.step);
    }
    pub fn effect(&mut self, p: P, kind: u8) {
        if self.flashes.len() < 96 {
            self.flashes.push((p, kind, self.s.step + 8))
        }
        self.sound |= 1 << kind;
    }
    pub fn height(&self, p: P) -> f32 {
        let i = (160. + p.0).round() as usize + (160. + p.1).round() as usize * 321;
        self.terrain.get(i).copied().unwrap_or(0.)
    }
}
