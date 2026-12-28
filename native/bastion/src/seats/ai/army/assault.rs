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
        let muster = self.muster(repulsed);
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
        let forward = repulsed && target.p.dist2(v.home) > 74. * 74.;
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
    fn muster(&self, repulsed: bool) -> usize {
        let v = self.v;
        let m = v.plan;
        // An advanced keep repairs faster than a trickle of recruits can damage it.
        // Stage the next force at home until it can arrive together, with artillery.
        if v.mobilize() {
            let war = &v.r.siege.muster;
            // After prolonged fighting the roster may never fill. Once mobile artillery has
            // an escort, let it take the field. A reserve column can relieve it later.
            if v.t >= war.breakout * HZ && v.t >= m.rally + HZ * war.prepare {
                if v.t >= m.rally + HZ * war.max_wait {
                    return war.sortie;
                }
                let ready = war.threshold[v.doctrine()];
                if self.pool.len() >= ready
                    && self.pool.iter().filter(|u| u.k == UnitKind::MORTAR).count() >= war.mortars
                {
                    return ready;
                }
            }
            let support = v.count(Building::HOUSE) * war.levy + war.army_min;
            let required = if v.t >= m.rally + HZ * war.regroup && self.pool.len() > war.sortie {
                war.sortie
            } else {
                war.force[v.doctrine()].min(support)
            };
            return if v.pop.1 - v.pop.0 < 3 { required.min(self.pool.len().max(war.army_min)) } else { required };
        }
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
    fn gather(&self, p: &mut Proposals, target: P, units: Vec<u32>, forward: bool) {
        let v = self.v;
        // Change the line of attack after failed sorties. The heading only uses remembered
        // positions, never an undiscovered entrance or a hidden enemy.
        let attempts = v.offensives();
        let flank = if attempts < 2 { 0. } else { [0., 0.70, -0.70, 1.15, -1.15][attempts as usize % 5] };
        let gather =
            if forward { target.along(target.aim(v.home) + flank, 39.) } else { v.home.along(v.home.aim(target), 9.) };
        let gather = if v.g.s.inside(gather) { gather } else { v.home.along(v.home.aim(target), 9.) };

        let gather = if v.g.s.visible(gather) {
            v.g.field.opening_if(gather, |q| v.g.s.inside(q) && v.g.s.visible(q)).unwrap_or(v.home.offset(0., 4.))
        } else {
            gather
        };
        let approach = if forward { Intent::Assault } else { Intent::Move };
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
        // Once the first rush fails, let the screen fight enemy troops while the long
        // guns breach the keep. A focus order suppresses return fire, even out of range.
        // A deep column must keep firing at reinforcements while the battery
        // moves into range. A small detachment can focus together before repairs land.
        let siege = attempts >= v.r.siege.push
            && v.pace.level >= 3
            && close >= 14
            && self.pool.len() >= 68
            && defenders < self.pool.len();
        // After repeated assaults, cover the mortars while they reach firing range.
        // A remembered keep is a waypoint only. Focus fire still requires direct sight.
        let push = attempts >= v.r.siege.push && close >= v.r.siege.vanguard;
        let duel = attempts >= 3 && target.seen == v.t && close >= v.r.siege.screen && defenders >= 5;
        if target.base && v.pace.level >= 3 && (push || duel) {
            let reach = if push { v.r.siege.reach } else { 28. };
            let mut guns = self
                .pool
                .iter()
                .skip(reserve)
                .filter(|u| u.k == UnitKind::MORTAR && u.pos.dist2(target.p) < math::square(reach))
                .map(|u| u.id)
                .collect::<Vec<_>>();
            if guns.len() >= v.r.siege.battery {
                if target.seen == v.t {
                    // Repairs continue under fire. If the artillery led an unsuccessful push,
                    // add a volley from the front rank while the other rank covers its flank.
                    if attempts >= v.r.siege.salvo {
                        let distance = math::square(v.r.units[UnitKind::SNIPER].range + v.r.siege.range_margin);
                        guns.extend(
                            self.pool
                                .iter()
                                .skip(reserve)
                                .filter(|u| u.k == UnitKind::SNIPER && u.pos.dist2(target.p) <= distance)
                                .step_by(2)
                                .map(|u| u.id),
                        );
                    }
                    p.offer(109, Order::Attack { units: guns, id: target.id, queued: false });
                } else {
                    let line =
                        target.p.along(target.p.aim(v.home), v.r.units[UnitKind::MORTAR].range * v.r.siege.approach);
                    if v.g.s.inside(line) {
                        p.offer(109, movement(guns, line, Intent::Move));
                    }
                }
            }
        }
        let clear = if siege {
            defenders == 0
        } else if attempts >= 3 {
            close >= defenders * 3 + 6
        } else {
            close >= defenders + 9
        };
        let focus = target.seen == v.t
            && v.pace.level >= 2
            && ((target.base && close >= 14 && clear)
                || (!target.base && target.armed && close >= 8 && close > defenders));
        let order = if focus {
            Order::Attack { units, id: target.id, queued: false }
        } else {
            movement(units, target.p, Intent::Assault)
        };
        p.with(105, order, Success::Mission(Task::Advance, target.p, HZ * if close >= 8 { 3 } else { 8 }));
    }
}
