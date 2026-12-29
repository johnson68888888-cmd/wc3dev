//! A duty and a victim are different. In particular a rally point never
//! counts as a victim for a move, and a retreating lord ignores all bait.
use super::*;
use crate::{deeds::doom::Stunt, war::Lord};

impl Post {
    fn within(self, r: &Rules, range: f32, target: P, wall: bool) -> bool {
        let [hold, march, storm] = r.unsealed.host.care;
        match self.duty {
            Duty::Flee => false,
            Duty::Hold => range < march || target.dist2(self.point) < math::square(hold),
            Duty::March => !wall && range < march,
            Duty::Storm => range < storm,
        }
    }
}
impl Sim {
    fn war_mark(&self, r: &Rules, a: &Lord, post: Post, trail: &Trail) -> Option<(u32, P)> {
        let q = &r.unsealed.hunt;
        let k = war::slot(a.form);
        let taste = &r.war.forms[a.form].taste;
        let mut best = None;
        let mut most = 0.;
        let p = a.last;
        let mut weigh = |id: u32, point: P, value: f32, wall: bool| {
            let range = math::sqrt(p.dist2(point));
            if !post.within(r, range, point, wall) || trail.spurned.iter().any(|v| v.0 == id) {
                return;
            }
            let score = value * math::powf(0.5, range / q.half) * if id == a.mark { q.better } else { 1. };
            if score > most {
                best = Some((id, point));
                most = score;
            }
        };
        let [hold, _, storm] = r.unsealed.host.care;
        self.near.visit(p, storm.max(hold * 2.), |i| {
            let v = &self.s.units[i];
            if self.s.teams.hostile(a.seat, v.seat)
                && self.s.teams.guided(v.seat)
                && v.alive()
                && self.near.cloaked[v.seat.index()] != v.id
            {
                let d = &r.units[v.k];
                let score = if v.hero() {
                    taste.hero * if v.hp < d.hp * q.weak_at { q.weak } else { 1. }
                } else if d.contract {
                    q.giant[k]
                } else {
                    let value = if d.hand_to_hand() { taste.front } else { taste.shot };
                    if v.k == UnitKind::PRIEST { value * q.healer } else { value }
                };
                weigh(v.id, v.pos, score, false);
            }
            true
        });
        self.weigh_sites(r, a, weigh);
        best
    }
    fn weigh_sites(&self, r: &Rules, a: &Lord, mut weigh: impl FnMut(u32, P, f32, bool)) {
        let q = &r.unsealed.hunt;
        let taste = &r.war.forms[a.form].taste;
        for b in &self.s.sites {
            if !self.s.teams.hostile(a.seat, b.seat) || b.hp <= 0. {
                continue;
            }
            let d = b.spec(r, &self.s.seats[b.seat].tech);
            let wall = matches!(b.k, Building::STONE | Building::WOOD | Building::GATE);
            let value = if wall {
                taste.wall
            } else if b.k == CC {
                taste.house * q.heart
            } else if d.damage > 0. {
                let defended = self
                    .near
                    .nearest(r, &self.s.units, b.p, crate::space::reach::Reach::to(q.bare_r), self.s.teams.foes(a.seat))
                    .is_some();
                taste.gun * if defended { 1. } else { q.bare }
            } else if d.income != [0, 0] || b.k == MILL {
                taste.work
            } else {
                taste.house
            };
            weigh(b.id, b.p, value, wall);
        }
    }
    fn quarry(&self, r: &Rules, a: &mut Lord, post: Post, trail: &mut Trail) {
        let t = self.s.step;
        let d = &r.unsealed.hunt;
        if trail.bars != 0 {
            if let Some(p) = self.victim(a.seat, trail.bars)
                && p.dist2(a.last) <= math::square(d.past)
            {
                a.mark = trail.bars;
                a.target = p;
                return;
            }
            trail.bars = 0;
        }
        let old = self.victim(a.seat, a.mark);
        if let Some(p) = old {
            a.target = p;
            if p.dist2(a.last) < math::square(r.war.forms[a.form].reach * d.caught) && self.clear_for_lord(a) {
                trail.since = t;
            }
            if t.saturating_sub(trail.since) > ticks(d.gives) {
                trail.spurned.push((a.mark, t + ticks(d.spurns)));
                a.look = t;
            }
        }
        if t >= a.look || old.is_none() && a.mark != 0 || post.duty == Duty::Flee {
            trail.spurned.retain(|&(_, until)| until > t);
            let next = if post.duty == Duty::Flee { None } else { self.war_mark(r, a, post, trail) };
            let (mark, p) = next.unwrap_or((0, post.point));
            if mark != a.mark {
                trail.since = t;
            }
            a.mark = mark;
            a.target = p;
            a.look = t + ticks(d.look);
        } else if a.mark == 0 {
            a.target = post.point;
        }
    }
    pub(crate) fn hunt_city(&mut self, r: &Rules, a: &mut Lord, u: &mut Body, n: usize) {
        let k = war::slot(a.form);
        let c = &mut self.s.seal.lairs[k];
        let Some(post) = c.post else { return };
        let mut trail = std::mem::take(&mut c.trail);
        self.quarry(r, a, post, &mut trail);
        let f = &r.war.forms[a.form];
        let d = math::sqrt(u.pos.dist2(a.target));
        let clear = a.mark != 0 && self.clear_for_lord(a);
        if a.mark != 0
            && let Some(clip) = self.doom_choice(r, a, u, n)
            && (clear || matches!(f.clips[clip].key, Stunt::Starfall | Stunt::Swap | Stunt::Dive))
        {
            self.unleash(r, a, clip, n);
        } else if clear && d <= f.reach + r.unsealed.hunt.trample {
            Self::lean(f, a, 1.);
            if math::cos(a.yaw - u.pos.aim(a.target)) > 0.9 {
                self.unleash(r, a, war::BASIC, n)
            } else {
                a.clip = war::IDLE;
            }
        } else if a.mark == 0 && d < r.unsealed.hunt.home {
            a.clip = war::IDLE;
        } else {
            self.walk_lord(r, a, u, &mut trail);
        }
        self.s.seal.lairs[k].trail = trail;
    }
}
