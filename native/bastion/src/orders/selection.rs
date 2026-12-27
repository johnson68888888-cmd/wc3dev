use super::*;
impl Sim {
    pub fn focus(&mut self, id: u32) {
        self.s.tactics.inspect = 0;
        self.s.selected = id;
        for u in &mut self.s.units {
            u.selected = false
        }
    }
    pub(super) fn select(&mut self, r: &Rules, a: P, b: P, add: bool) {
        let click = a.dist2(b) < 0.49;
        if !add {
            self.focus(0)
        }
        self.s.tactics.inspect = 0;
        self.s.selected = 0;
        let mut best = 1.7;
        let mut index = None;
        let control = self.s.controlled();
        for (i, u) in self.s.units.iter_mut().enumerate() {
            if !u.seat.in_set(control) || !u.alive() {
                continue;
            }
            if click {
                if u.pos.dist2(a) < best {
                    best = u.pos.dist2(a);
                    index = Some(i)
                }
            } else if u.pos.0 >= a.0.min(b.0)
                && u.pos.0 <= a.0.max(b.0)
                && u.pos.1 >= a.1.min(b.1)
                && u.pos.1 <= a.1.max(b.1)
            {
                u.selected = true
            }
        }
        if let Some(i) = index {
            self.s.units[i].selected = !add || !self.s.units[i].selected;
            return;
        }
        if click {
            for site in &self.s.sites {
                if site.seat != self.s.acting {
                    continue;
                }
                let (w, h) = r.buildings[site.k].dims(site.vertical);
                if (site.p.0 - a.0).abs() <= w as f32 * 0.5 + 0.32 && (site.p.1 - a.1).abs() <= h as f32 * 0.5 + 0.32 {
                    self.focus(site.id);
                    return;
                }
            }
        }
    }
}
