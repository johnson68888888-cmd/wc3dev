//! Scouts retain coordinates, never a hidden handle. Troops form up before an offensive.
mod assault;
mod battery;
mod muster;
use super::budget::Success;
use super::*;
use crate::frontier::defs::Kind;
fn movement(units: Vec<u32>, p: P, kind: Intent) -> Order {
    Order::Move { units, p, kind, queued: false }
}
pub(super) fn advise(v: &View, p: &mut Proposals) {
    let m = v.plan;
    if v.hurt && v.t >= m.request_due && v.allies().next().is_some() {
        p.with(138, Order::Signal { p: v.danger.unwrap_or(v.home), help: true }, Success::Help)
    }
    if v.men.is_empty() && v.escorts.is_empty() {
        return;
    }
    let fresh = v.men.iter().copied().filter(|u| u.hp >= u.max * 0.47 && u.id != m.scout).collect::<Vec<_>>();
    let force = Force { v, pool: fresh };
    if let Some(q) = v.danger
        && force.defend(p, q)
    {
        return;
    }
    let urgent = v.returning() || (m.task == Task::Advance && force.routing());
    if urgent && v.t >= m.army_due && v.men.iter().any(|u| u.pos.dist2(v.home) > 24. * 24.) {
        let q = v.home.offset(0., 4.);
        p.with(
            122,
            movement(v.men.iter().map(|u| u.id).collect(), q, Intent::Move),
            Success::Mission(Task::Retreat, q, 10 * HZ),
        );
        return;
    }
    if !urgent {
        force.concentrate(p);
        force.scout(p)
    }
    if v.t >= m.army_due && !urgent && !(force.support(p) || force.advance(p)) {
        force.sortie(p)
    }
    let guards = v
        .men
        .iter()
        .filter(|u| {
            u.id != m.scout
                && !u.hold
                && u.goal.is_none()
                && !v.g.s.tactics.active(u.id)
                && u.pos.dist2(v.home) < 17. * 17.
        })
        .map(|u| u.id)
        .collect::<Vec<_>>();
    if !guards.is_empty() {
        p.offer(36, Order::Hold { units: guards })
    }
}
struct Force<'a> {
    v: &'a View<'a>,
    pool: Vec<&'a Body>,
}
impl Force<'_> {
    // If a large force is already fighting on the far side of the map, recalling
    // everyone won't reinforce the gates in time. Leave that battle to its escort.
    fn committed(&self) -> bool {
        let v = self.v;
        if v.wave()
            || !v.pvp()
            || !matches!(v.plan.task, Task::Advance | Task::Regroup)
            || v.plan.point.dist2(v.home) < 48. * 48.
            || v.pace.level < 3
            || v.sites.iter().any(|b| b.k == CC && b.hp < b.max_hp(v.r, &v.owner.tech) * 0.5)
        {
            return false;
        }
        self.pool
            .iter()
            .filter(|u| u.pos.dist2(v.home) > 40. * 40. && u.pos.dist2(v.plan.point) < 40. * 40.)
            .take(16)
            .count()
            >= 16
    }
    fn defend(&self, p: &mut Proposals, q: P) -> bool {
        let v = self.v;
        let m = v.plan;
        let danger = v.foes.iter().filter(|u| !u.asleep && u.camp == 0 && u.pos.dist2(v.home) < 33. * 33.).count();
        let base = v.sites.iter().any(|b| b.k == CC && b.hit > 0 && b.hit + HZ * 6 > v.t);
        // A lone scout should not draw the whole army back across the map.
        let urgent = !v.pvp() || base || danger >= 8 || danger * 3 >= v.men.len() || v.men.len() < 12;
        let engaged = matches!(m.task, Task::Advance | Task::Regroup) && self.on_march();
        let local =
            !engaged && urgent && !self.committed() && (m.task != Task::Advance || base || danger >= 12 || v.wave());
        if m.task != Task::Guard || m.point.dist2(q) > 100. || v.t >= m.army_due {
            let mut guards = v
                .men
                .iter()
                .chain(v.escorts.iter().filter(|u| u.pos.dist2(q) < 55. * 55.))
                .filter(|u| {
                    (local || u.pos.dist2(v.home) < 22. * 22.)
                        && u.pos.dist2(q) > math::square(v.r.units[u.k].range * 0.9)
                })
                .map(|u| u.id);
            if local {
                let all = guards.collect::<Vec<_>>();
                if !all.is_empty() {
                    p.with(132, movement(all, q, Intent::Assault), Success::Mission(Task::Guard, q, HZ * 5));
                }
            } else if v.hurt || q.dist2(v.home) < 18. * 18. {
                let squad = guards.by_ref().take((danger * 2).clamp(3, 9)).collect::<Vec<_>>();
                if !squad.is_empty() {
                    p.offer(83, movement(squad, q, Intent::Assault))
                }
            }
        }
        local
    }
    // Don't order the same formation to turn around for a skirmish just as its guns arrive.
    fn on_march(&self) -> bool {
        let v = self.v;
        v.charge().is_some_and(|a| self.pool.len() >= a.minimum && v.t.saturating_sub(v.plan.rally) < HZ * a.delay)
    }
    fn routing(&self) -> bool {
        let v = self.v;
        if self.on_march() {
            return false;
        }
        if self.pool.len() < 4 {
            return true;
        }
        let field = self.pool.iter().filter(|u| u.pos.dist2(v.plan.point) < 30. * 30.).count();
        let n = v.foes.iter().filter(|u| !u.asleep && u.camp == 0 && u.pos.dist2(v.plan.point) < 25. * 25.).count();
        field >= self.pool.len().div_ceil(2) && field * 2 < n && v.t > v.plan.rally + HZ * 25
    }
    fn support(&self, p: &mut Proposals) -> bool {
        let v = self.v;
        let Some(request) = v
            .allies()
            .filter_map(|s| v.g.s.seats[s.id].ping)
            .filter(|a| a.step + 25 * HZ >= v.t && (v.plan.task != Task::Assist || a.step > v.plan.issued))
            .max_by_key(|a| (a.help, a.step))
        else {
            return false;
        };
        let reserve = if v.hurt || v.returning() { 7 } else { 3 };
        let n = self.pool.len().saturating_sub(reserve).min(self.pool.len() / if request.help { 2 } else { 3 });
        if n < 2 {
            return false;
        }
        let men = self.pool.iter().rev().take(n).map(|u| u.id).collect();
        p.with(112, movement(men, request.p, Intent::Assault), Success::Mission(Task::Assist, request.p, HZ * 17));
        true
    }
    fn scout(&self, p: &mut Proposals) {
        let v = self.v;
        let m = v.plan;
        if v.t < m.scout_due
            || v.hurt && (!v.pvp() || v.men.len() < 18)
            || v.men.len() < 4
            || (!v.pvp() && v.g.s.trip.is_none())
        {
            return;
        }
        let first =
            v.g.s
                .trip
                .filter(|_| v.pvp() && v.offensives() == 0 && m.patrol < 9)
                .map(|trip| v.patrol_site(&v.r.maps[trip.key].starts, 0));
        let recon = first.filter(|&q| v.g.s.shade(q) == 0 && !m.intel.iter().any(|b| b.p.dist2(q) < 24. * 24.));
        if v.pvp() && recon.is_none() && v.plan.intel.iter().any(|b| b.base && b.seen + 80 * HZ > v.t) {
            return;
        }
        let scout = v
            .men
            .iter()
            .filter(|u| u.hp >= u.max * 0.7 && u.k != UnitKind::MORTAR)
            .min_by_key(|u| (u.id != m.scout, u.k != UnitKind::RANGER, u.id));
        let Some(u) = scout else { return };
        // Finish crossing the fog before receiving a different patrol. Check the likely town
        // sites first, then all other public sites. No player line-up or rival spawn is read.
        if v.pvp() && u.id == m.scout && v.g.s.tactics.active(u.id) && v.t < m.scout_due + HZ * 75 {
            return;
        }
        for offset in 0..12 {
            let n = m.patrol + offset;
            let q = self.patrol_point(n, recon);
            if !v.g.s.inside(q) || v.g.s.visible(q) {
                continue;
            }
            p.with(
                if v.pvp() { 97 } else { 68 },
                movement(vec![u.id], q, Intent::Move),
                Success::Scout(u.id, v.pace.scouts, n + 1),
            );
            break;
        }
    }
    fn sortie(&self, p: &mut Proposals) {
        let v = self.v;
        let Some(trip) = v.g.s.trip else { return };
        if self.pool.len() < 6
            || v.hurt
            || v.pvp() && v.objective().is_some()
            || v.plan.task == Task::Advance && v.plan.issued + 35 * HZ > v.t
        {
            return;
        }
        let available = self.pool.len() - 3;
        let patrol = available.min(5);
        let raiders = available.min(14);
        let Some((q, task, best)) = self.raid_target(trip.key, patrol, raiders) else { return };
        let travel = math::sqrt(best) / 2.5 + 12.;
        if v.g.s.waves.iter().any(|w| !v.g.s.last_wave(v.r, w.number) && w.next <= v.t + ticks(2. * travel)) {
            return;
        }
        let count = if task == Task::Camp { raiders } else { patrol };
        let units = self.pool.iter().rev().take(count).map(|u| u.id).collect();
        p.with(67, movement(units, q, Intent::Assault), Success::Mission(task, q, ticks(travel)));
    }
    fn patrol_point(&self, n: u32, recon: Option<P>) -> P {
        let v = self.v;
        let span = v.g.s.width() as f32;
        let yaw = v.home.aim(P::default()) + (n as f32) * 2.3999631;
        if v.pvp() {
            if let Some(trip) = v.g.s.trip {
                let starts = &v.r.maps[trip.key].starts;
                if n.is_multiple_of(3) {
                    recon.unwrap_or_else(|| v.patrol_site(starts, n))
                } else {
                    v.patrol_site(starts, n)
                }
            } else if n == 0 {
                P(-v.home.0, -v.home.1)
            } else {
                P::default().along(yaw, span * if n % 3 == 1 { 0.36 } else { 0.21 })
            }
        } else {
            v.home.along(yaw, 35. + (n % 4) as f32 * 8.)
        }
    }
    fn raid_target(&self, key: usize, patrol: usize, raiders: usize) -> Option<(P, Task, f32)> {
        let v = self.v;
        let map = &v.r.maps[key].layer;
        let mut dest = None;
        let mut best = f32::INFINITY;
        for (i, d) in map.sites.iter().enumerate() {
            if v.owner.frontier.claims[i].own || d.kind == Kind::Seat || !v.g.s.visible(d.p()) {
                continue;
            }
            // Estimate against the actual detachment. Visible guards around a
            // landmark must not be bypassed merely because the landmark is closer.
            let opposition = v.foes.iter().filter(|u| u.pos.dist2(d.p()) <= 12. * 12.).map(|u| u.hp).sum::<f32>();
            if opposition > patrol as f32 * 150. {
                continue;
            }
            let dist = d.p().dist2(v.home);
            if dist < best && (!matches!(v.plan.task, Task::Capture) || v.plan.point.dist2(d.p()) > 2.) {
                best = dist;
                dest = Some((d.p(), Task::Capture));
            }
        }
        for u in v.foes.iter().filter(|u| u.camp > 0) {
            let dist = u.pos.dist2(v.home);
            if dist >= best || u.hp > raiders as f32 * 150. {
                continue;
            }
            let defenders = v.foes.iter().filter(|b| b.camp == u.camp).map(|b| b.hp).sum::<f32>();
            if defenders > raiders as f32 * 150. {
                continue;
            }
            best = dist;
            dest = Some((u.pos, Task::Camp));
        }
        dest.map(|(q, task)| (q, task, best))
    }
}
