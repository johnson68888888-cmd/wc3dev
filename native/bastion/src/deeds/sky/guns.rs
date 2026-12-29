//! A tower at work: it picks a foe, turns its turret (never its base) onto it, lifts its barrel and runs one firing
//! cycle. Heights are above the ground under their own point, as everywhere in the forge.
mod fire;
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
}
