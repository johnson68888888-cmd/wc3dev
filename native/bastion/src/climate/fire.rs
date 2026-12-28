//! Active cells only. Fire advances in sorted grid order so wind, dousing and spread replay across a load.
use super::*;
use crate::math;
use crate::space::footprint;
use std::f32::consts::TAU;

fn through(k: Building, tech: &Knowledge, c: &Climate) -> f32 {
    match k {
        Building::HOUSE if tech.level(Building::HOUSE) == 0 => c.through.house.dps,
        WOOD => c.through.wall.dps,
        _ => 0.,
    }
}

fn ring(p: P, r: f32) -> impl Iterator<Item = usize> {
    let n = math::ceil(r) as i32;
    (-n..=n).flat_map(move |dz| {
        (-n..=n).filter_map(move |dx| {
            let pos = p.offset(dx as f32, dz as f32);
            if pos.inside() && P::center(pos.cell()).dist2(p) <= r * r { Some(pos.cell()) } else { None }
        })
    })
}
impl Land {
    fn light(&mut self, c: usize, fuel: u16, safe: bool, tree: bool) {
        self.flame
            .entry(c)
            .and_modify(|f| {
                f.safe &= safe;
                if !f.tree {
                    f.fuel = f.fuel.max(fuel);
                    f.tree = tree;
                }
            })
            .or_insert(Flame { fuel, safe, tree });
    }
    pub fn wind(&self, c: &Climate, tick: u32) -> (f32, f32) {
        let phase = (self.seed % 983) as f32 * TAU / 983.;
        let t = tick as f32 * DT * TAU;
        let w = &c.wind;
        let yaw = phase + w.turn.iter().map(|v| v.swing * math::sin(t / v.period + phase)).sum::<f32>();
        let g = &w.weather.clear;
        let strength = g.base + g.gust * 0.5 * w.gust_period.iter().map(|p| math::sin(t / p + phase)).sum::<f32>();
        (yaw, strength.clamp(0., 1.))
    }
}
impl Sim {
    pub fn scorch(&mut self, r: &Rules, p: P, radius: f32, controlled: bool) {
        self.burn_ground(r, p, radius, controlled, r.climate.fire.ground)
    }
    pub fn fireburst(&mut self, r: &Rules, m: Missile) {
        match m.kind {
            Projectile::Flame => self.scorch(r, m.dst, m.splash, true),
            Projectile::Mortar => {
                let radius = r.climate.mortar;
                self.scorch(r, m.dst, radius, true);
                if self.s.seats[self.s.acting].tech.active(ALCHEMY) {
                    return;
                }
                for b in &self.s.sites {
                    let d = b.spec(r, &self.s.seats[b.seat].tech);
                    if !self.s.enemy(b.seat) || !b.ready() || d.flammable <= 0. {
                        continue;
                    }
                    let dims = d.dims(b.vertical);
                    let dx = ((b.p.0 - m.dst.0).abs() - dims.0 as f32 * 0.5).max(0.);
                    let dz = ((b.p.1 - m.dst.1).abs() - dims.1 as f32 * 0.5).max(0.);
                    if dx * dx + dz * dz <= radius * radius {
                        for cell in footprint(b.p, dims) {
                            self.s.land.light(cell, (r.climate.fire.ground / r.climate.fire.tick) as u16, false, false)
                        }
                    }
                }
            }
            Projectile::Incendiary => {
                self.burn_ground(r, m.dst, r.studies.stone.radius, false, r.studies.stone.duration)
            }
            _ => {}
        }
    }
    fn burn_ground(&mut self, r: &Rules, p: P, radius: f32, controlled: bool, lifetime: f32) {
        let c = &r.climate;
        let duration = if self.s.seats[self.s.acting].tech.active(ALCHEMY) {
            r.studies.fx.alchemy.barren
        } else {
            c.rot.burn_block
        };
        let safe = controlled && self.s.seats[self.s.acting].tech.active(ALCHEMY);
        for cell in ring(p, radius) {
            if self.field.cells[cell] != 0 || self.height(P::center(cell)) < -0.45 {
                continue;
            }
            self.s.land.sterile.insert(cell, self.s.step + ticks(duration));
            let wet = self.water_by(P::center(cell)) > 0;
            let span = lifetime / c.fire.tick;
            self.s.land.light(cell, if wet { (span * 0.5) as u16 } else { span as u16 }, safe, false);
        }
    }
    fn water_by(&self, p: P) -> i32 {
        if self.terrain.is_empty() && self.board.is_none() {
            return 0;
        }
        ring(P::center(p.cell()), 1.5).filter(|&i| self.water(P::center(i))).count() as i32
    }
    fn spread(&mut self, r: &Rules, cell: usize, tree: bool, wind: (f32, f32)) {
        let c = &r.climate;
        let weather = self.s.weather(r);
        let p = P::center(cell);
        let fire = &c.fire;
        let span = (fire.burn * weather.fire_burn / fire.tick) as u16;
        let (yaw, strength) = wind;
        for n in ring(p, 1.5) {
            if self.field.trees[n].is_none() || self.s.land.flame.contains_key(&n) {
                continue;
            }
            let q = P::center(n);
            let water = math::powi(fire.water_damp, self.water_by(q)).max(fire.water_min);
            let speed = 1. + fire.wind * strength * math::cos(yaw - p.aim(q));
            if self.s.streams.map.unit() < fire.spread * weather.fire_spread * speed * water * fire.tick {
                self.s.land.light(n, span, false, true)
            }
        }
        let e = &c.ember;
        if tree && self.s.streams.map.unit() < e.odds * strength {
            let q = p.along(
                yaw + (self.s.streams.map.unit() * 2. - 1.) * e.cone,
                e.min + (e.reach - e.min) * self.s.streams.map.unit(),
            );
            if q.inside() && self.field.trees[q.cell()].is_some() {
                self.s.land.light(q.cell(), span, false, true)
            }
        }
    }
    /// Steps until the last burning cell goes out, assuming no further hits, repairs or spread.
    /// An ignited building refreshes every cell until it stops taking fire damage.
    pub(crate) fn fire_left(&self, r: &Rules, b: &Site) -> u32 {
        let s = &self.s;
        if s.land.flame.is_empty() {
            return 0;
        }
        let c = &r.climate;
        let tech = &s.seats[b.seat].tech;
        let d = tech.design(r, b.k);
        let cells = || footprint(b.p, d.dims(b.vertical));
        if !cells().any(|i| s.land.flame.contains_key(&i)) {
            return 0;
        }
        let dt = c.fire.tick;
        let tick = ticks(dt).max(1);
        let fuel = (c.fire.ground / dt) as u32;
        let mut life = 0;
        let mut refresh = 0;
        for i in cells() {
            let p = P::center(i);
            let wells = s
                .sites
                .iter()
                .filter(|w| w.k == WELL && w.ready() && w.p.dist2(p) <= math::square(c.well.r) && s.sees_site(r, w))
                .count() as u32;
            let loss = 1 + wells * u32::from(c.well.cut);
            if let Some(f) = s.land.flame.get(&i) {
                life = life.max(u32::from(f.fuel).div_ceil(loss))
            }
            refresh = refresh.max(fuel.div_ceil(loss))
        }
        if life > 1 && refresh > 1 && b.ready() && d.flammable > 0. {
            let base = tech.max_hp(r, b.k) * r.build.ignite;
            let early = math::ceil((b.hp - base).max(0.) / (dt * r.build.burn_dps * d.flammable)) as u32;
            let tail = through(b.k, tech, c);
            let late = if tail > 0. { math::ceil(b.hp.min(base) / (dt * tail)) as u32 } else { 0 };
            let burning = early.saturating_add(late);
            if burning > 0 {
                life = life.max(burning.saturating_add(refresh))
            }
        }
        life.saturating_mul(tick).saturating_sub(s.step % tick)
    }
    fn heat_sites(&mut self, r: &Rules, wells: &[P]) {
        let c = &r.climate;
        let wx = self.s.weather(r);
        let land = &mut self.s.land;
        let dt = c.fire.tick;
        for b in &mut self.s.sites {
            let d = self.s.seats[b.seat].tech.design(r, b.k);
            if d.flammable <= 0. || !b.ready() {
                continue;
            }
            let base = self.s.seats[b.seat].tech.max_hp(r, b.k) * r.build.ignite;
            let through = through(b.k, &self.s.seats[b.seat].tech, c);
            if b.hp <= base && through == 0. {
                b.heat = 0.;
                continue;
            }
            let dims = d.dims(b.vertical);
            let on_fire = footprint(b.p, dims).any(|cell| land.flame.contains_key(&cell));
            if !on_fire {
                let n = footprint(b.p, (dims.0 + 2, dims.1 + 2))
                    .filter(|k| land.flame.get(k).is_some_and(|f| !f.safe))
                    .count();
                let cool = wells.iter().filter(|p| p.dist2(b.p) <= math::square(c.well.r)).count() as f32 * c.well.cool;
                let heat =
                    if n == 0 { -r.build.cool } else { n as f32 * r.build.heat_rate * wx.fire_heat * d.flammable };
                b.heat = (b.heat + dt * (heat - cool)).max(0.);
                if b.heat < r.build.ignite_heat {
                    continue;
                }
                b.heat = 0.;
            }
            b.damage(
                self.s.step,
                if b.hp > base { (b.hp - base).min(dt * r.build.burn_dps * d.flammable) } else { through * dt },
                &mut self.s.events,
            );
            for cell in footprint(b.p, dims) {
                land.light(cell, (c.fire.ground / dt) as u16, false, false)
            }
        }
    }
    pub fn fire_step(&mut self, r: &Rules) {
        let c = &r.climate;
        if !self.s.step.is_multiple_of(ticks(c.fire.tick)) {
            return;
        }
        self.s.land.sterile.retain(|_, until| *until > self.s.step);
        if self.s.land.flame.is_empty() && self.s.sites.iter().all(|b| b.heat == 0.) {
            return;
        }
        let wells: Vec<_> = self.s.sites.iter().filter_map(|b| (b.k == WELL && b.ready()).then_some(b.p)).collect();
        let wind = self.s.land.wind(c, self.s.step);
        let mut active = Vec::with_capacity(self.s.land.flame.len());
        self.s.land.flame.retain(|&k, f| {
            let p = P::center(k);
            let cut = wells.iter().filter(|well| well.dist2(p) <= math::square(c.well.r)).count() as u16 * c.well.cut;
            f.fuel = f.fuel.saturating_sub(cut);
            if f.fuel == 0 {
                return false;
            }
            if f.tree {
                let Some(j) = self.field.trees[k] else { return false };
                if f.fuel == 1 {
                    self.s.trees[j].stock = 0;
                    for b in &mut self.s.sites {
                        b.trees.retain(|i| *i != j)
                    }
                    self.changed = true;
                }
            }
            if !f.safe {
                active.push((k, f.tree))
            }
            f.fuel -= 1;
            f.fuel > 0
        });
        for (cell, tree) in active {
            self.spread(r, cell, tree, wind);
        }
        self.heat_sites(r, &wells);
    }
}
