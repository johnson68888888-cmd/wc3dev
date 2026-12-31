//! A director can only remember a plot an active fighter has been close enough to observe.
use super::*;

#[derive(Clone, Serialize, Deserialize)]
pub(super) struct Report {
    pub id: u32,
    pub p: P,
    pub fire: f32,
    pub worth: f32,
    pub seen: u32,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub defense: Option<mutations::Defense>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub interest: Option<Interest>,
}

// Store what scouts saw, so a hidden demolition or tower upgrade cannot
// change a calamity's choice until somebody visits the site again.
#[derive(Clone, Copy, PartialEq, Serialize, Deserialize)]
pub(super) enum Interest {
    Wall,
    Gate,
    Long,
    Shrine,
    House,
    Work,
    Machine,
}
impl Interest {
    fn seen(r: &Rules, k: Building, spec: &Spec) -> Option<Self> {
        use Building as B;
        Some(match k {
            B::WOOD | B::STONE => Self::Wall,
            B::GATE => Self::Gate,
            B::BARRACKS | B::HERO_ALTAR => Self::Shrine,
            B::HOUSE => Self::House,
            MILL | B::DOCK | WAREHOUSE => Self::Work,
            _ if r.sky.yard.work(k).is_some() => Self::Machine,
            _ if spec.damage > 0. && spec.range > r.unsealed.likes.range => Self::Long,
            _ => return None,
        })
    }
}
impl Colony {
    pub(crate) fn tastes(&self, r: &Rules, home: P, side: Option<usize>) -> [f32; 5] {
        use Interest::*;
        let d = &r.unsealed.likes;
        let army = side.map_or_else(|| self.army.iter().sum::<f32>(), |i| self.army[i]) / d.army;
        let mut v = [0., 0., army, 0., army];
        for b in self.reports.iter().filter(|b| side.is_none_or(|i| i == bearing(home, b.p))) {
            if b.interest == Some(Wall) {
                v[0] += d.wall
            } else if b.fire > 0. {
                v[0] += d.gun;
            }
            if b.fire > 0. && side.is_some() {
                v[3] -= d.quiet;
            }
            match b.interest {
                Some(Long) => v[1] += d.distant,
                Some(Shrine) => v[2] += d.shrine,
                Some(House) => {
                    v[2] += d.house;
                    v[3] += d.work;
                }
                Some(Work) => v[3] += d.work,
                Some(Machine) => v[4] += d.machine,
                Some(Gate) => v[4] += d.gate,
                _ => {}
            }
        }
        v
    }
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
        c.sighted = Default::default();
        c.expansion.rites.look();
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
        self.report_sites(r, c, seen);
        self.report_army(r, c, home, seen)
    }
    fn report_army(&self, r: &Rules, c: &mut Colony, home: P, seen: impl Fn(P) -> bool) {
        let s = &self.s;
        let d = &r.colony;
        let mut army = [0.; 4];
        for u in &s.units {
            if u.alive()
                && s.teams.guided(u.seat)
                && s.enemy(u.seat)
                && !(s.seats[u.seat].leader.wind > s.step && u.hero())
                && seen(u.pos)
            {
                if c.full {
                    c.sighted.count(r, u);
                    if r.colony.expansion {
                        c.expansion.rites.sight(r, s, u);
                    }
                }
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
    fn report_sites(&self, r: &Rules, c: &mut Colony, seen: impl Fn(P) -> bool) {
        let s = &self.s;
        let d = &r.colony;
        c.reports.retain(|b| b.seen + HZ * d.intel >= s.step && !seen(b.p));
        for b in &s.sites {
            if s.enemy(b.seat) && b.hp > 0. && seen(b.p) {
                let spec = b.spec(r, &s.seats[b.seat].tech);
                c.reports.push(Report {
                    id: b.id,
                    p: b.p,
                    seen: s.step,
                    defense: if c.full { mutations::Defense::from(b, spec) } else { None },
                    interest: Interest::seen(r, b.k, spec),
                    fire: if spec.damage > 0. { spec.damage / spec.rate } else { 0. },
                    worth: (spec.gold + spec.wood) as f32,
                });
            }
        }
    }
}
