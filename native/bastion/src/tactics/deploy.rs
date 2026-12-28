//! Share one travel field per command, then fan out into the original melee-first destination ranks.
use super::*;
use crate::math;
struct Member {
    index: usize,
    start: P,
    close: bool,
    across: f32,
}
pub(super) struct Placement {
    pub kind: Intent,
    pub at: P,
    pub mark: u32,
    pub queued: bool,
}
impl Site {
    // The marker and every new recruit sample the same target. Keep the point set by
    // the click even when a tracked fighter has died or entered a tower.
    pub(crate) fn follower<'a>(&self, units: &'a [Body], near: &crate::space::Nearby) -> Option<&'a Body> {
        if let Some(id) = self.rally_unit {
            let body = near
                .index_of(&id)
                .and_then(|&i| units.get(i))
                .filter(|u| u.id == id)
                .or_else(|| units.iter().find(|u| u.id == id));
            return body.filter(|u| u.seat == self.seat && u.alive());
        }
        None
    }
}
impl Sim {
    pub fn rally(&mut self, r: &Rules, site: u32, p: P, unit: Option<u32>) -> Answer {
        let i = self.site_index(site).ok_or("请先选择建筑")?;
        if !self.s.inside(p) || r.buildings[self.s.sites[i].k].train.is_empty() {
            return Err("请选择可以集结的位置");
        }
        if let Some(id) = unit
            && !self.s.units.iter().any(|u| u.id == id && u.alive() && u.seat == self.s.acting)
        {
            return Err("请选择存活的己方单位");
        }
        let at = if unit.is_some() { p } else { self.approach(r, p).ok_or("无法到达")? };
        self.s.sites[i].rally = Some(at);
        self.s.sites[i].rally_unit = unit;
        Ok(())
    }
    pub fn order_point(&mut self, r: &Rules, p: P, kind: Intent, queued: bool, ids: Vec<u32>) -> Answer {
        if !self.s.inside(p) || kind == Intent::Focus {
            return Err("请指定地图中的位置");
        }
        let at = self.approach(r, p).ok_or("无法到达")?;
        let units = self.unit_indices(ids)?;
        if kind == Intent::Move
            && !queued
            && let Some(id) = self.entrance(r, p)
        {
            return self.garrison(r, id, &units);
        }
        let portal = if kind == Intent::Move { self.s.portal_at(r, p) } else { 0 };
        self.issue(r, Placement { kind, at, mark: 0, queued }, portal, &units)
    }
    pub fn concentrate(&mut self, r: &Rules, id: u32, queued: bool, ids: Vec<u32>) -> Answer {
        let unit = self.s.units.iter().find(|u| {
            u.id == id
                && u.alive()
                && self.s.enemy(u.seat)
                && self.s.visible(u.pos)
                && self.near.cloaked[u.seat.index()] != id
        });
        let site =
            self.s.sites.iter().find(|b| b.id == id && b.hp > 0. && self.s.enemy(b.seat) && self.s.sees_site(r, b));
        let at = unit.map(|u| u.pos).or_else(|| site.map(|b| b.p)).ok_or("目标已脱离视野")?;
        self.issue(r, Placement { kind: Intent::Focus, at, mark: id, queued }, 0, &self.unit_indices(ids)?)
    }
    fn formation(&self, r: &Rules, a: &Placement, units: &[usize]) -> Result<(Vec<Member>, P), &'static str> {
        let mut members = Vec::new();
        let mut center = P::default();
        let mut room = false;
        for &index in units {
            let u = &self.s.units[index];
            let plan = self.s.tactics.plans.get(&u.id).filter(|_| a.queued);
            let start = plan.map_or(u.pos, Plan::end);
            room |= plan.is_none_or(|p| p.queue.len() < r.soldier.queue_cap);
            center = center.offset(start.0, start.1);
            members.push(Member { index, start, close: r.units[u.k].hand_to_hand(), across: 0. });
        }
        if members.is_empty() {
            return Err("请先选中部队");
        }
        if !room {
            return Err("行军队列已满");
        }
        let n = members.len() as f32;
        Ok((members, P(center.0 / n, center.1 / n)))
    }
    fn issue(&mut self, r: &Rules, a: Placement, portal: u16, units: &[usize]) -> Answer {
        let (mut members, center) = self.formation(r, &a, units)?;
        let (sin, cos) = math::sin_cos(center.aim(a.at));
        let origin = self.landing(center, a.at);
        let cols = math::ceil(math::sqrt(members.len() as f32)) as usize;
        let close = members.iter().filter(|m| m.close).count();
        let counts = [members.len() - close, close];
        let mut used = [0_usize; 2];
        let rank = close.div_ceil(cols);
        if a.kind != Intent::Focus && members.len() > 1 {
            for m in &mut members {
                m.across = (m.start.0 - center.0) * cos - (m.start.1 - center.1) * sin
            }
            members.sort_by(|a, b| a.across.total_cmp(&b.across));
        }
        for m in members {
            let k = m.close as usize;
            let idx = used[k];
            used[k] += 1;
            let row = idx / cols;
            let width = cols.min(counts[k] - row * cols);
            let x = (idx % cols) as f32 - (width - 1) as f32 * 0.5;
            let z = (row + if m.close { 0 } else { rank }) as f32;
            let slot = if a.kind == Intent::Focus || portal > 0 {
                a.at
            } else {
                let goal =
                    a.at.offset((x * cos - z * sin) * r.soldier.formation, (-x * sin - z * cos) * r.soldier.formation);
                self.landing(goal, a.at)
            };
            let u = &mut self.s.units[m.index];
            let way = Way { kind: a.kind, anchor: a.at, slot, mark: a.mark, portal };
            if a.queued
                && let Some(plan) = self.s.tactics.plans.get_mut(&u.id)
            {
                if plan.queue.len() < r.soldier.queue_cap {
                    plan.queue.push(way)
                }
                continue;
            }
            if u.hero() {
                self.s.seats[u.seat].kit.pending = 0
            }
            let back = Way { kind: Intent::Patrol, anchor: origin, slot: m.start, ..Way::default() };
            let mut plan = Plan { current: way, back, ..Default::default() };
            plan.begin(u);
            self.s.tactics.plans.insert(u.id, plan);
        }
        Ok(())
    }
    fn landing(&self, p: P, fallback: P) -> P {
        if self.s.inside(p) && self.field.pass(p, self.s.acting) {
            return p;
        }
        if self.s.inside(p)
            && let Some(free) = self.field.opening(p)
        {
            return free;
        }
        fallback
    }
}
