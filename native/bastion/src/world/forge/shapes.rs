//! Chamfered plateaus of the three highland plans, fitted to the map's size, its sea and the camp.
use super::*;
use crate::math::double;
pub struct Mesa {
    pub cx: f64,
    pub cz: f64,
    pub rx: f64,
    pub rz: f64,
    chamfer: f64,
    pub level: u8,
}
const QUARTERS: [(f64, f64); 4] = [(-1., -1.), (1., -1.), (1., 1.), (-1., 1.)];
impl Mesa {
    /// Signed distance to the rim, below 0 inside.
    pub fn rim(&self, x: f64, z: f64) -> f64 {
        let (dx, dz) = ((x - self.cx).abs(), (z - self.cz).abs());
        let slant = (dx + dz - (self.rx + self.rz - self.chamfer)) * std::f64::consts::FRAC_1_SQRT_2;
        (dx - self.rx).max(dz - self.rz).max(slant)
    }
}
struct Plan<'a, 'b> {
    g: &'a Ground<'b>,
    r: Draw,
    out: Vec<Mesa>,
}
impl Ground<'_> {
    /// The flat corridor along the border and the coast.
    pub(super) fn margin(&self) -> f64 {
        if self.n <= 144 { 12. } else { 15. }
    }
    pub(super) fn mesas(&self) -> Vec<Mesa> {
        let r = Draw::new(self.spec.seed.wrapping_add(0x4e11));
        let mut plan = Plan { g: self, r, out: vec![] };
        match self.spec.relief {
            Relief::Citadel => plan.citadel(),
            Relief::Ridge => plan.ridge(),
            _ => plan.highland(),
        }
        plan.out
    }
}
impl Plan<'_, '_> {
    fn spread(&mut self, metres: f64) -> f64 {
        (self.r.roll() - 0.5) * self.g.half * metres
    }
    /// Away from the sea.
    fn shift(&self, share: f64) -> (f64, f64) {
        self.g.side.map_or((0., 0.), |s| {
            (-f64::from(DIRS[s].0) * self.g.half * share, -f64::from(DIRS[s].1) * self.g.half * share)
        })
    }
    fn fit(&self, cx: f64, cz: f64, rx: f64, rz: f64) -> Option<(f64, f64)> {
        let pad = self.g.margin();
        let (lx, lz) = (self.g.half - pad - rx, self.g.half - pad - rz);
        if lx < 0. || lz < 0. {
            return None;
        }
        let (x, z) = (cx.clamp(-lx, lx), cz.clamp(-lz, lz));
        let Some(side) = self.g.side else { return Some((x, z)) };
        let (dx, dz) = (f64::from(DIRS[side].0), f64::from(DIRS[side].1));
        let need = if dx != 0. { rx } else { rz } + pad;
        let now = self.g.inland(x, z);
        if now >= need {
            return Some((x, z));
        }
        let (x, z) = (x - dx * (need - now), z - dz * (need - now));
        if x.abs() > lx + 2. || z.abs() > lz + 2. {
            return None;
        }
        let (x, z) = (x.clamp(-lx, lx), z.clamp(-lz, lz));
        (self.g.inland(x, z) >= need - 3.).then_some((x, z))
    }
    fn add(&mut self, (cx, cz): (f64, f64), (rx, rz): (f64, f64), level: u8, cut: f64) -> Option<usize> {
        let (cx, cz) = self.fit(cx, cz, rx, rz)?;
        let chamfer = double::floor(rx.min(rz) * cut + 0.5).max(3.);
        self.out.push(Mesa { cx, cz, rx, rz, chamfer, level });
        Some(self.out.len() - 1)
    }
    fn highland(&mut self) {
        let half = self.g.half;
        let (ix, iz) = self.shift(0.08);
        let parity = usize::from(self.r.roll() >= 0.5);
        let extra = if self.g.n >= 320 { self.r.pick(4) } else { 9 };
        for (q, (sx, sz)) in QUARTERS.into_iter().enumerate() {
            let rx = half * 0.225 * (0.94 + self.r.roll() * 0.16);
            let rz = half * 0.225 * (0.94 + self.r.roll() * 0.16);
            let (jx, jz) = (self.spread(0.07), self.spread(0.07));
            let at = (sx * half * 0.49 + jx + ix, sz * half * 0.49 + jz + iz);
            let host = self.add(at, (rx, rz), 1, 0.27);
            if let Some(h) = host.filter(|_| q % 2 == parity || q == extra) {
                let m = &self.out[h];
                let top = (m.cx + sx * m.rx * 0.06, m.cz + sz * m.rz * 0.06);
                self.add(top, (rx * 0.54, rz * 0.54), 2, 0.25);
            }
        }
        if self.g.n < 192 {
            return;
        }
        // Watch hills beside the valley roads.
        let (far, size) = (half * 0.67, half * 0.095);
        for (k, (dx, dz)) in DIRS.into_iter().enumerate() {
            if Some(k) == self.g.side {
                continue;
            }
            let lat = self.spread(0.05);
            let (dx, dz) = (f64::from(dx), f64::from(dz));
            let at = (dx * far - dz * lat + ix, dz * far + dx * lat + iz);
            if self.g.inland(at.0, at.1) < size + self.g.margin() {
                continue;
            }
            let rx = size * (0.92 + self.r.roll() * 0.16);
            let rz = size * (0.92 + self.r.roll() * 0.16);
            self.add(at, (rx, rz), 1, 0.3);
        }
    }
    fn citadel(&mut self) {
        let half = self.g.half;
        let fixed = self.g.spec.spawn == Spawn::Center;
        let shift = self.shift(if fixed { 0. } else { 0.08 });
        let at = if self.g.side.is_some() {
            shift
        } else if fixed {
            (0., 0.)
        } else {
            (self.spread(0.06), self.spread(0.06))
        };
        let rx = half * (0.34 + self.r.roll() * 0.03);
        let rz = half * (0.34 + self.r.roll() * 0.03);
        if let Some(h) = self.add(at, (rx, rz), 1, 0.26) {
            let (cx, cz) = (self.out[h].cx, self.out[h].cz);
            let ox = if fixed { 0. } else { (self.r.roll() - 0.5) * rx * 0.1 };
            let oz = if fixed { 0. } else { (self.r.roll() - 0.5) * rz * 0.1 };
            self.add((cx + ox, cz + oz), (rx * 0.5, rz * 0.5), 2, 0.25);
        }
        for (sx, sz) in QUARTERS {
            let x = sx * half * 0.69 + self.spread(0.05);
            let z = sz * half * 0.69 + self.spread(0.05);
            let size = half * 0.115;
            if self.g.inland(x, z) < size + self.g.margin() {
                continue;
            }
            let rx = size * (0.94 + self.r.roll() * 0.14);
            let rz = size * (0.94 + self.r.roll() * 0.14);
            self.add((x, z), (rx, rz), 1, 0.3);
        }
    }
    fn ridge(&mut self) {
        let half = self.g.half;
        let flat = self.g.side.map(|s| DIRS[s].0 != 0).unwrap_or_else(|| self.r.roll() < 0.5);
        let (ix, iz) = self.shift(0.07);
        let parity = usize::from(self.r.roll() >= 0.5);
        for (row, across) in [-1., 1.].into_iter().enumerate() {
            let stagger = self.spread(0.06);
            for (col, sign) in [-1., 1.].into_iter().enumerate() {
                let along = sign * half * 0.41 + stagger;
                let perp = across * half * 0.48 + self.spread(0.04);
                let rp = half * 0.245 * (0.94 + self.r.roll() * 0.12);
                let ra = half * 0.24 * (0.94 + self.r.roll() * 0.12);
                let at = if flat { (along + ix, perp + iz) } else { (perp + ix, along + iz) };
                let size = if flat { (ra, rp) } else { (rp, ra) };
                let Some(h) = self.add(at, size, 1, 0.24) else { continue };
                if usize::from(row != col) == parity || (self.g.n >= 320 && row * 2 + col == 1) {
                    let back = across * rp * 0.12;
                    let m = &self.out[h];
                    let top = if flat { (m.cx, m.cz + back) } else { (m.cx + back, m.cz) };
                    self.add(top, (size.0 * 0.52, size.1 * 0.52), 2, 0.24);
                }
            }
        }
    }
}
