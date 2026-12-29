//! An awakened weapon contacts a moving target when its physical front arrives. Ranged shots use ordinary arrows.
use super::*;
use crate::math;
#[derive(Serialize, Deserialize, Clone, Copy)]
pub struct Wave {
    kind: usize,
    id: u32,
    from: P,
    yaw: f32,
    born: u32,
    power: f32,
    start: f32,
}
impl Wave {
    pub fn valid(&self, t: u32) -> bool {
        (1..=3).contains(&self.kind) && self.born <= t && self.from.inside() && self.start >= 0.
    }
    fn reaches(&self, r: &Rules, p: P) -> Option<f32> {
        let a = &r.stores.awakening[self.kind];
        let d = self.from.dist2(p);
        if d > a.r * a.r {
            return None;
        }
        if self.kind == 2 {
            let (s, c) = math::sin_cos(self.yaw);
            if (p.0 - self.from.0) * s + (p.1 - self.from.1) * c < math::sqrt(d) * math::cos(r.stores.wave.half) {
                return None;
            }
        }
        Some(d)
    }
}
impl crate::gear::Kit {
    fn awake(&self, r: &Rules) -> bool {
        let d = &r.stores.upgrade;
        self.slots[0].as_ref().is_some_and(|g| g.q >= 3 && self.level[0].min(d.caps[g.q]) >= d.max)
    }
}
impl State {
    /// Every hero whose weapon is awake: kind, place and the step in which the rite began, while it lasts.
    pub fn risen(&self, r: &Rules) -> Vec<(usize, f32, f32, Option<u32>)> {
        let of = |seat: &crate::seats::Seat| {
            let id = seat.leader.id;
            let k = seat.hero.filter(|_| id != 0 && seat.kit.awake(r))?;
            let u = self.units.iter().find(|u| u.id == id && u.alive())?;
            Some((k.hero_slot(), u.pos.0, u.pos.1, seat.leader.vow.filter(|t| self.step.saturating_sub(*t) < 60)))
        };
        self.seats.0.iter().filter_map(of).collect()
    }
    /// The light each hero's own gear carries: kind, place and how many tiers the weapon, the armour and the helmet
    /// have reached. Slots: 0 weapon, 2 helmet, 3 chest, 4 legs.
    pub fn forged(&self, r: &Rules) -> Vec<(usize, f32, f32, [usize; 3])> {
        let of = |seat: &crate::seats::Seat| {
            let (k, id, l) = (seat.hero?, seat.leader.id, &seat.kit.level);
            let tier = |level: usize| r.stores.upgrade.tiers.iter().skip(1).filter(|t| level >= **t).count();
            let light = [tier(l[0]), tier(l[3].max(l[4])), tier(l[2])];
            let u = self.units.iter().find(|u| id != 0 && light != [0; 3] && u.id == id && u.alive())?;
            Some((k.hero_slot(), u.pos.0, u.pos.1, light))
        };
        self.seats.0.iter().filter_map(of).collect()
    }
}
impl Sim {
    pub(crate) fn awake(&self, r: &Rules) -> bool {
        self.s.seats[self.s.acting].kit.awake(r)
    }
    pub(super) fn weapon_wave(&mut self, r: &Rules, j: usize, i: usize, power: f32) {
        let hero = self.s.units[i];
        if !hero.hero() || hero.k == HERO || !self.awake(r) {
            return;
        }
        let k = hero.k.hero_slot();
        let a = &r.stores.awakening[k];
        let w = &r.stores.wave;
        let pos = self.s.units[j].pos;
        let from = if k == 2 { hero.pos } else { pos };
        let start = if k == 2 { a.r.min(math::sqrt(hero.pos.dist2(pos))) } else { w.core };
        let data = Wave { kind: k, id: 0, from, yaw: hero.yaw, born: self.s.step, power: power * a.pct, start };
        let mut best = vec![];
        self.near.visit(from, a.r, |n| {
            let u = &self.s.units[n];
            if n != j
                && self.s.teams.hostile(self.s.acting, u.seat)
                && u.alive()
                && let Some(d) = data.reaches(r, u.pos)
            {
                let idx = best.partition_point(|&(dist, _)| dist <= d);
                if idx < w.targets {
                    best.insert(idx, (d, u.id));
                    best.truncate(w.targets)
                }
            }
            true
        });
        self.s.action(Act::Awakening(k), from, from.along(hero.yaw, a.r), start, a.life);
        for (_, id) in best {
            if self.s.seats[self.s.acting].leader.relics.waves.len() >= w.capacity {
                break;
            }
            self.s.seats[self.s.acting].leader.relics.waves.push(Wave { id, ..data });
        }
    }
    pub(super) fn advance_waves(&mut self, r: &Rules) {
        let t = self.s.step;
        for i in (0..self.s.seats[self.s.acting].leader.relics.waves.len()).rev() {
            let w = self.s.seats[self.s.acting].leader.relics.waves[i];
            let a = &r.stores.awakening[w.kind];
            let dt = (t - w.born) as f32 * DT;
            if let Some(&j) = self.near.index_of(&w.id) {
                let u = &mut self.s.units[j];
                if u.alive()
                    && let Some(d) = w.reaches(r, u.pos)
                {
                    if d > math::square((w.start + dt * a.speed).min(a.r)) && dt < a.life {
                        continue;
                    }
                    let p = u.pos;
                    Strike { power: w.power, attack: r.units[UnitKind::HEROES[w.kind]].attack, ..Strike::default() }
                        .hit(r, t, self.s.acting, u, &mut self.s.events);
                    self.s.action(Act::ForgeHit, p, p, w.kind as f32, 0.32);
                }
            }
            self.s.seats[self.s.acting].leader.relics.waves.swap_remove(i);
        }
    }
    pub fn additional_arrows(&mut self, r: &Rules, j: usize, m: Missile) {
        let perk = &r.champion.perks.multishot;
        let talent = self.s.seats[self.s.acting].sheet.has(Perk::Multishot);
        let awake = self.awake(r);
        if awake {
            self.s.emit(Event::SunArrow { p: m.src, landed: false });
        }
        let hunter = self.s.seats[self.s.acting].kit.mods.sets[0] >= 3 && m.critical;
        if !talent && !awake && !hunter {
            return;
        }
        let s = &r.stores.sets[0];
        if hunter && let Some(i) = self.second_target(r, m.dst, s.homing_r, j) {
            self.side_arrow(r, i, m, s.homing)
        }
        let a = &r.stores.awakening[0];
        let limit = if awake { r.stores.wave.targets } else { 0 };
        let n = if talent { perk.n as usize } else { 0 };
        if n + limit == 0 {
            return;
        }
        let mut hits = Vec::with_capacity(n + limit + 1);
        let range = if talent { perk.r } else { a.r };
        self.near.visit(m.dst, range.max(a.r), |k| {
            let u = &self.s.units[k];
            let d = u.pos.dist2(m.dst);
            if k != j && self.s.teams.hostile(self.s.acting, u.seat) && u.alive() && d <= math::square(range.max(a.r)) {
                let idx = hits.partition_point(|&(x, _)| x <= d);
                if idx < n + limit {
                    hits.insert(idx, (d, k));
                    hits.truncate(n + limit)
                }
            }
            true
        });
        let mut added = 0;
        for (i, (d, k)) in hits.into_iter().enumerate() {
            if i < n && d <= range * range {
                self.side_arrow(r, k, m, perk.pct)
            } else if d <= a.r * a.r && added < limit {
                self.side_arrow(r, k, m, a.pct);
                added += 1
            }
        }
    }
    fn side_arrow(&mut self, r: &Rules, k: usize, m: Missile, factor: f32) {
        let target = &self.s.units[k];
        let dst = target.pos;
        let dt = math::sqrt(m.src.dist2(dst)) / r.units[HERO].shot.max(1.);
        self.s.shots.push(Missile {
            seat: self.s.acting,
            id: target.id,
            dst,
            damage: m.damage * factor,
            critical: false,
            due: m.fired + ticks(dt).max(1),
            ..m
        })
    }
}
