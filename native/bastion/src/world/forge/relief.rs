//! Plateaus on the grid: a gentle warp of their outlines, cleaned of thin ridges and slits, then cliffs.
use super::{noise::Noise, shapes::Mesa, *};
use crate::math::double;
const WARP: f64 = 2.1;
/// Every cell with a set one within `r` cells, square. Beyond the border nothing is set.
fn grow(mask: &mut Vec<bool>, n: usize, r: usize) {
    for stride in [1, n] {
        let old = std::mem::replace(mask, vec![false; n * n]);
        for line in 0..n {
            let start = if stride == 1 { line * n } else { line };
            let mut until = 0;
            for i in 0..n + r {
                if i < n && old[start + i * stride] {
                    until = i + 1
                }
                // The last set cell up to i reaches i - r from either side.
                if i >= r {
                    mask[start + (i - r) * stride] = until > 0 && until + 2 * r > i
                }
            }
        }
    }
}
fn shrink(mask: &mut Vec<bool>, n: usize, r: usize) {
    mask.iter_mut().for_each(|v| *v = !*v);
    grow(mask, n, r);
    mask.iter_mut().for_each(|v| *v = !*v);
}
fn open(mask: &mut Vec<bool>, n: usize, r: usize) {
    shrink(mask, n, r);
    grow(mask, n, r)
}
impl Ground<'_> {
    /// Ground that stays low: the border road of the waves, the beach, and the camp's own yard.
    fn low_ground(&self) -> Vec<bool> {
        let pad = self.margin();
        let half = self.half;
        let away = self.away(0., 0.);
        let citadel = self.spec.relief == Relief::Citadel;
        let clear =
            self.spec.spawn != Spawn::Pick && (!citadel || self.spec.spawn != Spawn::Center && away > half * 0.25);
        let yard = if citadel { 16. } else { double::floor(half * 0.34 + 0.5).clamp(18., 28.) };
        (0..self.block.len())
            .map(|c| {
                let (x, z) = self.at(c);
                x.abs().max(z.abs()) > half - pad || self.inland_cell(c) < pad || clear && self.away(x, z) < yard
            })
            .collect()
    }
    fn paint(&mut self, m: &Mesa, low: &[bool], warp: &[f64], pad: f64) {
        let span = |c: f64, r: f64| {
            let from = double::floor(self.half + c - r - pad).max(0.) as usize;
            from..(double::ceil(self.half + c + r + pad) as usize).min(self.n)
        };
        for z in span(m.cz, m.rz) {
            for x in span(m.cx, m.rx) {
                let c = z * self.n + x;
                let (px, pz) = self.at(c);
                if self.level[c] < m.level && !low[c] && m.rim(px, pz) + warp[c] <= 0. {
                    self.level[c] = m.level
                }
            }
        }
    }
    pub(super) fn raise(&mut self) {
        if self.spec.relief == Relief::Flat {
            return;
        }
        let n = self.n;
        let small = n <= 144;
        let low = self.low_ground();
        let mut r = Draw::new(self.spec.seed.wrapping_add(0x9b31));
        let patch = (r.roll() * 512., r.roll() * 512.);
        let mut warp = Noise::new().sheet(n, patch, 2., 0.024, 2);
        warp.iter_mut().for_each(|v| *v *= if small { WARP * 0.75 } else { WARP });
        let pad = warp.iter().fold(0., |a: f64, v| a.max(-v));
        for m in self.mesas() {
            self.paint(&m, &low, &warp, pad)
        }
        let width = if small { 3 } else { 4 };
        let close = if small { 2 } else { 3 };
        let mut high: Vec<bool> = self.level.iter().map(|&v| v > 0).collect();
        grow(&mut high, n, close);
        high.iter_mut().zip(&low).for_each(|(v, low)| *v &= !low);
        shrink(&mut high, n, close);
        open(&mut high, n, width);
        let mut inner = high.clone();
        shrink(&mut inner, n, if small { 6 } else { 8 });
        let mut top: Vec<bool> = self.level.iter().zip(&inner).map(|(&v, &inside)| v == 2 && inside).collect();
        open(&mut top, n, width - 1);
        for c in 0..n * n {
            self.level[c] = if low[c] {
                0
            } else if top[c] {
                2
            } else {
                high[c].into()
            }
        }
        self.vote();
        for _ in 0..2 {
            if !self.merge(if small { 100 } else { 140 }) {
                break;
            }
        }
        self.level.iter_mut().zip(low).for_each(|(v, low)| *v *= u8::from(!low))
    }
    /// Each cell takes the commonest level around it and keeps its own in a tie.
    fn vote(&mut self) {
        self.level = (0..self.level.len())
            .map(|c| {
                let mut count = [0; 3];
                count[self.level[c] as usize] = 1;
                self.around(c).for_each(|o| count[self.level[o] as usize] += 1);
                (0..3).fold(self.level[c], |best, k| if count[k as usize] > count[best as usize] { k } else { best })
            })
            .collect()
    }
    /// Small patches take the level they border most.
    fn merge(&mut self, least: usize) -> bool {
        let (id, size) = self.patches(|c| self.level[c].into());
        let mut votes = vec![[0; 3]; size.len()];
        for c in 0..id.len() {
            for o in self.beside(c) {
                if id[o] != id[c] {
                    votes[id[c] as usize][self.level[o] as usize] += 1
                }
            }
        }
        let mut changed = false;
        for (c, &p) in id.iter().enumerate() {
            let v = votes[p as usize];
            let to = (0..3).rev().max_by_key(|&k| v[k]).unwrap();
            if size[p as usize] < least && v[to] > 0 {
                self.level[c] = to as u8;
                changed = true
            }
        }
        changed
    }
    pub(super) fn cliffs(&mut self) {
        for c in 0..self.block.len() {
            if self.block[c] == WATER {
                continue;
            }
            self.height[c] = (f64::from(self.level[c]) * STEP) as f32;
            let over = self.level[c] > 0 && self.around(c).any(|o| self.level[o] < self.level[c]);
            self.block[c] = if over { CLIFF } else { FREE }
        }
    }
    /// Lowers every plateau the camp cannot walk to by one level.
    pub(super) fn lower_stranded(&mut self) -> bool {
        let (walk, _) = self.patches(|c| if self.block[c] == FREE { 0 } else { -1 });
        let home = walk[self.home()];
        let (id, size) = self.patches(|c| if self.block[c] == WATER { -1 } else { self.level[c].into() });
        let mut reached = vec![false; size.len()];
        for (c, &p) in id.iter().enumerate() {
            if p >= 0 && walk[c] == home {
                reached[p as usize] = true
            }
        }
        let mut lowered = false;
        for (c, &p) in id.iter().enumerate() {
            if p >= 0 && !reached[p as usize] && self.level[c] > 0 {
                self.level[c] -= 1;
                lowered = true
            }
        }
        lowered
    }
}
