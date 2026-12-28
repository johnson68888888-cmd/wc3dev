//! A director can only remember a plot an active fighter has been close enough to observe.
use super::*;

#[derive(Clone, Serialize, Deserialize)]
pub(super) struct Report {
    pub id: u32,
    pub p: P,
    pub fire: f32,
    pub worth: f32,
    pub seen: u32,
}

fn bearing(home: P, p: P) -> usize {
    let (x, z) = (p.0 - home.0, p.1 - home.1);
    if x.abs() >= z.abs() {
        if x >= 0. { 1 } else { 3 }
    } else if z >= 0. {
        2
    } else {
        0
    }
}

impl Sim {
    pub(super) fn observe_horde(&self, r: &Rules, i: usize, c: &mut Colony) {
        let s = &self.s;
        let d = &r.colony;
        let n = s.alive_cities().filter(|&id| s.enemy(id)).count();
        let Some(id) = s.alive_cities().filter(|&id| s.enemy(id)).nth((s.waves[i].number as usize + i) % n.max(1))
        else {
            return;
        };
        let home = s.mode.slot(id).spawn;
        if c.objective != Some(home) {
            c.army = [0.; 4];
        }
        c.objective = Some(home);
        // Death and garrison intake invalidate last step's body indices.
        let mut eyes = s
            .units
            .iter()
            .filter(|u| u.seat == s.acting && u.alive() && !u.asleep && !u.hold)
            .map(|u| u.pos)
            .collect::<Vec<_>>();
        eyes.sort_unstable_by(|a, b| a.0.total_cmp(&b.0));
        let seen = |p: P| {
            let j = eyes.partition_point(|q| q.0 < p.0 - d.scout);
            eyes[j..].iter().take_while(|q| q.0 <= p.0 + d.scout).any(|q| q.dist2(p) <= math::square(d.scout))
        };
        c.reports.retain(|b| b.seen + HZ * d.intel >= s.step && !seen(b.p));
        for b in &s.sites {
            if s.enemy(b.seat) && b.hp > 0. && seen(b.p) {
                let spec = b.spec(r, &s.seats[b.seat].tech);
                c.reports.push(Report {
                    id: b.id,
                    p: b.p,
                    seen: s.step,
                    fire: if spec.damage > 0. { spec.damage / spec.rate } else { 0. },
                    worth: (spec.gold + spec.wood) as f32,
                });
            }
        }
        let mut army = [0.; 4];
        for u in &s.units {
            if u.alive()
                && s.teams.guided(u.seat)
                && s.enemy(u.seat)
                && !(s.seats[u.seat].leader.wind > s.step && u.hero())
                && seen(u.pos)
            {
                let spec = &r.units[u.k];
                army[bearing(home, u.pos)] += if spec.damage > 0. { spec.damage / spec.rate } else { 0. };
            }
        }
        for (previous, next) in c.army.iter_mut().zip(army) {
            *previous = (*previous * d.retention).max(next);
        }
        c.fire = c.army;
        c.worth = [0.; 4];
        for b in &c.reports {
            let side = bearing(home, b.p);
            c.fire[side] += b.fire;
            c.worth[side] += b.worth;
        }
    }
}
