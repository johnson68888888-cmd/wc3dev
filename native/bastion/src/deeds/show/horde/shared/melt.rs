//! Torn walls of melt and the drops thrown off them.
use super::*;

use crate::deeds::show::{Curtain, ink::rod};

pub struct Jet {
    pub at: [f32; 2],
    pub age: f32,
    pub count: i32,
    pub high: f32,
    pub seed: i32,
}
impl Storm {
    /// A torn wall of melt. `run` delays its far end.
    pub fn wall(&mut self, of: Melt, c: Curtain, run: f32) {
        let list = &mut self.walls[of as usize];
        if c.rolling(run) && list.len() < 24 {
            list.push(c.row(run))
        }
    }
    /// Gobs of melt off a jet: they rise with it, hang, and rain back.
    pub fn gobs(&mut self, x: f32, z: f32, a: f32, n: i32, high: f32, k: i32) {
        let jet = Jet { at: [x, z], age: a, count: n, high, seed: k };
        self.rain(jet, self.gobs.len(), |s, row| s.gobs.push(row))
    }
    pub(in crate::deeds::show) fn rain(&mut self, jet: Jet, mut occupied: usize, emit: impl Fn(&mut Self, [f32; 16])) {
        let Jet { at: [x, z], age: a, count: n, high, seed: k } = jet;
        if a <= 0. {
            return;
        }
        // Up fast, a breath at the top, and down.
        let up = a.min(0.36);
        let hold = (a - up).min(0.2);
        let t = up * 1.25 + hold * 0.12 + (a - up - hold) * 1.2;
        for i in 0..n {
            let j = i + k * 23;
            let (d, c) = (i as f32 * 2.4 + k as f32).sin_cos();
            let lift = (2. * PULL * high).sqrt() * (0.5 + 0.55 * dice(j, 121));
            if t > 2. * lift / PULL || occupied >= 160 {
                continue;
            }
            let out = (0.6 + 2.6 * dice(j, 122)) * (0.5 + high * 0.1);
            let (wx, wz) = (x + c * out * t, z + d * out * t);
            let y = self.floor(wx, wz) + lift * t - 0.5 * PULL * t * t;
            let v = [c * out, lift - PULL * t, d * out];
            let speed = dot(v, v).sqrt();
            let size = (0.13 + 0.42 * dice(j, 123).powi(3)) * (1. - 0.3 * t);
            if size < 0.02 {
                continue;
            }
            let long = 1. + (speed * 0.11).min(1.6);
            let heat = [1. - t * 0.8, 0., 0., 0.];
            occupied += 1;
            emit(self, rod([wx, y, wz], unit(v), size / long.sqrt(), size * long, heat))
        }
    }
}
