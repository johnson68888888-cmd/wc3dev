//! Gun firing cycles and projectile paths.
use super::*;
impl Sim {
    pub(super) fn fire_gun(&mut self, r: &Rules, c: &Crew, g: &mut Gun, was: f32) {
        match c.d.id {
            T02 => return self.hail(r, c, g, was),
            T08 => return self.salvo(r, c, g, was),
            T10 => return self.doom_beam(r, c, g, was),
            _ => {}
        }
        for (k, &at) in c.d.fire.iter().enumerate() {
            if was < at && g.t >= at {
                match c.d.id {
                    T01 => {
                        let from = g.mouth(c, 0);
                        self.flash_at(r, g, from, 1.);
                        self.send(c, Flight::Shell, from, g.aim, far(from, g.aim) / c.d.speed, g.mark)
                    }
                    T03 => self.rail(r, c, g),
                    T04 => self.fork(r, c, g),
                    T05 => self.leap_on(r, c, g, k),
                    T06 => self.lance(r, c, g),
                    T07 => self.rocket(r, c, g, k),
                    _ => {
                        let from = g.spot(c, [-1.74 * r.sky.yard.size, 4.17 * r.sky.yard.size, 0.], 0.);
                        self.omen(r, Omen::Lift, (flat(from), 2.6 * r.sky.yard.size), g.yaw, 1., &[]);
                        let s = &r.sky.yard.siege;
                        let to = [g.aim[0], 0., g.aim[2]];
                        self.send(c, Flight::Siege, from, to, s.lift + s.over + s.dive, g.mark)
                    }
                }
            }
        }
    }
    fn flash_at(&mut self, r: &Rules, g: &Gun, at: P3, size: f32) {
        self.omen(r, Omen::Muzzle, (flat(at), at[1]), g.yaw, size, &[g.pitch])
    }
    fn send(&mut self, c: &Crew, kind: Flight, from: P3, to: P3, life: f32, mark: u32) {
        let w = &mut self.s.war_of_forge;
        w.serial += 1;
        let d = far(from, to).max(1e-3);
        w.shots.push(Shot {
            by: c.by,
            from,
            to,
            p: from,
            was: from,
            v: std::array::from_fn(|k| (to[k] - from[k]) / d),
            t: 0.,
            life: life.max(DT),
            mark,
            dmg: c.dmg,
            splash: c.splash,
            seed: (w.serial * 13 % 991) as i32,
            kind,
            struck: vec![],
        })
    }
    /// The end of the line it looks along, `reach` metres out.
    fn end_of(c: &Crew, g: &Gun, reach: f32, y: f32) -> P3 {
        let p = c.p.along(g.yaw, reach);
        [p.0, y, p.1]
    }
    fn nearest_to(&self, r: &Rules, c: &Crew, p: P, reach: f32, but: impl Fn(u32) -> bool) -> Option<Foe> {
        self.foes_near(r, c.by.seat, p, reach).into_iter().find(|q| !but(q.id))
    }
    fn hail(&mut self, r: &Rules, c: &Crew, g: &mut Gun, was: f32) {
        let s = &r.sky.yard.storm;
        let count = |t: f32| ((t.min(c.d.fire[1]) - c.d.fire[0]).max(0.) * s.rate) as i32;
        for n in count(was)..count(g.t) {
            let from = g.mouth(c, 0);
            let mut id = g.mark;
            if self.aim_of(r, id).is_none() {
                id = self.nearest_to(r, c, flat(g.aim), 5., |_| false).map_or(0, |q| q.id)
            }
            let q = self.aim_of(r, id).map(|q| q.0);
            let at = q.unwrap_or(g.aim);
            let (x, z) = (at[0] + (dice(n, 61) - 0.5) * s.spread, at[2] + (dice(n, 62) - 0.5) * s.spread);
            let good = q.is_some() && dice(n + g.shots * 41, 63) < TRUE;
            let y = if good { at[1] } else { 0.05 };
            let path = [from[0], from[1], from[2], x, y, z];
            self.omen(r, Omen::Tracer, (P(x, z), y), g.yaw, if good { 1. } else { 0. }, &path);
            if good {
                match self.near.index_of(&id).copied() {
                    Some(i) => self.harm(r, c.by, i, c.dmg),
                    None => {
                        if let Some(j) = self.s.sites.iter().position(|b| b.id == id) {
                            self.s.strike_site(r, j, r.buildings[c.d.site].attack, c.dmg)
                        }
                    }
                }
            }
            g.shots += 1
        }
    }
    fn rail(&mut self, r: &Rules, c: &Crew, g: &Gun) {
        let from = g.mouth(c, 0);
        let to = Self::end_of(c, g, c.range, 0.7);
        self.flash_at(r, g, from, 2.6);
        self.omen(r, Omen::Rail, (flat(from), from[1]), g.yaw, 1., &[from[0], from[1], from[2], to[0], to[1], to[2]]);
        self.send(c, Flight::Sabot, from, to, far(from, to) / c.d.speed, 0)
    }
    fn fork(&mut self, r: &Rules, c: &Crew, g: &Gun) {
        let from = g.mouth(c, 0);
        let mark = self.aim_of(r, g.mark).map(|q| (g.mark, flat(q.0)));
        let Some((id, p)) = mark.or_else(|| self.nearest_to(r, c, c.p, c.range, |_| false).map(|q| (q.id, q.p))) else {
            return;
        };
        self.omen(r, Omen::Fork, (p, 0.1), g.yaw, 1., &[from[0], from[1], from[2], p.0, 0.1, p.1]);
        // The side limbs leave the main channel most of the way down.
        let joint = |a: f32, b: f32| a + (b - a) * 0.72;
        let j = [joint(from[0], p.0), joint(from[1], 0.1), joint(from[2], p.1)];
        for q in self.in_disc(r, c.by, p, c.splash).into_iter().filter(|q| q.id != id).take(5) {
            let y = r.units[self.s.units[q.i].k].height * 0.5;
            self.omen(r, Omen::Fork, (q.p, y), g.yaw, 0.45, &[j[0], j[1], j[2], q.p.0, 0.5, q.p.1])
        }
        self.blast(r, c.by, p, c.splash, c.dmg, force(0., 0.3).rim(0.4))
    }
    /// The bolt is with each body in turn; the whole path is found as it starts.
    fn leap_on(&mut self, r: &Rules, c: &Crew, g: &Gun, k: usize) {
        let s = &r.sky.yard.chain;
        let mut struck = vec![];
        let mut path = g.mouth(c, k).to_vec();
        let mut dmg = c.dmg;
        let mut q = self.nearest_to(r, c, c.p, c.range, |_| false);
        while let Some(f) = q {
            path.extend([f.p.0, r.units[self.s.units[f.i].k].height * 0.5, f.p.1]);
            self.later(struck.len() as f32 * s.hop, c.by, Late::Wound { mark: f.id, dmg });
            struck.push(f.id);
            dmg *= s.keep;
            if struck.len() as f32 >= s.leaps {
                break;
            }
            q = self.nearest_to(r, c, f.p, c.splash, |id| struck.contains(&id))
        }
        if path.len() > 3 {
            self.omen(r, Omen::Chain, (P(path[0], path[2]), path[1]), g.yaw, 1., &path)
        }
    }
    fn lance(&mut self, r: &Rules, c: &Crew, g: &Gun) {
        let a = g.mouth(c, 0);
        let gap = math::sqrt(flat(g.aim).dist2(flat(a))).max(1.);
        // On through the mark and down to the ground behind it.
        let y = (a[1] + (g.aim[1] - a[1]) / gap * (c.range - 4.6)).max(0.25);
        let to = Self::end_of(c, g, c.range, y);
        self.omen(r, Omen::Lance, (flat(a), a[1]), g.yaw, 1., &[a[0], a[1], a[2], to[0], to[1], to[2]]);
        self.rake(r, c.by, (c.p, g.yaw), [3., c.range, c.splash], c.dmg, force(1.6, 0.3));
    }
    fn rocket(&mut self, r: &Rules, c: &Crew, g: &Gun, k: usize) {
        let from = g.mouth(c, k);
        self.flash_at(r, g, from, 0.7);
        // Each takes the next foe, so four are not spent on one.
        let shots = &self.s.war_of_forge.shots;
        let taken = |id: u32| shots.iter().any(|s| s.mark == id);
        let next = self.nearest_to(r, c, flat(g.aim), 6., taken).map(|q| q.id);
        let own = Some(g.mark).filter(|&m| self.aim_of(r, m).is_some());
        let any = || self.nearest_to(r, c, c.p, c.range, |_| false).map(|q| q.id);
        let id = next.or(own).or_else(any).unwrap_or(0);
        let to = self.aim_of(r, id).map_or(g.aim, |q| q.0);
        self.send(c, Flight::Rocket, from, to, far(from, to) / c.d.speed + 0.25, id)
    }
    /// Two pods of rockets, one after the other, over the whole field round the mark.
    fn salvo(&mut self, r: &Rules, c: &Crew, g: &mut Gun, was: f32) {
        let (s, size) = (&r.sky.yard.salvo, r.sky.yard.size);
        for (pod, start) in c.d.fire.iter().enumerate() {
            for n in 0..s.rockets as i32 {
                let at = start + n as f32 * s.gap;
                if was >= at || g.t < at {
                    continue;
                }
                let side = if pod > 0 { -1.75 } else { 1.4 } + ((n % 4) as f32 - 1.5) * 0.46;
                let up = 3.95 - (n / 4) as f32 * 0.46;
                let from = g.spot(c, [size, up * size, side * size], g.pitch);
                let seed = g.shots + (self.s.step * 7 / HZ) as i32;
                g.shots += 1;
                let (turn, out) = (dice(seed, 71) * TAU, math::sqrt(dice(seed, 72)) * s.wide);
                let to = [g.aim[0] + math::cos(turn) * out, 0., g.aim[2] + math::sin(turn) * out];
                self.flash_at(r, g, from, 0.45);
                self.send(c, Flight::Rain, from, to, far(from, to) / c.d.speed + 0.55, 0)
            }
        }
    }
    fn doom_beam(&mut self, r: &Rules, c: &Crew, g: &Gun, was: f32) {
        let d = &r.sky.yard.doom;
        let at = c.d.fire[0];
        if was < at && g.t >= at {
            let a = g.mouth(c, 0);
            let to = Self::end_of(c, g, d.reach, 0.6);
            self.omen(r, Omen::Doom, (flat(a), a[1]), g.yaw, 1., &[a[0], a[1], a[2], to[0], to[1], to[2]])
        }
        let beats = |s: f32| ((s - at).clamp(0., d.lasts) / d.tick) as i32;
        for k in beats(was)..beats(g.t) {
            // The front runs out along the ground, then the whole line burns.
            let front = (6. + (k + 1) as f32 * d.tick * d.reach / 0.32).min(d.reach);
            self.rake(r, c.by, (c.p, g.yaw), [3., front, c.splash], c.dmg * d.tick / d.lasts, force(0.5, 0.4));
        }
        // What it ploughed up goes off behind it.
        let end = at + d.lasts + 0.15;
        if was >= end || g.t < end {
            return;
        }
        let dmg = d.ember * self.s.seats[c.by.seat].tech.boost.damage;
        let mut a = 8.;
        while a < d.reach {
            self.later((a - 8.) * 0.014, c.by, Late::Ember { p: c.p.along(g.yaw, a), dmg });
            a += 5.
        }
    }
}
