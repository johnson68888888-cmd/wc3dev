//! Bone fragments, thrown stone, bark and clods that roll and sink.
use super::*;
use crate::deeds::show::ink::place;

pub struct Toss {
    pub reach: f32,
    pub up: f32,
    pub size: f32,
    pub wet: f32,
}

impl Pool {
    pub(in crate::deeds::show::horde) fn bone(
        &mut self,
        p: P3,
        size: P3,
        [yaw, pitch, roll]: P3,
        gore: f32,
        id: Option<i32>,
    ) {
        let [x, y, z] = spun(size, yaw, pitch, roll);
        let seed = match id {
            Some(id) => (id % 17) as f32,
            None => (p[0].abs() * 3.7 + p[2].abs() * 1.9) % 17.,
        };
        self.push(place(p, x, y, z, [gore, seed, 0., 0.]))
    }
}
impl Kit {
    pub fn bone(&mut self, p: P3, size: P3, turned: P3, gore: f32) {
        if size[1] > 0.02 {
            self.stones[Stone::Bone as usize].bone(p, size, turned, gore, None)
        }
    }
    pub fn put(&mut self, of: Stone, p: P3, size: P3, [yaw, pitch, roll]: P3, own: f32) {
        if size[0] > 0.01 {
            let [x, y, z] = spun(size, yaw, pitch, roll);
            if matches!(of, Stone::Clod) {
                let own = sod::Piece {
                    rest: self.lay.unwrap_or([p[0], p[2]]),
                    yaw: 0.,
                    seed: (yaw.abs() * 997.) as i32,
                    heat: 0.,
                    wet: own,
                };
                return sod::put(&mut self.sods, p, [mul(x, 0.6), mul(y, 0.8), mul(z, 0.6)], own, 1.);
            }
            let [r, g, b] = self.seam;
            self.stones[of as usize].push(place(p, x, y, z, [own, r, g, b]))
        }
    }
    /// Piece `i` of the burst `k` thrown from `o`: it falls, rolls a little and sinks.
    pub fn toss(&mut self, of: Stone, o: P3, i: i32, k: i32, age: f32, toss: Toss) {
        let Toss { reach, up, size, wet } = toss;
        if age < 0. {
            return;
        }
        let way = dice(i, k) * TAU;
        let out = reach * (0.3 + 0.7 * dice(i, k + 1));
        let lift = up * (0.4 + 0.8 * dice(i, k + 2));
        let flight = 0.3 + lift.sqrt() * 0.28;
        let t = age.min(flight);
        let run = t / flight + if age > flight { ((age - flight) * 0.35).min(0.15) } else { 0. };
        let (x, z) = (o[0] + way.cos() * out * run, o[2] + way.sin() * out * run);
        let g = self.floor(x, z);
        let left = (1. - (age - flight - 1.4).max(0.) / 1.2).max(0.);
        let s = size * (0.25 + 0.75 * dice(i, k + 3).powf(2.5)) * left;
        let y = (g - s * 0.2).max(o[1] + lift * 4. * (t / flight) * (1. - t / flight) + (g - o[1]) * (t / flight));
        let turn = dice(i, k + 4) * 6. + t * 9.;
        let p = [x, y - (age - flight - 0.8).max(0.) * s * 0.4, z];
        self.lay = Some([o[0] + way.cos() * out * 0.12, o[2] + way.sin() * out * 0.12]);
        self.put(of, p, [s, s * 0.7, s * 0.85], [turn, turn * 0.6, 0.3], wet);
        self.lay = None
    }
    pub fn debris(&mut self, p: P3, r: f32, age: f32, seed: i32, wet: f32, stones: bool) {
        if !(0. ..=1.68).contains(&age) {
            return;
        }
        if stones {
            let size = r * 0.166 * (1. - ease((age - 0.65) / 0.61));
            for i in 0..self.many(27, 9) {
                self.toss(Stone::Clod, p, i, seed, age, Toss { reach: r * 1.26, up: r * 0.54, size, wet })
            }
        }
        for i in 0..self.many(22, 9) {
            let (i, k) = (i as f32, seed as f32);
            let u = age / (0.63 + 0.44 * noise(i + k));
            if u >= 1. {
                continue;
            }
            let a = i * 2.399 + k;
            let rho = r * (0.15 + noise(i + 19.) * 0.62 + 0.49 * ease(u * 2.9));
            let q = add(p, [a.sin() * rho, r * (0.058 + u * u * 0.31), a.cos() * rho]);
            let size = r * (0.195 + u * 0.79) * (0.7 + noise(k + 2. * i));
            self.dust(q, size, k + i, 0.027 + u * 0.97, [0.219, 0.159, 0.118])
        }
    }
}
