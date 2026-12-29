//! Night and sight are derived from the wave clocks. A skipped wave is an immediate nightfall.
use crate::math;
use crate::space::reach::{Reach, gap};
pub mod defs;
mod enemies;
mod fire;
use crate::{game::Sim, model::*, research::*};
use defs::Climate;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
#[derive(Default, Clone, Serialize, Deserialize)]
pub struct Land {
    pub flame: BTreeMap<usize, Flame>,
    pub sterile: BTreeMap<usize, u32>,
    pub seed: u32,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub vigil: Option<crate::dispatch::Vigil>,
}
#[derive(Clone, Copy, Serialize, Deserialize)]
pub struct Flame {
    pub fuel: u16,
    pub safe: bool,
    pub tree: bool,
}
impl State {
    pub fn night(&self, r: &Rules) -> bool {
        self.waves.iter().any(|w| {
            self.last_wave(r, w.number)
                || (w.number > 0 && self.step < w.start + ticks(r.climate.night.len))
                || r.preset.day_cycle.is_none() && w.next.saturating_sub(self.step) <= ticks(r.climate.night.dusk)
        })
    }
    pub fn sight(&self, r: &Rules) -> f32 {
        self.weather(r).sight
            * if !self.night(r) {
                1.
            } else {
                let sight = if self.seats[self.acting].tech.active(BEACON) {
                    r.studies.fx.beacon.sight
                } else {
                    r.climate.night.sight
                };
                sight * r.legacy.trials.dark.at(self.journey.tier)
            }
    }
    pub fn rage(&self, r: &Rules) -> f32 {
        if self.night(r) { r.climate.night.dmg } else { 1. }
    }
    pub fn lit(&self, r: &Rules, p: P) -> bool {
        self.sites.iter().any(|b| {
            let d = self.seats[b.seat].tech.design(r, b.k);
            b.ready() && d.light && b.p.dist2(p) <= math::square(d.sight)
        }) || self.land.flame.contains_key(&p.cell())
    }
    pub fn environment_valid(&self) -> bool {
        self.land.flame.iter().all(|(c, v)| *c < SIDE * SIDE && v.fuel > 0)
            && self.land.sterile.keys().all(|c| *c < SIDE * SIDE)
    }
}
impl Sim {
    pub fn aim_at(&self, r: &Rules, p: P, reach: Reach, defend: u32) -> Option<usize> {
        let goal = self.near.nearest_for(
            r,
            &self.s.units,
            p,
            reach,
            self.s.teams.foes(self.s.acting),
            (defend, self.s.step),
        )?;
        let radius = reach.range * self.eyesight(r);
        let clear = |u: &Body, dist2: f32| gap(dist2, reach.body(r, u.k)) <= radius || self.s.lit(r, u.pos);
        let pos = self.s.units[goal].pos;
        if (!self.s.opposing_sites() || self.s.visible(pos))
            && clear(&self.s.units[goal], p.dist2(pos))
            && self.clear_shot(r, p, pos)
        {
            return Some(goal);
        }
        let mut best = reach.range;
        let mut found = None;
        self.near.visit(p, reach.range + reach.widest(r), |j| {
            let u = &self.s.units[j];
            let dist2 = p.dist2(u.pos);
            let d = gap(dist2, reach.body(r, u.k));
            if self.s.teams.hostile(self.s.acting, u.seat)
                && u.alive()
                && d <= best
                && (reach.min <= 0. || d >= reach.min)
                && clear(u, dist2)
                && (!self.s.opposing_sites() || self.s.visible(u.pos))
                && u.id != self.near.cloaked[u.seat.index()]
                && self.clear_shot(r, p, u.pos)
            {
                best = d;
                found = Some(j)
            }
            true
        });
        found
    }
}
impl crate::view::View {
    pub fn fire_marks(&mut self, g: &Sim, r: &Rules) {
        self.fires.clear();
        let mut add = |p: P, height: f32, h: f32, spread: f32, strength: f32| {
            if !g.s.visible(p) {
                return;
            }
            self.fires.extend_from_slice(&[
                1.,
                0.,
                0.,
                p.0,
                0.,
                1.,
                0.,
                g.height(p) + height,
                0.,
                0.,
                1.,
                p.1,
                h,
                spread,
                (p.cell() % 211) as f32 * 0.061,
                strength,
            ]);
        };
        for b in &g.s.sites {
            if b.ready() && b.k == BRAZIER {
                add(b.p, r.buildings[BRAZIER].height - 0.28, 1.15, 0.88, 1.)
            }
            if b.ready() && g.s.land.flame.contains_key(&b.p.cell()) {
                let d = g.s.seats[b.seat].tech.design(r, b.k);
                add(b.p, d.height * 0.55, d.height * 1.22, d.width as f32, 1.);
            }
        }
        if let Some(t) = g.s.trip {
            for d in &r.maps[t.key].layer.sites {
                let fire = match d.skin.as_str() {
                    "campfire" => &r.frontier.campfire,
                    "beacon" => &r.frontier.beacon_fire,
                    _ => continue,
                };
                add(d.p(), fire.height, fire.size, 2. * fire.spread + 0.3, 1.)
            }
        }
        for (&i, f) in &g.s.land.flame {
            let p = P::center(i);
            if f.tree {
                add(p, 0.25, 4.5, 2.35, (f.fuel as f32 / 6.).min(1.))
            } else if g.field.cells[i] == 0 {
                add(p, 0., 0.92, 1.43, (f.fuel as f32 / 3.).min(1.))
            }
        }
    }
}
