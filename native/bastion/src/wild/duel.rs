//! A drill isolates one genuine opponent. The arena has no wave clock or separate damage table.
use super::*;
impl Sim {
    pub fn encounter(&mut self, r: &Rules, k: UnitKind, kind: Aspect) {
        self.trial(r, k);
        let Some(foe) = r.units.iter().position(|d| d.wild == kind && !d.contract) else { return };
        if !is_hero(k) || !kind.active() {
            return;
        }
        self.s.units.truncate(1);
        self.s.matchup = kind;
        let home = P(0., 12.);
        self.s.waves[0].next = 90_000_000;
        for a in &mut self.s.trees {
            if a.p.dist2(home) < 25. * 25. {
                a.stock = 0
            }
        }
        for j in 0..12 {
            let line = j / 4;
            let x = (j % 4) as f32 - 1.5;
            let p = home.offset(x * 1.47, 1.72 - line as f32 * 1.6);
            self.s.spawn(r, self.s.acting, [UnitKind::GUARD, UnitKind::RANGER, UnitKind::SNIPER][line], p, false)
        }
        self.s.spawn(r, self.s.guards(), UnitKind::at(foe), home.offset(0., 10.2), false);
        let u = self.s.units.last_mut().unwrap();
        u.yaw = std::f32::consts::PI;
        self.near.rebuild(&self.s.units);
        self.field.rebuild(&self.s, r);
        self.changed = false;
    }
}
