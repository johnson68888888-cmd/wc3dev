//! A summed-area table finds level plots without walking the contents of
//! the largest footprint for every cell. The door must open toward the city.
use super::*;
use crate::{dispatch::Notice, space::footprint, world::forge::Draw};
use std::f32::consts::{FRAC_PI_2, PI};

struct Ground {
    n: usize,
    bad: Vec<i32>,
}
impl Ground {
    fn scan(g: &Sim, d: &defs::Seal) -> Self {
        let n = g.s.width();
        let m = n + 1;
        let mut bad = vec![0; m * m];
        for z in 0..n {
            let mut sum = 0;
            for x in 0..n {
                let p = P(x as f32 + 0.5 - n as f32 * 0.5, z as f32 + 0.5 - n as f32 * 0.5);
                let i = p.cell();
                let clear = x.min(z) >= d.edge
                    && x.max(z) < n - d.edge
                    && (g.field.cells[i] == 0 || g.field.trees[i].is_some())
                    && g.board
                        .as_ref()
                        .is_none_or(|board| !board.domain_cell(p) && board.buildable(i, board.sample(p)));
                sum += i32::from(!clear);
                bad[(z + 1) * m + x + 1] = bad[z * m + x + 1] + sum;
            }
        }
        Self { n, bad }
    }
    fn plots(&self, d: &Spec, city: P) -> Vec<Lot> {
        let n = self.n;
        let m = n + 1;
        let mut lots = Vec::new();
        let bad = |x: usize, z: usize| self.bad[z * m + x];
        for turn in [false, true] {
            let (w, h) = d.dims(turn);
            let (w, h) = (w as usize, h as usize);
            for z in 1..n - h - 1 {
                for x in 1..n - w - 1 {
                    if bad(x - 1, z - 1) + bad(x + w + 1, z + h + 1) != bad(x + w + 1, z - 1) + bad(x - 1, z + h + 1) {
                        continue;
                    }
                    let p = P((x * 2 + w) as f32 * 0.5 - n as f32 * 0.5, (z * 2 + h) as f32 * 0.5 - n as f32 * 0.5);
                    if Lot::facing(p, city).0 == turn {
                        lots.push(Lot { p, turn });
                    }
                }
            }
        }
        lots
    }
}
#[derive(Clone, Copy)]
struct Lot {
    p: P,
    turn: bool,
}
impl Lot {
    fn facing(p: P, city: P) -> (bool, f32) {
        let (x, z) = (city.0 - p.0, city.1 - p.1);
        if x.abs() > z.abs() {
            (true, if x > 0. { FRAC_PI_2 } else { -FRAC_PI_2 })
        } else {
            (false, if z > 0. { 0. } else { PI })
        }
    }
    fn leads(&self, g: &Sim, r: &Rules, k: usize, city: P, relaxed: bool) -> bool {
        let d = &r.unsealed.seal;
        let q = &d.sites[k];
        let yaw = Self::facing(self.p, city).1;
        let (x, z) = math::sin_cos(yaw);
        let mut reached = false;
        for row in 1..=q.apron {
            let p = self.p.along(yaw, r.buildings[q.site].depth as f32 * 0.5 + row as f32);
            for j in -d.span..=d.span {
                let p = p.offset(z * j as f32, x * j as f32);
                let i = p.cell();
                if !g.s.inside(p) || (g.field.cells[i] != 0 && g.field.trees[i].is_none()) {
                    return false;
                }
                reached |= g.field.dist[i] < if relaxed { u16::MAX } else { d.led };
            }
        }
        reached
    }
    fn clear(&self, s: &State, r: &Rules, k: usize, share: f32, city: P) -> bool {
        let z = &r.unsealed.seal;
        let (w, h) = r.buildings[z.sites[k].site].dims(self.turn);
        let near = |p: P, limit: f32| {
            ((p.0 - self.p.0).abs() - 0.5 * w as f32).max((p.1 - self.p.1).abs() - 0.5 * h as f32) < limit
        };
        if self.p.dist2(city) < math::square(z.city * share.max(z.city_floor))
            || s.seal
                .lairs
                .iter()
                .any(|c| c.site != 0 && self.p.dist2(c.p) < math::square((z.apart * share).max(z.apart_floor)))
            || s.sites.iter().any(|b| b.hp > 0. && s.teams.guided(b.seat) && near(b.p, z.walls * share))
        {
            return false;
        }
        if let Some(map) = s.trip {
            let layer = &r.maps[map.key].layer;
            if s.camps.iter().any(|c| c.left > 0 && near(c.home, z.camp * share))
                || layer.sites.iter().any(|b| near(b.p(), z.camp * share))
            {
                return false;
            }
        }
        true
    }
}
impl Sim {
    pub(super) fn city_of_seal(&self) -> P {
        let foe = self.s.seal.seat.unwrap_or_else(|| self.s.raider());
        self.s
            .alive_cities()
            .filter(|&id| self.s.teams.hostile(foe, id))
            .find_map(|id| self.s.base(id).map(|b| b.p))
            .unwrap_or_else(|| self.s.mode.slot(self.s.mode.viewer()).spawn)
    }
    fn place_lair(&self, r: &Rules, k: usize, soil: &Ground) -> Option<Lot> {
        let s = &self.s;
        let d = &r.unsealed.seal;
        let q = &d.sites[k];
        let city = self.city_of_seal();
        let hive = s.sites.iter().find(|b| b.k == Building::HIVE && Some(b.seat) == s.seal.seat);
        let seed =
            s.trip.map_or(0, |t| r.maps[t.key].map.seed).wrapping_mul(131).wrapping_add(s.land.seed.wrapping_mul(17));
        let kind = q.kind.as_bytes();
        let mut dice = Draw::new(seed.wrapping_add(7 * u32::from(kind[0]) + u32::from(kind[1])));
        let lots = soil.plots(&r.buildings[q.site], city);
        let cost = |p: P| {
            hive.map_or_else(
                || -math::sqrt(p.dist2(city)),
                |b| math::sqrt(p.dist2(b.p)) - d.home * math::sqrt(p.dist2(city)),
            )
        };
        for share in d.rounds {
            let mut best = None;
            let mut least = f32::INFINITY;
            let mut n = 0;
            for _ in 0..lots.len().min(d.tries * d.spots) {
                let a = lots[dice.pick(lots.len())];
                if !a.clear(s, r, k, share, city) || !a.leads(self, r, k, city, share < 0.5) {
                    continue;
                }
                let c = cost(a.p);
                if c < least {
                    least = c;
                    best = Some(a);
                }
                n += 1;
                if n == d.spots {
                    break;
                }
            }
            if best.is_some() {
                return best;
            }
        }
        None
    }
    fn raise_at(&mut self, r: &Rules, k: usize, terrain: &Ground) -> bool {
        let Some(lot) = self.place_lair(r, k, terrain) else { return false };
        let (p, vertical) = (lot.p, lot.turn);
        let yaw = Lot::facing(p, self.city_of_seal()).1;
        let seat = self.s.seal.seat.unwrap();
        let row = r.unsealed.seal.sites[k].site;
        let d = &r.buildings[row];
        let (w, h) = d.dims(vertical);
        let id = self.s.next();
        self.s.sites.push(Site {
            seat,
            id,
            k: row,
            p,
            vertical,
            hp: d.hp,
            shell: Some(Shell::new(r, d.hp)),
            ..Default::default()
        });
        // Match the inclusive -half-1 .. +half+1 tree sweep, including the door cell.
        for i in footprint(p, (w + 3, h + 3)) {
            if let Some(j) = self.field.trees[i].take() {
                self.s.trees[j].stock = 0;
                self.field.cells[i] = 0;
            }
        }
        for i in footprint(p, (w, h)) {
            self.field.cells[i] = id;
        }
        self.field.glances.forget();
        let c = &mut self.s.seal.lairs[k];
        c.site = id;
        c.sunken = 0;
        c.seen = 0;
        c.p = p;
        c.yaw = yaw;
        c.rose = self.s.step;
        c.sank = 0;
        let rebuilt = self.s.step.saturating_sub(self.s.seal.freed.max(self.s.journey.rewound)) > HZ;
        self.s.emit(Event::Dispatch(Notice::Lair { row: k, gold: 0, up: true, rebuilt }));
        true
    }
    fn clear_doors(&mut self, r: &Rules) {
        self.field.rebuild(&self.s, r);
        let n = self.s.width();
        for u in &mut self.s.units {
            if !u.alive() || !self.s.seal.lairs.iter().any(|c| c.site != 0 && self.field.cells[u.pos.cell()] == c.site)
            {
                continue;
            }
            if let Some(q) = self.field.opening_if(u.pos, |p| p.in_grid(n)) {
                u.prev = q;
                u.pos = q;
            }
        }
        self.changed = true;
    }
    pub(super) fn raise_missing(&mut self, r: &Rules) {
        let ground = Ground::scan(self, &r.unsealed.seal);
        let mut raised = false;
        for k in 0..self.s.seal.lairs.len() {
            let c = &self.s.seal.lairs[k];
            if c.site == 0 && (c.dead == 0 || c.who != 0) {
                raised |= self.raise_at(r, k, &ground);
            }
        }
        if raised {
            self.clear_doors(r)
        }
    }
    pub(super) fn rebuild_lair(&mut self, r: &Rules, k: usize) -> bool {
        if !self.raise_at(r, k, &Ground::scan(self, &r.unsealed.seal)) {
            return false;
        }
        self.clear_doors(r);
        true
    }
}
