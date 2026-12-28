//! Ownership has one authoritative clock. Navigation and presentation are derived from it.
use crate::math;
use crate::{game::Sim, model::*};
use serde::{Deserialize, Serialize};
pub mod defs;
use defs::*;
mod benefit;
mod camps;
mod contracts;
mod domains;
mod travel;

#[derive(Serialize, Deserialize, Clone, Default)]
pub struct Territory {
    #[serde(default)]
    pub lodge: bool,
    pub claims: Vec<Claim>,
    #[serde(default, skip_serializing_if = "domains::Conquests::empty")]
    pub won: domains::Conquests,
}
#[derive(Serialize, Deserialize, Clone, Copy, Default)]
pub struct Claim {
    pub own: bool,
    pub progress: f32,
    pub ready: u32,
}
#[derive(Serialize, Deserialize, Clone, Copy, Default)]
pub struct Garrison {
    pub home: P,
    pub left: u16,
    pub chief: u32,
}
impl State {
    pub fn frontier_valid(&self, r: &Rules) -> bool {
        let land = &self.seats[self.acting].frontier;
        let Some(map) = self.trip.map(|t| &r.maps[t.key].layer) else {
            return land.claims.is_empty()
                && land.won.empty()
                && self.camps.is_empty()
                && self.units.iter().all(|u| u.camp == 0 && u.portal == 0);
        };
        if !land.won.valid(&map.domains) || land.claims.len() != map.sites.len() || self.camps.len() != map.camps.len()
        {
            return false;
        }
        let mut sizes = vec![0; map.camps.len()];
        for u in &self.units {
            if u.portal as usize > map.sites.len() || (u.portal > 0 && (!self.teams.guided(u.seat) || u.goal.is_none()))
            {
                return false;
            }
            if u.camp == 0 {
                continue;
            }
            let Some(total) = sizes.get_mut(u.camp as usize - 1) else { return false };
            if Some(u.seat) != self.mode.guards || !(0.1..=10.).contains(&u.power) {
                return false;
            }
            *total += u.alive() as usize;
        }
        self.camps.iter().zip(sizes).all(|(g, n)| self.inside(g.home) && n == g.left as usize)
            && land.claims.iter().zip(&map.sites).all(|(c, d)| {
                (0.0..=1.).contains(&c.progress)
                    && (!c.own || d.kind != Kind::Seat)
                    && c.ready <= self.step + ticks(120.)
            })
    }
    pub fn known(&self, d: &Landmark) -> bool {
        if self.shade(d.p()) > 0 {
            return true;
        }
        if !d.hall {
            return false;
        }
        d.boxes.first().is_some_and(|b| {
            let (x, z) = ((b.w + 1) as f32, (b.h + 1) as f32);
            [(x, 0.), (-x, 0.), (0., z), (0., -z)].iter().any(|&(x, z)| self.shade(d.p().offset(x, z)) > 0)
        })
    }
    fn sentries(&self, d: &Landmark) -> u16 {
        self.camps.get(d.watch as usize).map_or(0, |g| g.left)
    }
    pub fn outposts(&self, r: &Rules) -> Vec<[i32; 4]> {
        let Some(t) = self.trip else { return vec![] };
        r.maps[t.key]
            .layer
            .sites
            .iter()
            .zip(&self.seats[self.acting].frontier.claims)
            .map(|(d, c)| {
                if !self.known(d) {
                    return [-1, 0, 0, 0];
                }
                [
                    c.own as i32,
                    math::round(c.progress * 100.) as i32,
                    self.sentries(d) as i32,
                    c.ready.saturating_sub(self.step) as i32,
                ]
            })
            .collect()
    }
    /// The horde's own camps in the wild: place, strength, and -1 unseen, 0 cleared, 1 guarded.
    pub fn dens(&self, r: &Rules) -> Vec<(f32, f32, usize, i32)> {
        let Some(t) = self.trip else { return vec![] };
        let rows = self.camps.iter().zip(&r.maps[t.key].layer.camps);
        rows.filter(|(_, c)| c.wild.is_none() && c.hall.is_none())
            .map(|(g, c)| {
                let state = if self.shade(g.home) > 0 { i32::from(g.left > 0) } else { -1 };
                (g.home.0, g.home.1, c.tier, state)
            })
            .collect()
    }
    pub fn barriers(&self, r: &Rules, mut block: impl FnMut(usize)) {
        let Some(t) = self.trip else { return };
        for (i, d) in r.maps[t.key].layer.sites.iter().enumerate() {
            if d.kind == Kind::Cache && !d.hall && self.claimed(i) {
                continue;
            }
            for b in &d.boxes {
                for z in -b.h..=b.h {
                    for x in -b.w..=b.w {
                        block(d.p().offset((x + b.x) as f32, (z + b.z) as f32).cell())
                    }
                }
            }
        }
    }
    pub fn claimed(&self, i: usize) -> bool {
        self.seats.0.iter().any(|a| a.frontier.claims[i].own)
    }
    pub fn frontier_income(&self, r: &Rules) -> [i32; 2] {
        let mut revenue = [0; 2];
        let Some(t) = self.trip else { return revenue };
        for (d, c) in r.maps[t.key].layer.sites.iter().zip(&self.seats[self.acting].frontier.claims) {
            if c.own {
                match d.kind {
                    Kind::Mine => revenue[0] += r.frontier.mine.gold,
                    Kind::Lumber => revenue[1] += r.frontier.lumber.wood,
                    _ => {}
                }
            }
        }
        revenue
    }
}
impl Sim {
    fn occupants(&self, p: P, radius: f32) -> (bool, bool) {
        let mut us = false;
        let mut them = false;
        self.near.visit(p, radius, |i| {
            let u = &self.s.units[i];
            if u.alive() && u.pos.dist2(p) <= radius * radius {
                if u.seat == self.s.acting {
                    us = true
                } else if self.s.enemy(u.seat) {
                    them = true
                }
            }
            !(us && them)
        });
        (us, them)
    }
    fn capture(&mut self, r: &Rules, d: &Landmark, c: &mut Claim) {
        if d.kind == Kind::Seat || d.kind == Kind::Cache && c.own {
            return;
        }
        let p = d.p();
        let (us, them) = self.occupants(p, d.reach);
        let clear = self.s.sentries(d) == 0;
        if d.kind == Kind::Cache {
            if us && clear {
                c.own = true;
                c.progress = 1.;
                self.changed |= !d.hall;
                self.reward(r, p, d.gold, d.drop);
            }
            return;
        }
        let before = c.own;
        let dt = r.frontier.every as f32 * DT;
        if us && !them && (clear || c.own) {
            c.progress += dt / r.frontier.take_t;
            if c.progress >= 1. - 1e-5 {
                c.progress = 1.;
                c.own = true
            }
        } else if !us && (them || !c.own) {
            c.progress -= dt / r.frontier.lose_t;
            if c.progress <= 1e-5 {
                c.progress = 0.;
                c.own = false
            }
        }
        if before != c.own {
            if c.own && r.buildings[contracts::LODGE].train.iter().any(|&key| r.units[key].origin == d.skin) {
                self.s.seats[self.s.acting].frontier.lodge = true;
            }
            self.s.action(if c.own { Act::Taken } else { Act::Overrun }, p, p, d.reach, 1.8);
        }
    }
    pub fn site_step(&mut self, r: &Rules) {
        let Some(t) = self.s.trip else { return };
        let check = self.s.step.is_multiple_of(r.frontier.every);
        for (i, d) in r.maps[t.key].layer.sites.iter().enumerate() {
            let mut c = self.s.seats[self.s.acting].frontier.claims[i];
            if d.kind == Kind::Tower && c.own && c.ready <= self.s.step {
                self.site_bolt(r, d.p(), &mut c)
            }
            if check {
                if c.own || !self.s.claimed(i) {
                    self.capture(r, d, &mut c);
                }
                if c.own && c.ready <= self.s.step {
                    self.benefit(r, d, &mut c)
                }
            }
            self.s.seats[self.s.acting].frontier.claims[i] = c;
        }
        if check {
            self.domain_step(r)
        }
    }
}
