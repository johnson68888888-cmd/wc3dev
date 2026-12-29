//! Stage a column, give its escort a field of fire and keep the siege battery on its target.
use super::*;
impl Force<'_> {
    pub(super) fn advance(&self, p: &mut Proposals) -> bool {
        let v = self.v;
        let m = v.plan;
        let Some(target) = v.objective() else { return false };
        let n = self.pool.len();
        let close = self.pool.iter().filter(|u| u.pos.dist2(target.p) < math::square(v.r.siege.near)).count();
        let defenders = v.foes.iter().filter(|u| !u.asleep && u.camp == 0 && u.pos.dist2(target.p) < 25. * 25.).count();
        let pressing = m.task == Task::Advance
            && m.point.dist2(target.p) < 30. * 30.
            && (close >= 14 || v.t < m.issued + HZ * 40 && v.t < m.rally + HZ * 100);
        let repulsed = v.offensives() > 0 && v.pace.level >= 3;
        let muster = self.muster(repulsed, target.p, close == 0 && target.base && target.seen == v.t);
        if n < if pressing || m.task == Task::Regroup { 14 } else { muster }
            || !pressing && defenders * 3 > n * 4 && n < 35
        {
            return false;
        }
        let reserve = if v.hurt {
            (n / 4).clamp(4, 14)
        } else if v.wave() {
            4
        } else {
            2
        };
        let flank = v.mobilize() && v.goals().is_none() && v.t >= v.r.siege.muster.flank_after * HZ;
        let forward =
            repulsed && target.p.dist2(v.home) > if flank { math::square(v.r.siege.reach) } else { 74. * 74. };
        let units = self
            .pool
            .iter()
            .skip(reserve)
            .filter(|u| !pressing || u.pos.dist2(v.home) > 24. * 24. || n >= muster)
            .map(|u| u.id)
            .collect::<Vec<_>>();
        if units.len() < 6 {
            return false;
        }
        let grouped = self.pool.iter().skip(reserve).filter(|u| u.pos.dist2(m.point) < 20. * 20.).count();
        if !pressing && m.task != Task::Regroup {
            self.gather(p, target.p, units, forward);
            return true;
        }
        if !pressing && grouped * 3 < units.len() * 2 && v.t < m.rally + HZ * if forward { 55 } else { 20 } {
            return true;
        }

        self.breach(p, target, reserve, units, close, defenders);
        true
    }
    // A breach can open and close during the normal march interval. When a visible
    // keep is already in reach, don't leave the entire battery firing at houses until
    // the escort receives its next movement order.
    pub(super) fn concentrate(&self, p: &mut Proposals) {
        let v = self.v;
        if v.t >= v.plan.army_due
            || !v.pvp()
            || v.pace.level < 3
            || v.offensives() < v.r.siege.push
            || !matches!(v.plan.task, Task::Advance | Task::Regroup)
        {
            return;
        }
        let Some(fort) = v.plan.intel.iter().find(|b| b.base && b.seen == v.t && b.p.dist2(v.plan.point) < 55. * 55.)
        else {
            return;
        };
        let Some(site) = v.g.s.sites.iter().find(|b| b.id == fort.id) else { return };
        let mut shots = Vec::new();
        let mut screen = 0;
        let mut cannons = 0;
        for u in &self.pool {
            if u.pos.dist2(fort.p) > math::square(v.r.siege.near) {
                continue;
            }
            screen += 1;
            let piece = u.k == UnitKind::MORTAR;
            if !piece && u.k != UnitKind::SNIPER {
                continue;
            }
            let range = v.g.stats(v.r, u).range;
            if u.pos.dist2(site.edge(v.r, u.pos)) <= math::square(range) {
                shots.push(u.id);
                cannons += usize::from(piece);
            }
        }
        if screen >= v.r.siege.screen && (cannons >= v.r.siege.battery || shots.len() >= v.r.siege.rifles) {
            p.offer(130, Order::Attack { units: shots, id: fort.id, queued: false });
        }
    }
    fn gather(&self, p: &mut Proposals, target: P, units: Vec<u32>, forward: bool) {
        let v = self.v;
        // Change the line of attack after failed sorties. The heading only uses remembered
        // positions, never an undiscovered entrance or a hidden enemy.
        let attempts = v.offensives();
        let flank = if attempts < 2 { 0. } else { [0., 0.70, -0.70, 1.15, -1.15][attempts as usize % 5] };
        let gather = if forward {
            target.along(target.aim(v.home) + flank, v.charge().map_or(39., |a| a.staging))
        } else {
            v.home.along(v.home.aim(target), 9.)
        };
        let gather = if v.g.s.inside(gather) { gather } else { v.home.along(v.home.aim(target), 9.) };

        let gather = if v.g.s.visible(gather) {
            v.g.field.opening_if(gather, |q| v.g.s.inside(q) && v.g.s.visible(q)).unwrap_or(v.home.offset(0., 4.))
        } else {
            gather
        };
        let fast = v.mobilize() && v.goals().is_none() && v.t >= v.r.siege.muster.flank_after * HZ;
        // Approach around the edge of the town when it is safe. Ordinary assault
        // would stop the column at the first house on the supply route.
        let screened = fast
            && v.foes.iter().all(|u| u.asleep || u.camp != 0 || u.pos.dist2(gather) > math::square(v.r.siege.near));
        let approach =
            if forward && (!screened || v.charge().is_some_and(|a| a.route)) { Intent::Assault } else { Intent::Move };
        p.with(108, movement(units, gather, approach), Success::Mission(Task::Regroup, gather, HZ * 3));
    }
    fn breach(
        &self,
        p: &mut Proposals,
        target: &Intel,
        reserve: usize,
        units: Vec<u32>,
        close: usize,
        defenders: usize,
    ) {
        let v = self.v;
        let attempts = v.offensives();
        // After repeated assaults, cover the mortars while they reach firing range.
        // A remembered keep is a waypoint only. Focus fire still requires direct sight.
        let push = attempts >= v.r.siege.push && close >= v.r.siege.vanguard;
        let duel = attempts >= 3 && target.seen == v.t && close >= v.r.siege.screen && defenders >= 5;
        let war = &v.r.siege.muster;
        let column = target.base
            && v.mobilize()
            && v.goals().is_none()
            && v.t >= war.breach_after * HZ
            && close >= war.breach_force;
        if column && target.seen == v.t && v.charge().is_some_and(|a| close >= a.volley) {
            p.with(
                127,
                Order::Attack { units, id: target.id, queued: false },
                Success::Mission(Task::Advance, target.p, HZ * 3),
            );
            return;
        }
        if column {
            self.storm(p, target, reserve);
        } else if target.base && v.pace.level >= 3 && (push || duel) {
            self.bombard(p, target, reserve, push);
        }
        let focus = self.focus(target, close, defenders);
        let order = if focus {
            Order::Attack { units, id: target.id, queued: false }
        } else {
            movement(units, target.p, Intent::Assault)
        };
        p.with(105, order, Success::Mission(Task::Advance, target.p, HZ * if close >= 8 { 3 } else { 8 }));
    }

    fn focus(&self, target: &Intel, close: usize, defenders: usize) -> bool {
        let v = self.v;
        let attempts = v.offensives();
        // Once the first rush fails, let the screen fight enemy troops while the long
        // guns breach the keep. A focus order suppresses return fire, even out of range.
        // A deep column must keep firing at reinforcements while the battery
        // moves into range. A small detachment can focus together before repairs land.
        let siege = attempts >= v.r.siege.push
            && v.pace.level >= 3
            && close >= 14
            && self.pool.len() >= 68
            && defenders < self.pool.len();
        let clear = if siege {
            defenders == 0
        } else if attempts >= 3 {
            close >= defenders * 3 + 6
        } else {
            close >= defenders + 9
        };
        target.seen == v.t
            && v.pace.level >= 2
            && ((target.base && close >= 14 && clear)
                || (!target.base && target.armed && close >= 8 && close > defenders))
    }
}
