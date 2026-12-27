//! Scouts retain coordinates, never a hidden handle. Troops form up before an offensive.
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
    if let Some(q) = v.danger {
        if m.task != Task::Guard || m.point.dist2(q) > 100. || v.t >= m.army_due {
            let guards = v
                .men
                .iter()
                .chain(v.escorts.iter().filter(|u| u.pos.dist2(q) < 55. * 55.))
                .filter(|u| u.pos.dist2(q) > math::square(v.r.units[u.k].range * 0.9))
                .map(|u| u.id)
                .collect::<Vec<_>>();
            if !guards.is_empty() {
                p.with(132, movement(guards, q, Intent::Assault), Success::Mission(Task::Guard, q, HZ * 5));
            }
        }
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
    fn routing(&self) -> bool {
        let v = self.v;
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
        if v.t < m.scout_due || v.hurt || v.men.len() < 4 || (!v.pvp() && v.g.s.trip.is_none()) {
            return;
        }
        if v.pvp() && v.plan.intel.iter().any(|b| b.base && b.seen + 80 * HZ > v.t) {
            return;
        }
        let scout = v
            .men
            .iter()
            .filter(|u| u.hp >= u.max * 0.7 && u.k != UnitKind::MORTAR)
            .min_by_key(|u| (u.id != m.scout, u.k != UnitKind::RANGER, u.id));
        let Some(u) = scout else { return };
        let span = v.g.s.width() as f32;
        for offset in 0..12 {
            let n = m.patrol + offset;
            let yaw = v.home.aim(P::default()) + (n as f32) * 2.3999631;
            let q = if v.pvp() {
                if let Some(trip) = v.g.s.trip {
                    let starts = &v.r.maps[trip.key].starts;
                    starts[(n as usize + v.g.s.acting.index() + 1) % starts.len()]
                } else if n == 0 {
                    P(-v.home.0, -v.home.1)
                } else {
                    P::default().along(yaw, span * if n % 3 == 1 { 0.36 } else { 0.21 })
                }
            } else {
                v.home.along(yaw, 35. + (n % 4) as f32 * 8.)
            };
            if !v.g.s.inside(q) || v.g.s.visible(q) {
                continue;
            }
            p.with(68, movement(vec![u.id], q, Intent::Move), Success::Scout(u.id, v.pace.scouts, n + 1));
            break;
        }
    }
    fn advance(&self, p: &mut Proposals) -> bool {
        let v = self.v;
        let m = v.plan;
        let Some(target) = v.objective() else { return false };
        let required = match v.pace.level {
            1 => 19,
            2 => 15,
            3 => 12,
            4 => 10,
            _ => 8,
        };
        let n = self.pool.len();
        if n < required {
            return false;
        }
        let contact = v.foes.iter().filter(|u| u.pos.dist2(target.p) < 22. * 22. && !u.asleep).count();
        if contact * 3 > n * 4 && n < 35 {
            return false;
        }
        let reserve = if v.wave() { 4 } else { 2 };
        let gather = v.home.along(v.home.aim(target.p), 8.);
        let units = self.pool.iter().skip(reserve).map(|u| u.id).collect::<Vec<_>>();
        let grouped = self.pool.iter().skip(reserve).filter(|u| u.pos.dist2(gather) < 20. * 20.).count();
        let joining = m.task == Task::Regroup && m.rally + HZ * 7 > v.t;
        let pushing = m.task == Task::Advance && m.point.dist2(target.p) < 25.;
        if !pushing && (m.task != Task::Regroup || joining && grouped * 3 < units.len() * 2) {
            if m.task != Task::Regroup {
                p.with(93, movement(units, gather, Intent::Move), Success::Mission(Task::Regroup, gather, HZ * 3))
            }
            return true;
        }
        let mut main = units;
        if target.seen == v.t && v.pace.level >= 3 {
            let artillery = self
                .pool
                .iter()
                .skip(reserve)
                .filter(|u| u.k == UnitKind::MORTAR && u.pos.dist2(target.p) < 32. * 32.)
                .map(|u| u.id)
                .collect::<Vec<_>>();
            if !artillery.is_empty() && artillery.len() < main.len() {
                main.retain(|id| !artillery.contains(id));
                p.offer(92, Order::Attack { units: artillery, id: target.id, queued: false });
            }
        }
        p.with(94, movement(main, target.p, Intent::Assault), Success::Mission(Task::Advance, target.p, 10 * HZ));
        true
    }
    fn sortie(&self, p: &mut Proposals) {
        let v = self.v;
        let Some(trip) = v.g.s.trip else { return };
        if self.pool.len() < 6 || v.hurt || v.plan.task == Task::Advance && v.plan.issued + 35 * HZ > v.t {
            return;
        }
        let available = self.pool.len() - 3;
        let mut dest = None;
        let mut best = f32::INFINITY;
        let map = &v.r.maps[trip.key].layer;
        for (i, d) in map.sites.iter().enumerate() {
            if v.owner.frontier.claims[i].own || d.kind == Kind::Seat || !v.g.s.visible(d.p()) {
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
            if dist >= best || u.hp > available as f32 * 150. {
                continue;
            }
            let defenders = v.foes.iter().filter(|b| b.camp == u.camp).map(|b| b.hp).sum::<f32>();
            if defenders > available as f32 * 150. {
                continue;
            }
            best = dist;
            dest = Some((u.pos, Task::Camp));
        }
        let Some((q, task)) = dest else { return };
        let travel = math::sqrt(best) / 2.5 + 12.;
        if v.wave() && !v.r.final_wave(v.g.s.wave.number) && v.g.s.wave.next <= v.t + ticks(2. * travel) {
            return;
        }
        let count = available.min(if task == Task::Camp { 14 } else { 5 });
        let units = self.pool.iter().rev().take(count).map(|u| u.id).collect();
        p.with(67, movement(units, q, Intent::Assault), Success::Mission(task, q, ticks(travel)));
    }
}
