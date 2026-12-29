//! A tower at work: it picks a foe, turns its turret (never its base) onto it, lifts its barrel and runs one firing
//! cycle. Heights are above the ground under their own point, as everywhere in the forge.
use super::super::show::dice;
use super::*;
use crate::targeting::Target;
use std::f32::consts::TAU;

/// Lowest and highest a barrel may point, and where it sinks without current.
const TILT: [f32; 2] = [-0.3, 0.42];
const SUNK: f32 = -0.16;
/// Seconds between two looks round while nobody is in reach, and the metres it cannot fire within.
const LOOK: f32 = 0.25;
const NEAR: f32 = 3.;
/// Turns after which the spin of barrels and rings begins again: whole for every ring, whatever its share.
const WHOLE: f32 = 10.;
/// Rounds of the storm gun that find their mark.
const TRUE: f32 = 0.82;
type P3 = [f32; 3];

#[derive(Clone, Deserialize, Serialize)]
pub struct Gun {
    /// Heading and lift of the barrel, now and a step ago.
    pub yaw: f32,
    pub pitch: f32,
    pub was: [f32; 2],
    /// Seconds into the firing cycle, below 0 at rest, and since the last one began.
    pub t: f32,
    pub since: f32,
    mark: u32,
    aim: P3,
    /// Turns of the barrels or rings, and turns a second.
    pub spin: f32,
    pub rate: f32,
    shots: i32,
    look: f32,
}
/// What stands behind one shot: the tower, its hand, and what research makes of its blow and reach.
struct Crew<'a> {
    d: &'a Work,
    p: P,
    by: Who,
    dmg: f32,
    range: f32,
    splash: f32,
}
fn far(a: P3, b: P3) -> f32 {
    math::sqrt(math::square(a[0] - b[0]) + math::square(a[1] - b[1]) + math::square(a[2] - b[2]))
}
fn wrap(a: f32) -> f32 {
    math::atan2(math::sin(a), math::cos(a))
}
fn flat(p: P3) -> P {
    P(p[0], p[2])
}
impl Gun {
    /// Somebody is in reach.
    pub fn marks(&self) -> bool {
        self.mark != 0
    }
    pub(super) fn new(yaw: f32, p: P) -> Self {
        Self {
            yaw,
            pitch: 0.,
            was: [yaw, 0.],
            t: -1.,
            since: 99.,
            mark: 0,
            aim: [p.0, 0., p.1],
            spin: 0.,
            rate: 0.,
            shots: 0,
            look: 0.,
        }
    }
    /// Where a spot given ahead, up and to the right of the foot is, at this heading and lift.
    fn spot(&self, c: &Crew, q: P3, pitch: f32) -> P3 {
        let h = c.d.hinge;
        let (a, u) = (q[0] - h[0], q[1] - h[1]);
        let ((s, k), (sp, cp)) = (math::sin_cos(self.yaw), math::sin_cos(pitch));
        let ahead = h[0] + a * cp - u * sp;
        [c.p.0 + s * ahead - k * q[2], h[1] + a * sp + u * cp, c.p.1 + k * ahead + s * q[2]]
    }
    fn mouth(&self, c: &Crew, k: usize) -> P3 {
        self.spot(c, c.d.mouths[k], self.pitch)
    }
    /// The heavy guns lock on before they fire.
    fn tracks(&self, d: &Work) -> bool {
        let locks = match d.id {
            T10 => 0.45,
            T03 | T06 => 0.12,
            _ => return true,
        };
        self.t < d.fire[0] - locks
    }
    /// Barrels and rings: `run` 0 without current.
    fn whirl(&mut self, d: &Work, dt: f32, run: f32) {
        match d.id {
            T02 => {
                let hot = run > 0. && self.t >= 0. && self.t < d.fire[1];
                // Up in the second before it fires, down slowly after the last round.
                let (want, quick) = if hot { (11., 3.4 / d.fire[0]) } else { (0., 1.3) };
                self.rate += (want - self.rate) * (dt * quick).min(1.)
            }
            T06 => {
                let at = d.fire[0];
                let up = if self.t >= 0. && self.t < at { math::square(self.t / at) * 5. } else { 0. };
                self.rate += (run * (0.12 + up) - self.rate) * (dt * if up > 0. { 9. } else { 1.4 }).min(1.)
            }
            _ => return,
        }
        self.spin = (self.spin + self.rate * dt) % WHOLE
    }
}
impl Sim {
    /// The middle of whatever it aims at: a living foe or a standing building of the other side.
    fn aim_of(&self, r: &Rules, id: u32) -> Option<(P3, f32)> {
        if id == 0 {
            return None;
        }
        if let Some(q) = self.body_of(r, id) {
            return Some((q, r.units[self.s.units[*self.near.index_of(&id)?].k].body));
        }
        let b = self.s.sites.iter().find(|b| b.id == id && b.hp > 0. && self.s.enemy(b.seat))?;
        let d = &r.buildings[b.k];
        Some(([b.p.0, d.height * 0.4, b.p.1], d.body))
    }
    fn pick_mark(&self, r: &Rules, c: &Crew, site: u32) -> u32 {
        if !c.d.id.lofted() {
            let d = &r.buildings[c.d.site];
            return self.acquire(r, site, c.p, c.range, d).map_or(0, |t: Target| t.id(&self.s));
        }
        let sight = math::square(c.range * self.eyesight(r));
        let all = self.foes_near(r, c.by.seat, c.p, c.range);
        let open = |q: &&Foe| {
            let u = &self.s.units[q.i];
            let d = q.p.dist2(c.p);
            d >= NEAR * NEAR
                && (d <= sight || self.s.lit(r, q.p))
                && (!self.s.opposing_sites() || self.s.visible(q.p))
                && self.near.cloaked[u.seat.index()] != u.id
        };
        if let Some(q) = all.iter().find(open) {
            return q.id;
        }
        if !self.s.opposing_sites() {
            return 0;
        }
        let reach = |b: &&Site| {
            b.hp > 0. && self.s.enemy(b.seat) && b.p.dist2(c.p) <= c.range * c.range && self.s.sees_site(r, b)
        };
        let near = |a: &&Site, b: &&Site| a.p.dist2(c.p).total_cmp(&b.p.dist2(c.p));
        self.s.sites.iter().filter(reach).min_by(near).map_or(0, |b| b.id)
    }
    /// One step of a tower, with or without its current.
    pub(super) fn run_gun(&mut self, r: &Rules, w: &Plant, g: &mut Gun, run: bool, over: bool) {
        let y = &r.sky.yard;
        let d = y.plan(w.id);
        g.was = [g.yaw, g.pitch];
        if !run {
            // The cycle dies and the barrel sinks.
            g.t = -1.;
            g.pitch += (SUNK - g.pitch) * (DT * 1.2);
            return g.whirl(d, DT, 0.);
        }
        let boost = self.s.seats[w.seat].tech.boost;
        let row = &r.buildings[d.site];
        let c = Crew {
            d,
            p: w.p,
            by: self.machine_hand(r, w.seat, row.attack),
            dmg: row.damage * boost.damage,
            range: row.range + boost.range,
            splash: row.splash,
        };
        let go = DT / boost.rate * if over { y.overload.rush } else { 1. };
        g.since += go;
        let ready = self.seek_mark(r, &c, g, w.site, go);
        let off = if ready || g.t >= 0. { self.point_gun(&c, g, go) } else { 1. };
        if g.t < 0. && ready && off < 0.06 {
            (g.t, g.since, g.shots) = (0., 0., 0)
        }
        if g.t >= 0. {
            let was = g.t;
            g.t += go;
            for &(at, index) in &d.sound {
                if was <= at && g.t > at {
                    self.s.emit(crate::events::Event::Forge { p: w.p, index })
                }
            }
            self.fire_gun(r, &c, g, was);
            if g.t >= d.cycle {
                g.t = -1.
            }
        }
        g.whirl(d, go, if over { 1.9 } else { 1. })
    }
    fn seek_mark(&mut self, r: &Rules, c: &Crew, g: &mut Gun, site: u32, dt: f32) -> bool {
        let reach = |q: &(P3, f32)| math::sqrt(flat(q.0).dist2(c.p)) - q.1 <= c.range + 2.;
        let mut q = self.aim_of(r, g.mark);
        g.look -= dt;
        if !q.as_ref().is_some_and(reach) && g.tracks(c.d) && (q.is_some() || g.look <= 0.) {
            g.mark = self.pick_mark(r, c, site);
            g.look = LOOK;
            q = self.aim_of(r, g.mark)
        }
        if let Some((p, _)) = q
            && g.tracks(c.d)
        {
            g.aim = p
        }
        q.is_some()
    }
    /// Turns towards the aim; how far off it still was.
    fn point_gun(&self, c: &Crew, g: &mut Gun, dt: f32) -> f32 {
        if c.d.turn == 0. {
            return 0.;
        }
        let at = flat(g.aim);
        let off = wrap(c.p.aim(at) - g.yaw);
        if g.tracks(c.d) {
            let rise = self.height(at) + g.aim[1] - self.height(c.p) - c.d.mouths[0][1];
            let lift = math::atan2(rise, (math::sqrt(at.dist2(c.p)) - c.d.hinge[0]).max(2.));
            g.yaw += off.signum() * off.abs().min(c.d.turn * dt * (0.25 + off.abs() * 3.).min(1.));
            g.pitch += (lift.clamp(TILT[0], TILT[1]) - g.pitch) * (dt * 5.).min(1.)
        }
        off.abs()
    }
    fn fire_gun(&mut self, r: &Rules, c: &Crew, g: &mut Gun, was: f32) {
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
                        self.omen(r, Omen::Lift, flat(from), 2.6 * r.sky.yard.size, g.yaw, 1., &[]);
                        let s = &r.sky.yard.siege;
                        let to = [g.aim[0], 0., g.aim[2]];
                        self.send(c, Flight::Siege, from, to, s.lift + s.over + s.dive, g.mark)
                    }
                }
            }
        }
    }
    fn flash_at(&mut self, r: &Rules, g: &Gun, at: P3, size: f32) {
        self.omen(r, Omen::Muzzle, flat(at), at[1], g.yaw, size, &[g.pitch])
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
            self.omen(r, Omen::Tracer, P(x, z), y, g.yaw, if good { 1. } else { 0. }, &path);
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
        self.omen(r, Omen::Rail, flat(from), from[1], g.yaw, 1., &[from[0], from[1], from[2], to[0], to[1], to[2]]);
        self.send(c, Flight::Sabot, from, to, far(from, to) / c.d.speed, 0)
    }
    fn fork(&mut self, r: &Rules, c: &Crew, g: &Gun) {
        let from = g.mouth(c, 0);
        let mark = self.aim_of(r, g.mark).map(|q| (g.mark, flat(q.0)));
        let Some((id, p)) = mark.or_else(|| self.nearest_to(r, c, c.p, c.range, |_| false).map(|q| (q.id, q.p))) else {
            return;
        };
        self.omen(r, Omen::Fork, p, 0.1, g.yaw, 1., &[from[0], from[1], from[2], p.0, 0.1, p.1]);
        // The side limbs leave the main channel most of the way down.
        let joint = |a: f32, b: f32| a + (b - a) * 0.72;
        let j = [joint(from[0], p.0), joint(from[1], 0.1), joint(from[2], p.1)];
        for q in self.in_disc(r, c.by, p, c.splash).into_iter().filter(|q| q.id != id).take(5) {
            let y = r.units[self.s.units[q.i].k].height * 0.5;
            self.omen(r, Omen::Fork, q.p, y, g.yaw, 0.45, &[j[0], j[1], j[2], q.p.0, 0.5, q.p.1])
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
            self.omen(r, Omen::Chain, P(path[0], path[2]), path[1], g.yaw, 1., &path)
        }
    }
    fn lance(&mut self, r: &Rules, c: &Crew, g: &Gun) {
        let a = g.mouth(c, 0);
        let gap = math::sqrt(flat(g.aim).dist2(flat(a))).max(1.);
        // On through the mark and down to the ground behind it.
        let y = (a[1] + (g.aim[1] - a[1]) / gap * (c.range - 4.6)).max(0.25);
        let to = Self::end_of(c, g, c.range, y);
        self.omen(r, Omen::Lance, flat(a), a[1], g.yaw, 1., &[a[0], a[1], a[2], to[0], to[1], to[2]]);
        self.rake(r, c.by, c.p, g.yaw, 3., c.range, c.splash, c.dmg, force(1.6, 0.3));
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
            self.omen(r, Omen::Doom, flat(a), a[1], g.yaw, 1., &[a[0], a[1], a[2], to[0], to[1], to[2]])
        }
        let beats = |s: f32| ((s - at).clamp(0., d.lasts) / d.tick) as i32;
        for k in beats(was)..beats(g.t) {
            // The front runs out along the ground, then the whole line burns.
            let front = (6. + (k + 1) as f32 * d.tick * d.reach / 0.32).min(d.reach);
            self.rake(r, c.by, c.p, g.yaw, 3., front, c.splash, c.dmg * d.tick / d.lasts, force(0.5, 0.4));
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
