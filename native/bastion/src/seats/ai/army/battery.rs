//! Choose who fires on a visible keep and who screens the guns on the approach.
use super::*;
impl Force<'_> {
    fn column(&self, target: P, reserve: usize) -> impl Iterator<Item = &Body> {
        let reach = math::square(self.v.r.siege.reach);
        self.pool.iter().copied().skip(reserve).filter(move |u| u.pos.dist2(target) <= reach)
    }
    pub(super) fn storm(&self, p: &mut Proposals, target: &Intel, reserve: usize) {
        let v = self.v;
        let rule = &v.r.siege;
        if let Some(a) = v.charge() {
            self.screened_volley(p, target, reserve, a.ranks[v.doctrine()]);
            return;
        }
        let column = || self.column(target.p, reserve);
        let mut battery = column().filter(|u| u.k == UnitKind::MORTAR).map(|u| u.id).collect::<Vec<_>>();
        if target.seen == v.t {
            battery
                .extend(column().filter(|u| u.k == UnitKind::SNIPER).step_by(rule.muster.rifle_stride).map(|u| u.id));
            if !battery.is_empty() {
                p.offer(115, Order::Attack { units: battery, id: target.id, queued: false })
            }
        } else {
            battery.extend(
                column()
                    .filter(|u| matches!(u.k, UnitKind::GUARD | UnitKind::RANGER))
                    .take(rule.vanguard)
                    .map(|u| u.id),
            );
            let mut line = v.home;
            if v.t >= rule.muster.flank_after * HZ {
                // Scout from the current approach, without marching back through
                // the town to line up with the original road.
                if let Some(lead) = column().min_by(|a, b| a.pos.dist2(target.p).total_cmp(&b.pos.dist2(target.p))) {
                    line = lead.pos;
                }
                battery.extend(column().filter(|u| u.k == UnitKind::SNIPER).take(rule.muster.escort).map(|u| u.id));
            }
            let aim = target.p.along(target.p.aim(line), rule.approach * v.r.units[UnitKind::MORTAR].range);
            if !battery.is_empty() && v.g.s.inside(aim) {
                p.offer(115, movement(battery, aim, Intent::Move))
            }
        }
    }

    fn screened_volley(&self, p: &mut Proposals, target: &Intel, reserve: usize, stride: usize) {
        let v = self.v;
        let rule = &v.r.siege;
        let column = || self.column(target.p, reserve);
        // Alternate ranks to keep a screen around the battery. When the keep drops
        // out of sight, advance along the nearest scout's bearing to acquire it again.
        let units = column()
            .enumerate()
            .filter(|(i, u)| u.k == UnitKind::MORTAR || i % stride == 0)
            .map(|(_, u)| u.id)
            .collect::<Vec<_>>();
        if units.is_empty() {
            return;
        }
        if target.seen == v.t {
            p.offer(117, Order::Attack { units, id: target.id, queued: false });
        } else if let Some(lead) = column().min_by(|u, w| u.pos.dist2(target.p).total_cmp(&w.pos.dist2(target.p))) {
            let q = target.p.along(target.p.aim(lead.pos), rule.approach * v.r.units[UnitKind::SNIPER].range);
            if v.g.s.inside(q) {
                p.offer(117, movement(units, q, Intent::Move))
            }
        }
    }
    pub(super) fn bombard(&self, p: &mut Proposals, target: &Intel, reserve: usize, push: bool) {
        let v = self.v;
        let attempts = v.offensives();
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
                let line = target.p.along(target.p.aim(v.home), v.r.units[UnitKind::MORTAR].range * v.r.siege.approach);
                if v.g.s.inside(line) {
                    p.offer(109, movement(guns, line, Intent::Move));
                }
            }
        }
    }
}
