//! Scripted attacks, tides and weather at campaign dusk. A split front fires a map event only once.
use super::*;
use crate::{
    frontier::defs::{Kind, Layer},
    game::Sim,
    math,
};
use std::f32::consts::TAU;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Zone {
    x: f32,
    z: f32,
    r: f32,
    z_spd: f32,
    s_spd: f32,
}
#[derive(Deserialize, Copy, Clone, PartialEq)]
#[serde(rename_all = "lowercase")]
enum Spot {
    Sides,
    Mine,
    Shore,
}
#[derive(Deserialize, Default, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
enum Sky {
    #[default]
    Clear,
    Blizzard,
    Tide,
}
#[derive(Deserialize)]
pub struct Omen {
    first: u32,
    period: u32,
    pub title: String,
    text: String,
    #[serde(default)]
    clear: String,
    #[serde(default)]
    weather: Sky,
    #[serde(default)]
    spawns: Vec<Surge>,
}
impl Omen {
    pub fn due(&self, n: u32) -> bool {
        n == self.first || (n > self.first && self.period != 0 && (n - self.first).is_multiple_of(self.period))
    }
}
#[derive(Deserialize)]
struct Surge {
    unit: UnitKind,
    n: u32,
    at: Spot,
}
#[derive(Copy, Clone, Default, Serialize, Deserialize, PartialEq)]
pub struct Vigil {
    wave: u32,
    pub blizzard: bool,
    pub tide: bool,
}
impl Layer {
    pub(crate) fn valid_nights(&self, r: &Rules) -> bool {
        self.zones.len() <= 32
            && self.zones.iter().all(|z| {
                P(z.x, z.z).inside()
                    && (0.1..=256.).contains(&z.r)
                    && [z.z_spd, z.s_spd].iter().all(|n| (0.01..=2.).contains(n))
            })
            && self.nights.len() <= 64
            && self.nights.iter().all(|o| {
                o.first > 0
                    && !o.title.is_empty()
                    && !o.text.is_empty()
                    && (o.weather != Sky::Tide || !self.zones.is_empty())
                    && o.spawns.len() <= 16
                    && o.spawns.iter().all(|a| {
                        (1..=512).contains(&a.n)
                            && a.unit.index() < r.units.len()
                            && matches!(a.unit, UnitKind::WALKER | UnitKind::RUNNER | CHAMPION)
                            && (a.at != Spot::Shore || !self.zones.is_empty())
                    })
            })
    }
    fn vigil(&self, wave: u32) -> Option<Vigil> {
        let mut watch = None;
        for o in self.nights.iter().filter(|o| o.due(wave)) {
            let w = watch.get_or_insert(Vigil { wave, ..Vigil::default() });
            w.blizzard |= o.weather == Sky::Blizzard;
            w.tide |= o.weather == Sky::Tide;
        }
        watch
    }
}
impl State {
    pub(crate) fn valid_vigil(&self, r: &Rules) -> bool {
        let Some(v) = self.land.vigil else { return true };
        self.trip.is_some_and(|t| r.maps[t.key].layer.vigil(v.wave) == Some(v))
            && self.waves.iter().any(|w| w.number == v.wave || w.number.checked_add(1) == Some(v.wave))
    }
    pub(crate) fn tidal_speed(&self, r: &Rules, u: &Body) -> f32 {
        let Some(t) = self.trip else { return 1. };
        r.maps[t.key]
            .layer
            .zones
            .iter()
            .filter(|z| u.pos.dist2(P(z.x, z.z)) <= z.r * z.r)
            .map(|z| if self.teams.guided(u.seat) { z.s_spd } else { z.z_spd })
            .fold(1., f32::min)
    }
    pub(crate) fn dusk(&self, r: &Rules) -> Option<(usize, u32)> {
        self.waves
            .iter()
            .enumerate()
            .filter_map(|(i, w)| {
                if self.last_wave(r, w.number) {
                    Some((i, w.number))
                } else if r.preset.day_cycle.is_none()
                    && w.next.saturating_sub(self.step) <= ticks(r.climate.night.dusk)
                {
                    Some((i, w.number + 1))
                } else if w.number > 0 && self.step < w.start + ticks(r.climate.night.len) {
                    Some((i, w.number))
                } else {
                    None
                }
            })
            .max_by_key(|&(_, n)| n)
    }
}
impl Sim {
    pub(crate) fn night_events(&mut self, r: &Rules) {
        let Some(t) = self.s.trip else { return };
        let layer = &r.maps[t.key].layer;
        if layer.nights.is_empty() {
            return;
        }
        let active = self.s.dusk(r);
        let old = self.s.land.vigil;
        if old.map(|w| w.wave) == active.map(|(_, n)| n) {
            return;
        }
        if let Some(w) = old {
            for (row, o) in layer.nights.iter().enumerate().filter(|(_, o)| o.due(w.wave)) {
                if !o.clear.is_empty() {
                    self.s.emit(Event::Dispatch(Notice::Night { row, wave: w.wave, dawn: true, count: 0 }))
                }
            }
            self.s.land.vigil = None;
        }
        let Some((i, wave)) = active else { return };
        let Some(now) = layer.vigil(wave) else { return };
        self.s.land.vigil = Some(now);
        let seat = self.s.mode.waves[i].seat;
        for (row, o) in layer.nights.iter().enumerate().filter(|(_, o)| o.due(wave)) {
            let start = self.s.units.len();
            for action in &o.spawns {
                self.night_spawn(r, seat, layer, action, wave)
            }
            let count = (self.s.units.len() - start) as u32;
            self.s.emit(Event::Dispatch(Notice::Night { row, wave, dawn: false, count }))
        }
    }
    fn mine_raid(&mut self, r: &Rules, seat: SeatId, l: &Layer, a: &Surge, wave: u32) {
        for (i, d) in l.sites.iter().enumerate().filter(|(_, d)| d.kind == Kind::Mine) {
            for id in crate::seats::members(self.s.teams.bases) {
                if !self.s.teams.hostile(seat, id) || !self.s.seats[id].frontier.claims[i].own {
                    continue;
                }
                let guarded =
                    self.s.units.iter().any(|u| u.seat == id && u.alive() && u.pos.dist2(d.p()) <= d.reach * d.reach);
                if !guarded {
                    let c = &mut self.s.seats[id].frontier.claims[i];
                    c.own = false;
                    c.progress = 0.;
                }
                for _ in 0..a.n {
                    self.night_unit(r, seat, a.unit, d.p(), wave)
                }
            }
        }
    }
    fn night_spawn(&mut self, r: &Rules, seat: SeatId, l: &Layer, a: &Surge, wave: u32) {
        match a.at {
            Spot::Mine => self.mine_raid(r, seat, l, a, wave),
            Spot::Shore => {
                for z in &l.zones {
                    for _ in 0..a.n {
                        self.night_unit(r, seat, a.unit, P(z.x, z.z), wave)
                    }
                }
            }
            Spot::Sides => {
                let targets = self.s.alive_cities().filter(|&id| self.s.teams.hostile(seat, id)).collect::<Vec<_>>();
                if targets.is_empty() {
                    return;
                }
                for j in 0..a.n {
                    let town = targets[j as usize % targets.len()];
                    let side = (self.s.streams.map.unit() * 4.) as usize;
                    let roll = self.s.streams.map.unit();
                    let row =
                        if self.s.combined() { self.city_lane(r, town, side) } else { self.field.lanes.row(side) };
                    if row.is_empty() {
                        continue;
                    }
                    let p = row[(roll * row.len() as f32) as usize];
                    self.night_unit(r, seat, a.unit, p, wave);
                }
            }
        }
    }
    pub(super) fn night_unit(&mut self, r: &Rules, seat: SeatId, k: UnitKind, p: P, wave: u32) {
        if self.s.units.len() >= MAX_BODIES {
            return;
        }
        let [lo, hi] = r.dispatch.radius;
        let reached = |f: &crate::space::Field, q: P| q.inside() && f.dist[q.cell()] != u16::MAX;
        let road = reached(&self.field, p);
        for _ in 0..r.dispatch.tries {
            let dice = &mut self.s.streams.map;
            let yaw = dice.unit() * TAU;
            let dist = lo + dice.unit() * (hi - lo);
            let at = p.offset(dist * math::cos(yaw), dist * math::sin(yaw));
            // A free pocket between the trees has no way out: nobody there would ever reach the fight or let it end.
            if !self.s.inside(at) || !self.field.free(at) || road && !reached(&self.field, at) {
                continue;
            }
            self.s.spawn(r, seat, k, at, false);
            if r.units[k].scales_with_waves {
                let scale = self.s.wave_growth(r).0;
                let u = self.s.units.last_mut().unwrap();
                u.growth = wave.saturating_sub(1) as f32;
                u.max = r.units[k].hp * (1. + scale * u.growth) * r.preset.zombie_hp;
                u.hp = u.max;
            }
            break;
        }
    }
}
