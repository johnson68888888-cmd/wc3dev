//! Choose the force needed for the next sortie from the supply line and recent encounters.
use super::*;
impl Force<'_> {
    fn watched(&self, target: P) -> bool {
        let v = self.v;
        let d = math::sqrt(v.home.dist2(target));
        let n = math::ceil(d / v.r.region.vision.cell as f32) as usize;
        (1..=n).all(|i| {
            let t = i as f32 / n as f32;
            v.g.s.visible(v.home.offset((target.0 - v.home.0) * t, (target.1 - v.home.1) * t))
        })
    }
    pub(super) fn muster(&self, repulsed: bool, target: P, exposed: bool) -> usize {
        let v = self.v;
        if let Some(goals) = v.goals()
            && v.full()
        {
            let share = goals.population as f32 * v.r.deputy.push;
            return math::ceil(share * v.men.len() as f32 / v.pop.0.max(1) as f32) as usize;
        }
        let m = v.plan;
        if let Some(c) = v.charge()
            && m.task == Task::Guard
            && v.danger.is_none()
            && v.t.saturating_sub(m.issued) < c.window * HZ
        {
            return c.guards;
        }
        // A repelled attack is a chance to cross the plain before reinforcements arrive.
        if let Some(e) = v.campaign() {
            let at = v.doctrine();
            let count = self.pool.len();
            let min = e.launch[at];
            if m.task == Task::Guard && v.danger.is_none() && v.t < m.issued + e.counter * HZ && count >= e.escort[at] {
                return e.escort[at];
            }
            if !v.mobilize() {
                return if v.pop.1 - v.pop.0 < 3 { min.min(count.max(e.escort[at])) } else { min };
            }
        }
        // An advanced keep repairs faster than a trickle of recruits can damage it.
        // Stage the next force at home until it can arrive together, with artillery.
        if v.mobilize() {
            return self.relief_column(exposed, target);
        }
        self.field_army(repulsed)
    }
    fn relief_column(&self, exposed: bool, target: P) -> usize {
        let v = self.v;
        let m = v.plan;
        let war = &v.r.siege.muster;
        // Don't regroup a vanguard still bombarding the keep. When the keep is visible
        // but the previous column is gone, reinforce a watched route with one battery.
        // Across fog keep the full train, but don't wait for the largest roster to fill.
        let breach = v.t >= war.rotation.after * HZ && exposed && v.relief();
        let size = v.relief_force();
        let (wait, guns, ready) = if breach && self.watched(target) {
            (war.relay_seconds, v.r.siege.battery, size)
        } else if breach && size > war.rotation.guards {
            (war.attack.delay, war.mortars, war.rotation.guards)
        } else {
            (war.prepare, war.mortars, size)
        };
        if v.t >= war.breakout * HZ && v.t >= m.rally + HZ * wait {
            if v.t >= m.rally + HZ * war.max_wait {
                return war.sortie;
            }
            if self.pool.len() >= ready && self.pool.iter().filter(|u| u.k == UnitKind::MORTAR).count() >= guns {
                return ready;
            }
        }
        let support = v.count(Building::HOUSE) * war.levy + war.army_min;
        let required = if v.t >= m.rally + HZ * war.regroup && self.pool.len() > war.sortie {
            war.sortie
        } else {
            war.force[v.doctrine()].min(support)
        };
        if v.pop.1 - v.pop.0 < 3 { required.min(self.pool.len().max(war.army_min)) } else { required }
    }
    fn field_army(&self, repulsed: bool) -> usize {
        let v = self.v;
        let m = v.plan;
        let required = if v.large_muster() {
            [110, 120, 158][v.doctrine()]
        } else if v.prolonged() {
            [88, 106, 123][v.doctrine()]
        } else if repulsed && v.owner.tech.level(Building::HOUSE) > 0 {
            [68, 78, 84][v.doctrine()]
        } else if repulsed {
            [56, 67, 75][v.doctrine()]
        } else {
            match v.pace.level {
                1 => 20,
                2 => 22,
                3 => [32, 40, 46][v.doctrine()],
                4 => 35,
                _ => 33,
            }
        };
        let room = v.pop.1 - v.pop.0;
        let impatient = v.t > HZ * 750 && v.t > m.rally + HZ * 420;
        if v.prolonged() && room >= 3 {
            // A sortie every seven minutes can send new squads straight into a
            // waiting garrison. Counter after repelling a raid with the light
            // reserve, but keep a newly raised siege train together.
            let age = v.t.saturating_sub(m.rally);
            let (delay, floor) = v.r.siege.regroup[v.doctrine()];
            let regrouped = age >= delay * HZ && self.pool.len() >= floor;
            let counter = age > v.r.siege.counter * HZ && v.hurt && v.danger.is_none() && self.pool.len() >= floor;
            if regrouped || counter {
                return floor;
            }
        }
        let full = (room < 3 || impatient && !v.prolonged()) && v.t >= HZ * 420;
        if full { required.min(self.pool.len().max(12)) } else { required }
    }
}
