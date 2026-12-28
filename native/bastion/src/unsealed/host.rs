//! One order for the whole host every five steps. Lanes use the
//! director's compass internally. Break ties east, west, south, north.
use super::*;
use crate::dispatch::Notice;

#[derive(Clone, Copy)]
struct Fighter {
    k: usize,
    p: P,
    weak: bool,
    speed: f32,
}
struct Marcher {
    k: usize,
    stage: P,
    dist: f32,
    time: f32,
}
const SIDES: [(usize, f32, f32); 4] = [(1, 1., 0.), (3, -1., 0.), (2, 0., 1.), (0, 0., -1.)];
impl Sim {
    pub(crate) fn escort_order(&self, r: &Rules, u: &Body) -> Option<Option<P>> {
        let c = self.s.seal.lairs.iter().find(|c| {
            c.who != 0
                && c.guards.first().is_some_and(|&v| u.id >= v)
                && c.guards.last().is_some_and(|&v| u.id <= v)
                && c.guards.contains(&u.id)
        })?;
        let p = self.s.war.actors.iter().find(|a| a.id == c.who && a.clip != war::DEATH)?.last;
        if u.pos.dist2(p) < math::square(r.unsealed.host.escort[0]) {
            return Some(None);
        }
        if self.field.straight(u.seat, u.pos, p) {
            return Some(Some(p));
        }
        c.post.is_some_and(|post| post.duty == Duty::Hold).then_some(None)
    }
    fn host_due(&self, d: &defs::Host, group: &[Fighter]) -> bool {
        let t = self.s.step;
        group.len() >= d.enough
            || group.iter().any(|f| t - self.s.seal.lairs[f.k].born >= d.waits * HZ)
            || self.s.sites.iter().any(|b| {
                b.k == Building::HIVE
                    && Some(b.seat) == self.s.seal.seat
                    && b.hp > 0.
                    && b.hit > 0
                    && t - b.hit < d.raid * HZ
            })
    }
    fn keep_lairs(&mut self, r: &Rules, group: &[Fighter]) {
        let u = &mut self.s.seal;
        let d = &r.unsealed.host;
        let seat = u.seat.unwrap();
        let threatened = |c: &Cradle| {
            self.s.units.iter().any(|v| {
                v.alive()
                    && self.s.teams.guided(v.seat)
                    && self.s.teams.hostile(seat, v.seat)
                    && c.p.dist2(v.pos) < math::square(d.watch + d.nearby)
                    && !(v.hero() && self.s.seats[v.seat].leader.wind > self.s.step)
            })
        };
        let priority = u
            .lairs
            .iter()
            .enumerate()
            .filter(|(_, c)| c.site != 0)
            .map(|(i, c)| (i, if threatened(c) { d.pressed } else { 0. } + if c.due != 0 { d.active } else { 0. }))
            .collect::<Vec<_>>();
        for &Fighter { k, p, weak, .. } in group {
            let c = &mut u.lairs[k];
            if c.flees
                || weak
                    && !c.fled
                    && c.site != 0
                    && self.s.war.tier >= d.wits
                    && !group.iter().any(|f| k != f.k && p.dist2(f.p) < math::square(d.alone))
            {
                let point = c.front(r, k, d.post);
                c.fled = true;
                c.flees = p.dist2(point) >= math::square(d.return_near);
                c.post = Some(Post { point, duty: Duty::Flee });
            } else {
                let rank = |&(i, weight): &(usize, f32)| math::sqrt(p.dist2(u.lairs[i].p)) - weight;
                let i = priority.iter().min_by(|a, b| rank(a).total_cmp(&rank(b))).map_or(k, |e| e.0);
                let point = u.lairs[i].front(r, i, d.post);
                u.lairs[k].post = Some(Post { point, duty: Duty::Hold });
            }
        }
    }
    fn assemble_host(&mut self, r: &Rules, group: &[Fighter], city: P) -> Vec<Marcher> {
        let d = &r.unsealed.host;
        let wise = self.s.war.tier >= d.wits;
        let sides = SIDES.map(|(i, x, z)| {
            let aim = city.offset(x * d.stage, z * d.stage);
            let p = self
                .s
                .inside(aim)
                .then(|| {
                    self.field.opening_if(P::center(aim.cell()), |p| {
                        self.s.inside(p) && self.field.dist[p.cell()] != u16::MAX
                    })
                })
                .flatten();
            (i, p, self.tastes(r, Some(i)))
        });
        let rows = &mut self.s.seal.lairs;
        group
            .iter()
            .map(|&Fighter { k, p, speed, .. }| {
                if rows[k].lane.is_none() {
                    let mut most = f32::NEG_INFINITY;
                    for (i, q, value) in &sides {
                        let Some(q) = q else { continue };
                        let held = rows.iter().filter(|c| c.who != 0 && c.lane == Some(*i)).count();
                        if wise && held >= d.per_side {
                            continue;
                        }
                        let score =
                            value[k] - math::sqrt(q.dist2(p)) * d.length - held as f32 * d.tax[usize::from(wise)];
                        if score > most {
                            most = score;
                            rows[k].lane = Some(*i);
                        }
                    }
                }
                let stage = sides.iter().find(|v| Some(v.0) == rows[k].lane).and_then(|v| v.1).unwrap_or(p);
                Marcher { k, stage, dist: math::sqrt(p.dist2(stage)), time: math::sqrt(stage.dist2(city)) / speed }
            })
            .collect()
    }
    fn storm_city(&mut self, r: &Rules, group: &[Fighter]) {
        let d = &r.unsealed.host;
        let t = self.s.step;
        let city = self.city_of_seal();
        let line = self.assemble_host(r, group, city);
        let s = &mut self.s.seal;
        if s.storms == 0 {
            let n = line.iter().filter(|a| a.dist < d.near).count();
            if n > 0 && s.meets == 0 {
                s.meets = t;
            }
            if n == line.len() || s.meets != 0 && t - s.meets > d.late * HZ {
                s.storms = t;
            }
        }
        let slow = line.iter().map(|a| a.time).fold(0., f32::max);
        for a in line {
            let c = &mut s.lairs[a.k];
            if s.storms != 0 && c.goes == 0 {
                if a.dist < d.near + d.late_near {
                    c.goes = t.max(s.storms + ticks((slow - a.time).min(d.lead)));
                } else if t - s.storms > d.late * HZ {
                    c.goes = t;
                }
            }
            c.post = Some(if c.goes != 0 && t >= c.goes {
                Post { point: city, duty: Duty::Storm }
            } else {
                Post { point: a.stage, duty: Duty::March }
            });
        }
    }
    pub(super) fn war_host(&mut self, r: &Rules) {
        let d = &r.unsealed.host;
        let mut group = self
            .s
            .war
            .actors
            .iter()
            .filter(|a| a.clip != war::DEATH)
            .map(|a| Fighter {
                k: war::slot(a.form),
                p: a.last,
                weak: a.hp <= a.max * d.weak,
                speed: r.war.forms[a.form].speed,
            })
            .collect::<Vec<_>>();
        group.sort_by_key(|a| a.k);
        if group.is_empty() {
            let u = &mut self.s.seal;
            u.called = 0;
            u.meets = 0;
            u.storms = 0;
            return;
        }
        if self.s.seal.called == 0 && self.host_due(d, &group) {
            self.s.seal.called = self.s.step;
            let bits = group.iter().fold(0, |v, a| v | (1 << a.k));
            self.s.emit(Event::Dispatch(Notice::March { bits }));
        }
        if self.s.seal.called == 0 { self.keep_lairs(r, &group) } else { self.storm_city(r, &group) }
    }
}
