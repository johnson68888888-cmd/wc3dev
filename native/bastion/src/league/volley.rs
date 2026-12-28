//! Headless diagnostics for a siege. Count shots on launch, outside the AI and the simulation clock.
//! The observer can see both lines. None of this information is available to a commander.
use super::*;
use crate::seats::members;
use serde::Serialize;

#[derive(Default, Serialize)]
pub(super) struct Volley {
    mortar: Targets,
    sniper: Targets,
    peak_near: usize,
    peak_battery: usize,
}

#[derive(Default, Serialize)]
struct Targets {
    keep: u32,
    defense: u32,
    economy: u32,
    troops: u32,
    near: u32,
    firing_line: u32,
    center_hidden: u32,
}

impl Volley {
    fn count(&mut self, g: &Sim, r: &Rules, m: &Missile) {
        let counter = match m.kind {
            Projectile::Mortar => &mut self.mortar,
            Projectile::Snipe => &mut self.sniper,
            _ => return,
        };
        let s = &g.s;
        if let Some(b) = s.sites.iter().find(|b| b.id == m.id) {
            if b.k == CC {
                counter.keep += 1
            } else if b.defensive(r) {
                counter.defense += 1
            } else {
                counter.economy += 1
            }
        } else {
            counter.troops += 1;
        }
        let Some(&i) = g.near.index_of(&m.shooter) else { return };
        let Some(u) = s.units.get(i).filter(|u| u.id == m.shooter) else { return };
        let reach = g.stats(r, u).range;
        for town in members(s.teams.foes(m.seat) & s.teams.bases) {
            let Some(b) = s.base(town) else { continue };
            let distance = b.edge(r, m.src).dist2(m.src);
            if distance <= crate::math::square(r.siege.near) {
                counter.near += 1;
                if distance <= reach * reach {
                    counter.firing_line += 1;
                    let eyes = &s.seats[m.seat].eyes;
                    if crate::world::vision::shade(b.p, s.width(), eyes.n, &eyes.mask) != 255 {
                        counter.center_hidden += 1;
                    }
                }
                break;
            }
        }
    }
    fn sample(&mut self, s: &State, id: SeatId, radius: f32) {
        for rival in members(s.teams.foes(id) & s.teams.bases) {
            let Some(b) = s.base(rival) else { continue };
            let mut near = 0;
            let mut guns = 0;
            for u in s.units.iter().filter(|u| u.seat == id && u.alive()) {
                if u.pos.dist2(b.p) <= crate::math::square(radius) {
                    near += 1;
                    guns += usize::from(u.k == UnitKind::MORTAR);
                }
            }
            self.peak_near = self.peak_near.max(near);
            self.peak_battery = self.peak_battery.max(guns);
        }
    }
}
pub(super) fn observe(g: &Sim, r: &Rules, seats: &mut [watch::Stats]) {
    let s = &g.s;
    if !s.opposing_sites() {
        return;
    }
    for m in &s.shots {
        if m.fired == s.step && m.seat.in_set(s.teams.bases) {
            seats[m.seat.index()].volleys.count(g, r, m)
        }
    }
    if s.step.is_multiple_of(HZ) {
        for id in members(s.teams.bases) {
            seats[id.index()].volleys.sample(s, id, r.siege.near);
        }
    }
}
