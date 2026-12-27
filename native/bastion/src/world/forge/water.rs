//! A sea along one drawn side, or lakes on low ground, with beds that sink away from the shore.
use super::{noise::Noise, *};
const LAKE_CLEAR: f64 = 36.;
const DEEPEST: f64 = 1.8;
impl Ground<'_> {
    pub(super) fn plan_sea(&mut self) {
        if self.spec.water != Water::Sea {
            return;
        }
        let mut r = Draw::new(self.spec.seed.wrapping_add(0x5ea));
        let side = r.pick(4);
        self.side = Some(side);
        self.tide = r.roll() * 512.;
        let noise = Noise::new();
        let (dx, dz) = DIRS[side];
        self.shore = (0..self.n)
            .map(|i| {
                let x = i as f64 - self.half + 0.5;
                self.coast(&noise, if dx != 0 { -x * f64::from(dx) } else { x * f64::from(dz) })
            })
            .collect()
    }
    fn coast(&self, noise: &Noise, along: f64) -> f64 {
        self.half - 0.11 * self.n as f64 + 5. * noise.layers(along * 0.035 + self.tide, 5., 0., 2)
    }
    /// Metres from the shore, below 0 in the sea.
    pub(super) fn inland(&self, x: f64, z: f64) -> f64 {
        let Some(side) = self.side else { return f64::INFINITY };
        let (dx, dz) = (f64::from(DIRS[side].0), f64::from(DIRS[side].1));
        self.coast(&Noise::new(), x * dz - z * dx) - (x * dx + z * dz)
    }
    pub(super) fn inland_cell(&self, c: usize) -> f64 {
        let Some(side) = self.side else { return f64::INFINITY };
        let (dx, dz) = DIRS[side];
        let (x, z) = self.at(c);
        self.shore[if dx != 0 { c / self.n } else { c % self.n }] - (x * f64::from(dx) + z * f64::from(dz))
    }
    pub(super) fn flood(&mut self) {
        for c in 0..self.block.len() {
            if self.inland_cell(c) < 0. {
                self.block[c] = WATER
            }
        }
        if self.spec.water == Water::Lakes {
            self.lakes()
        }
        self.beds()
    }
    fn lakes(&mut self) {
        let mut r = Draw::new(self.spec.seed.wrapping_add(0x1a4e));
        let patch = (r.roll() * 512., r.roll() * 512.);
        let f = Noise::new().sheet(self.n, patch, 9., 0.03, 3);
        let edge = self.half - LAKE_CLEAR / 4.;
        for (c, &wet) in f.iter().enumerate() {
            let (x, z) = self.at(c);
            if wet > 0.26
                && self.away(x, z) >= LAKE_CLEAR
                && x.abs().max(z.abs()) <= edge
                && self.level[c] == 0
                && self.around(c).all(|o| self.level[o] == 0)
            {
                self.block[c] = WATER
            }
        }
        let (id, size) = self.patches(|c| if self.block[c] == WATER { 0 } else { -1 });
        for (c, &p) in id.iter().enumerate() {
            if p >= 0 && size[p as usize] < 30 {
                self.block[c] = FREE
            }
        }
    }
    fn beds(&mut self) {
        let mut dry: Vec<bool> = self.block.iter().map(|&b| b != WATER).collect();
        let mut front: Vec<usize> =
            (0..dry.len()).filter(|&c| !dry[c] && self.beside(c).any(|o| self.block[o] != WATER)).collect();
        let mut depth = 0.;
        while !front.is_empty() {
            depth += 0.45;
            let mut next = Vec::new();
            for c in front {
                if !dry[c] {
                    dry[c] = true;
                    self.height[c] = -f64::min(DEEPEST, depth) as f32;
                    next.extend(self.beside(c).filter(|&o| !dry[o]))
                }
            }
            front = next
        }
        for (h, dry) in self.height.iter_mut().zip(dry) {
            if !dry {
                *h = -DEEPEST as f32
            }
        }
    }
}
