//! Choose and relocate the first keep on connected low ground.
use super::*;
impl Ground<'_> {
    /// The seat of the first keep, whole metres, clear of the edge and the sea.
    pub(super) fn plan_camp(&mut self) {
        if self.spec.spawn == Spawn::Center {
            return;
        }
        let reach = (self.half - 38.).max(0.);
        let edge = self.spec.spawn == Spawn::Edge;
        let mut r = Draw::new(self.spec.seed.wrapping_mul(13).wrapping_add(if edge { 97 } else { 41 }));
        for _ in 0..36 {
            let a = r.roll() * TAU;
            let share = if edge { 0.52 + 0.24 * r.roll() } else { 0.18 + (0.56 - 0.18) * r.roll() };
            let (mut dx, mut dz) = (double::cos(a), double::sin(a));
            if edge {
                let m = dx.abs().max(dz.abs());
                dx /= m;
                dz /= m
            }
            let round = |v: f64| double::floor(v * reach * share + 0.5);
            let (x, z) = (round(dx), round(dz));
            if self.inland(x, z) < 24. {
                continue;
            }
            self.camp = (x as i32, z as i32);
            return;
        }
    }
    fn open_low(&self, c: usize) -> bool {
        let low = |o: usize| self.block[o] == FREE && self.level[o] == 0;
        low(c) && self.around(c).all(low)
    }
    /// A freely chosen base may stand anywhere, so the camp marks the largest lowland instead.
    pub(super) fn snap_camp(&mut self) {
        if self.spec.spawn != Spawn::Pick {
            // A drawn place may touch a cliff or the shore. The keep then moves to the nearest level yard.
            let yard = |c: &usize| {
                (-3..=3).all(|z| {
                    (-3..=3).all(|x| {
                        self.step(*c, x, z).is_some_and(|o| self.block[o] == FREE && self.level[o] == self.level[*c])
                    })
                })
            };
            let far = |c: &usize| {
                let (x, z) = self.at(*c);
                self.away(x, z)
            };
            if !yard(&self.home())
                && let Some(c) = (0..self.block.len()).filter(yard).min_by(|a, b| far(a).total_cmp(&far(b)))
            {
                let (x, z) = self.at(c);
                self.camp = (double::floor(x) as i32, double::floor(z) as i32)
            }
            return;
        }
        let (id, size) = self.patches(|c| if self.block[c] == FREE && self.level[c] == 0 { 0 } else { -1 });
        let Some(best) = (0..size.len()).rev().max_by_key(|&p| size[p]).map(|p| p as i32) else { return };
        let now = self.home();
        if id[now] == best && self.open_low(now) {
            return;
        }
        let far = |c: usize| {
            let (x, z) = self.at(c);
            x * x + z * z
        };
        if let Some(c) =
            (0..id.len()).filter(|&c| id[c] == best && self.open_low(c)).min_by(|&a, &b| far(a).total_cmp(&far(b)))
        {
            let (x, z) = self.at(c);
            self.camp = (double::floor(x) as i32, double::floor(z) as i32)
        }
    }
}
