//! Everything the machines throw: shells, piercing rounds, rockets that curve in, rain that comes down on a whole
//! field, and the great missile that climbs, turns over and dives.
use super::super::show::dice;
use super::*;
use std::f32::consts::PI;

#[derive(Clone, Copy, Default, PartialEq, Eq, Deserialize, Serialize, Debug)]
pub enum Flight {
    #[default]
    Sting,
    Shell,
    Sabot,
    Rocket,
    Rain,
    Siege,
}
impl Flight {
    pub fn scorpion(&self) -> bool {
        *self == Flight::Sting
    }
    fn push(self) -> f32 {
        match self {
            Flight::Siege => 5.5,
            Flight::Rocket => 1.2,
            Flight::Shell => 0.6,
            Flight::Sting => 1.4,
            _ => 0.,
        }
    }
}
fn mix(a: f32, b: f32, t: f32) -> f32 {
    a + (b - a) * t
}
impl Shot {
    /// Where it is `u` 0..1 of its way.
    fn at(&self, u: f32, d: &Climb) -> [f32; 3] {
        let (a, b) = (self.from, self.to);
        let line =
            |u: f32, arc: f32| [mix(a[0], b[0], u), mix(a[1], b[1], u) + 4. * u * (1. - u) * arc, mix(a[2], b[2], u)];
        match self.kind {
            Flight::Sting => line(u, 0.9),
            Flight::Shell => line(u, 0.5),
            Flight::Sabot => line(u, 0.),
            // Out of the tube, a swing to its own side, then in on the mark.
            Flight::Rocket => {
                let p = line(u * u * 0.45 + u * 0.55, 0.);
                let bend = math::sin(PI * u);
                let side = (dice(self.seed, 1) - 0.5) * 7. * bend * (1. - u * 0.4);
                let far = math::hypot(b[0] - a[0], b[2] - a[2]).max(1e-3);
                let (x, z) = ((b[0] - a[0]) / far, (b[2] - a[2]) / far);
                [p[0] - z * side, p[1] + bend * (3. + 2.4 * dice(self.seed, 2)), p[2] + x * side]
            }
            Flight::Rain => {
                let p = line(u, 8.5 + 3. * dice(self.seed, 2));
                let wob = math::sin(u * 17. + self.seed as f32) * 0.32 * (1. - u);
                [p[0] + wob, p[1], p[2] - wob]
            }
            Flight::Siege => self.climb(d),
        }
    }
    fn climb(&self, d: &Climb) -> [f32; 3] {
        let ([x, y, z], to) = (self.from, self.to);
        if self.t < d.lift {
            let u = self.t / d.lift;
            return [x, y + d.high * u * u * (0.7 + 0.3 * u), z];
        }
        let a = (self.t - d.lift) / d.over;
        let top = y + d.high;
        let (mx, mz) = (mix(x, to[0], 0.42), mix(z, to[2], 0.42));
        // Over the top on a quarter turn.
        const QUARTER: f32 = PI * 0.62;
        if a < 1. {
            let s = math::sin(a * QUARTER);
            let u = a * (0.45 + 0.55 * s / math::sin(QUARTER));
            return [mix(x, mx, u), top + 5.5 * s, mix(z, mz, u)];
        }
        let b = ((self.t - d.lift - d.over) / d.dive).min(1.);
        let fall = b * b * (1.3 - 0.3 * b);
        [mix(mx, to[0], fall), mix(top + 5.5 * math::sin(QUARTER), to[1], fall), mix(mz, to[2], fall)]
    }
}
impl Sim {
    pub(super) fn fly(&mut self, r: &Rules) {
        let mut shots = std::mem::take(&mut self.s.war_of_forge.shots);
        shots.retain_mut(|s| {
            s.t += DT;
            let u = (s.t / s.life).min(1.);
            if let Some(q) = self.body_of(r, s.mark) {
                // The last stretch is flown blind.
                let siege = s.kind == Flight::Siege;
                let k = if siege { 0.12 } else { 0.35 * (1. - u * u * (3. - 2. * u)) };
                let y = if siege { 0.2 } else { q[1] };
                s.to = [s.to[0] + (q[0] - s.to[0]) * k, y, s.to[2] + (q[2] - s.to[2]) * k]
            }
            let p = s.at(u, &r.sky.yard.siege);
            let d: [f32; 3] = std::array::from_fn(|n| p[n] - s.p[n]);
            let far = math::sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]);
            if far > 1e-4 {
                s.v = d.map(|v| v / far)
            }
            if s.kind == Flight::Sabot {
                self.pierce(r, s, math::hypot(d[0], d[2]))
            }
            s.was = s.p;
            s.p = p;
            if u >= 1. {
                self.shot_lands(r, s)
            }
            u < 1.
        });
        shots.append(&mut self.s.war_of_forge.shots);
        self.s.war_of_forge.shots = shots
    }
    /// Everybody on the stretch it covers in this step, each once.
    fn pierce(&mut self, r: &Rules, s: &mut Shot, step: f32) {
        let yaw = math::atan2(s.v[0], s.v[2]);
        let from = P(s.p[0], s.p[2]);
        let (sn, cs) = math::sin_cos(yaw);
        let mid = from.along(yaw, step / 2.);
        for q in self.in_disc(r, s.by, mid, step / 2. + 0.4 + s.splash) {
            let (x, z) = (q.p.0 - from.0, q.p.1 - from.1);
            let a = x * sn + z * cs;
            if a > -0.4 && a < step + 0.4 && (x * cs - z * sn).abs() <= s.splash + q.r && !s.struck.contains(&q.id) {
                s.struck.push(q.id);
                self.harm(r, s.by, q.i, s.dmg);
                self.heave(r, q.i, yaw, 2.2);
                let y = r.units[self.s.units[q.i].k].height * 0.5;
                self.omen(r, Omen::Spark, (q.p, y), yaw, 1.3, &[])
            }
        }
    }
    fn shot_lands(&mut self, r: &Rules, s: &Shot) {
        let (at, yaw) = (P(s.to[0], s.to[2]), math::atan2(s.v[0], s.v[2]));
        if s.kind == Flight::Sabot {
            // The wall behind them stops it.
            self.blast(r, s.by, at, 1., 0., force(0., 0.));
            return self.omen(r, Omen::Pock, (at, 0.), yaw, 2.2, &[]);
        }
        let stun = if s.kind == Flight::Siege { 1.4 } else { 0. };
        self.blast(r, s.by, at, s.splash, s.dmg, force(s.kind.push(), stun));
        let sign = if s.kind == Flight::Sting { Omen::Nova } else { Omen::Boom };
        self.omen(r, sign, (at, 0.), yaw, s.splash, &[])
    }
}
