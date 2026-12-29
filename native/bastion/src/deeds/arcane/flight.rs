//! Arcane projectile paths, interception and impacts.
use super::*;
#[derive(Clone, Copy, PartialEq, Eq, Deserialize, Serialize, Debug)]
pub enum Dart {
    Feather,
    Cone,
    Thread,
    Ember,
    Icicle,
    Arrow,
}
#[derive(Clone, Deserialize, Serialize)]
pub struct Flown {
    pub kind: Dart,
    by: Who,
    /// A cast lights one light at most.
    cast: u32,
    pub from: [f32; 3],
    pub to: [f32; 3],
    pub p: [f32; 3],
    pub t: f32,
    pub life: f32,
    mark: u32,
    /// Metres its way is bent upwards and to the side.
    pub arc: f32,
    pub bend: f32,
    dmg: f32,
    splash: f32,
    pub seed: i32,
}
impl Flown {
    pub(super) fn by_whom(&self) -> u32 {
        self.by.id
    }
    /// Where it is at `u` 0..1 of its way.
    pub fn way(&self, u: f32) -> [f32; 3] {
        let (a, b) = (self.from, self.to);
        let (dx, dz) = (b[0] - a[0], b[2] - a[2]);
        let d = math::hypot(dx, dz).max(1e-3);
        let out = 4. * u * (1. - u);
        [
            a[0] + dx * u - dz / d * self.bend * out,
            a[1] + (b[1] - a[1]) * u + self.arc * out,
            a[2] + dz * u + dx / d * self.bend * out,
        ]
    }
}
pub struct Throw {
    pub speed: f32,
    pub dmg: f32,
    pub splash: f32,
    pub arc: f32,
    pub bend: f32,
}
pub const fn throw(speed: f32, dmg: f32) -> Throw {
    Throw { speed, dmg, splash: 0., arc: 0., bend: 0. }
}
impl Sim {
    /// The middle of foe `id`, or a point at `aim`.
    pub(super) fn towards(&self, r: &Rules, id: u32, aim: P) -> [f32; 3] {
        self.body_of(r, id).unwrap_or([aim.0, 0.6, aim.1])
    }
    pub(super) fn shoot(&mut self, kind: Dart, h: Hand, from: [f32; 3], to: [f32; 3], mark: u32, how: Throw) {
        let d: [f32; 3] = std::array::from_fn(|n| to[n] - from[n]);
        let far = math::sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]);
        let w = &mut self.s.realm;
        w.serial += 1;
        w.shots.push(Flown {
            kind,
            by: h.by,
            cast: h.cast,
            from,
            to,
            p: from,
            t: 0.,
            life: (far / how.speed).max(0.12),
            mark,
            arc: how.arc,
            bend: how.bend,
            dmg: how.dmg,
            splash: how.splash,
            seed: (w.serial * 7 % 997) as i32,
        })
    }
    pub(super) fn fly_arcane(&mut self, r: &Rules) {
        let mut shots = std::mem::take(&mut self.s.realm.shots);
        shots.retain_mut(|s| {
            s.t += DT;
            if let Some(q) = self.body_of(r, s.mark) {
                s.to = q
            }
            let was = s.p;
            s.p = s.way((s.t / s.life).min(1.));
            if self.stopped(r, s, was) {
                return false;
            }
            if s.t < s.life {
                return true;
            }
            self.touch_down(r, s);
            false
        });
        shots.append(&mut self.s.realm.shots);
        self.s.realm.shots = shots
    }
    fn stopped(&mut self, r: &Rules, s: &Flown, was: [f32; 3]) -> bool {
        for k in 0..self.s.realm.wards.len() {
            let w = self.s.realm.wards[k];
            if w.left <= 0 || !self.s.teams.hostile(s.by.seat, w.seat) {
                continue;
            }
            let Some(at) = w.crossing(was, s.p) else { continue };
            let own = &mut self.s.realm.wards[k];
            own.left -= 1;
            own.held += s.dmg;
            let p = P(at[0], at[2]);
            self.sign(r, Sign::Dent, (p, at[1]), w.p.aim(p), 1., &[w.p.0, 0., w.p.1]);
            return true;
        }
        false
    }
    fn touch_down(&mut self, r: &Rules, s: &Flown) {
        let p = P(s.p[0], s.p[2]);
        let kind = match s.kind {
            Dart::Feather => Sign::HitFeather,
            Dart::Cone => Sign::HitCone,
            Dart::Thread => Sign::HitThread,
            Dart::Ember => Sign::HitEmber,
            Dart::Icicle => Sign::HitIcicle,
            Dart::Arrow => Sign::HitArrow,
        };
        let yaw = P(s.from[0], s.from[2]).aim(P(s.to[0], s.to[2]));
        self.sign(r, kind, (p, s.p[1]), yaw, if s.splash > 0. { s.splash } else { 1. }, &[]);
        let near = self.near.index_of(&s.mark).copied().filter(|&i| {
            let q = &self.s.units[i];
            q.alive() && q.pos.dist2(p) < math::square(r.units[q.k].body + 1.2)
        });
        if s.splash > 0. {
            self.blast(r, s.by, p, s.splash, s.dmg, force(0., 0.).rim(0.55))
        } else if let Some(i) = near {
            self.harm(r, s.by, i, s.dmg)
        }
        let h = Hand { by: s.by, cast: s.cast, dmg: s.dmg };
        let id = near.map_or(0, |_| s.mark);
        match s.kind {
            Dart::Ember => {
                if !self.pair(r, Pair::Steam, h, id, 1.4) {
                    self.burns(Hand { dmg: s.dmg * 0.25, ..h }, p, 0., [1.6, 0.8], [0., 2.4])
                }
            }
            Dart::Icicle | Dart::Cone if id > 0 => self.chill(r, id, 2.5),
            Dart::Thread if id > 0 => self.sign(r, Sign::Snip, (p, s.p[1]), s.seed as f32, 1., &[]),
            Dart::Feather => {
                // Five layers of embers go up at once.
                let own = if id > 0 { id } else { self.in_disc(r, s.by, p, 1.5).first().map_or(0, |q| q.id) };
                if own == 0 {
                    return;
                }
                self.pair(r, Pair::Steam, h, own, 1.);
                let now = self.s.step;
                if layer(&mut self.s.realm.embers, now, own, 5, 1) == 5 {
                    self.s.realm.embers.remove(&own);
                    self.falls_due(0.12, Fate::Embers, Hand { dmg: s.dmg * 2.4, ..h }, (p, 0.), 3., &[])
                }
            }
            _ => {}
        }
    }
}
