//! Opt-in materials and a matched set for the hero drill. The campaign has no route to this grant.
use super::*;
impl Kit {
    pub fn practice(&mut self, r: &Rules, k: usize, p: P, t: u32) {
        let d = &r.stores;
        let level = d.loot.lv_max;
        self.sample = true;
        for c in &d.upgrade.cost {
            self.grant(c)
        }
        self.mats[1] += d.reroll[1] * 5;
        self.mats[2] += d.promote[BLUE] + d.promote[PURPLE];
        for n in &mut self.mats[3..] {
            *n += 2
        }
        let piece = &d.sets[k].pieces;
        for (i, a) in piece.iter().enumerate() {
            let mut g = self.workshop.roll_item(r, k, a.base, PURPLE, level);
            g.set = Some((k, i));
            self.put(d, g, p.along((i as f32 - 1.) * 1.07, 3.8), t, false)
        }
        for (i, slot) in [5, 3, 4].into_iter().enumerate() {
            let b: Vec<_> = d.kinds[k].bases.iter().copied().filter(|j| d.bases[*j].slot == slot).collect();
            let key = self.workshop.pick(&b);
            let g = self.workshop.roll_item(r, k, key, if i == 0 { BLUE } else { PURPLE }, level);
            self.put(d, g, p.along(2.1 + i as f32 * 1.07, d.loot.area_r * 0.85), t, false)
        }
        self.offer(d, k, level, p);
        self.touch();
    }
}
