//! Legendary casts and ground effects keep their own impact positions and game time.
use super::*;
pub const QUAKE: usize = 0;
pub const BASTION: usize = 1;
pub const TEMPEST: usize = 2;
pub const GALE: usize = 3;
pub const RIME: usize = 4;
pub const GLACIER: usize = 5;
pub const THUNDER: usize = 6;
pub const SPLIT: usize = 7;
pub const EMBER: usize = 8;
pub const CORPSE: usize = 9;
pub const DAWNPLATE: usize = 10;
pub const CLOAK: usize = 11;
pub const RIFT: usize = 21;
pub const RESOLVE: usize = 22;
pub const CYCLONE: usize = 23;
pub const MIRROR: usize = 24;
pub const MARROW: usize = 25;
pub const DRAKE: usize = 26;
#[derive(Serialize, Deserialize, Clone, Copy)]
pub struct Trace {
    pub key: usize,
    pub until: u32,
    pub p: P,
    pub r: f32,
    pub dmg: f32,
}
#[derive(Serialize, Deserialize, Clone, Default)]
pub struct Relics {
    pub traces: Vec<Trace>,
    pub aegis: u32,
    pub storm: u32,
    pub guard: bool,
    pub waves: Vec<super::awaken::Wave>,
}
impl Relics {
    pub fn valid(&self, t: u32) -> bool {
        self.traces.len() <= 256
            && self
                .traces
                .iter()
                .all(|f| matches!(f.key, RIFT | MIRROR | DRAKE) && f.until >= t && f.r > 0. && f.r < 100.)
            && self.waves.len() <= 64
            && self.waves.iter().all(|w| w.valid(t))
    }
    pub fn pace(&self, r: &Rules, p: P, mut v: f32) -> f32 {
        for f in &self.traces {
            if f.key != MIRROR && p.dist2(f.p) <= f.r * f.r {
                v = v.min(1. - r.stores.legends[f.key].slow)
            }
        }
        v
    }
}
impl State {
    pub fn relic(&self, k: usize) -> bool {
        self.seats[self.acting].leader.id > 0 && self.seats[self.acting].kit.mods.has(k)
    }
    pub fn fort_factor(&self, r: &Rules, seat: SeatId) -> f32 {
        if self.seats[seat].leader.id > 0 && self.seats[seat].kit.mods.sets[1] >= 2 {
            r.stores.sets[1].bld_take
        } else {
            1.
        }
    }
    pub fn guard_factor(&self, r: &Rules, u: &Body) -> f32 {
        if self.seats[u.seat].leader.id == 0 {
            return 1.;
        }
        if u.id == self.seats[u.seat].leader.id && self.seats[u.seat].leader.relics.aegis > self.step {
            return r.stores.legends[DAWNPLATE].take;
        }
        if u.k == GHOUL && self.seats[u.seat].kit.mods.sets[3] >= 2 {
            return r.stores.sets[3].take;
        }
        1.
    }
    pub fn relic_zone(&mut self, r: &Rules, key: usize, p: P, radius: f32, power: f32) {
        let d = &r.stores.legends[key];
        let age = if key == MIRROR { d.delay } else { d.dur };
        let until = self.step + ticks(age);
        if self.seats[self.acting].leader.relics.traces.len() >= 256 {
            return;
        }
        self.seats[self.acting].leader.relics.traces.push(Trace { key, until, p, r: radius, dmg: power });
        if let Some(skill) = ground_action(key) {
            self.action(skill, p, p, radius, age)
        }
    }
}
impl Sim {
    pub(super) fn relic_step(&mut self, r: &Rules) {
        let t = self.s.step;
        let h = &self.s.seats[self.s.acting].leader;
        let wall = &r.stores.sets[1];
        self.s.seats[self.s.acting].leader.relics.guard = h.id != 0
            && self.s.seats[self.s.acting].kit.mods.sets[1] >= 3
            && self.s.sites.iter().any(|b| {
                self.s.friendly(b.seat)
                    && matches!(b.k, Building::WOOD | Building::STONE | Building::GATE)
                    && b.hp > 0.
                    && (b.p.0 - h.p.0).abs().max((b.p.1 - h.p.1).abs()) <= wall.wall_r
            });
        if self.s.seats[self.s.acting].leader.ward == t
            && self.s.relic(RESOLVE)
            && let Some(&j) = self.near.index_of(&self.s.seats[self.s.acting].leader.id)
        {
            let h = &self.s.seats[self.s.acting].leader;
            let lv = r.stores.legends[RESOLVE].min_lv.max(usize::from(h.skills[0])) - 1;
            self.release(r, j, Cast { skill: STOMP, lv, target: h.p, ..Cast::default() });
        }
        for j in (0..self.s.seats[self.s.acting].leader.relics.traces.len()).rev() {
            let a = self.s.seats[self.s.acting].leader.relics.traces[j];
            if a.until > t {
                continue;
            }
            self.s.seats[self.s.acting].leader.relics.traces.swap_remove(j);
            if a.key == MIRROR {
                self.area(r, a.p, a.r, Strike::new(r, WINDWALK, a.dmg));
                self.s.action(Act::Mirror, a.p, a.p, a.r, 0.42);
            }
        }
        self.advance_waves(r);
    }
    pub(super) fn relic_cast(&mut self, r: &Rules, i: usize, key: usize, p: P, q: P, v: Rank) {
        let d = &r.stores.legends;
        let t = self.s.step;
        match key {
            FLARE if self.s.relic(EMBER) => {
                let start = t + ticks(v.dur);
                self.s.seats[self.s.acting].leader.zones.push(FieldSpell {
                    skill: FLARE,
                    next: start,
                    end: start + ticks(d[EMBER].dur),
                    p: q,
                    range: v.r,
                    power: d[EMBER].dps * v.tick,
                    burn: 0.,
                    stun: 0.,
                });
            }
            DAWN if self.s.relic(DAWNPLATE) => {
                self.s.seats[self.s.acting].leader.relics.aegis = t + ticks(d[DAWNPLATE].ward)
            }
            STOMP if self.s.relic(RIFT) => self.s.relic_zone(r, RIFT, p, v.r, 0.),
            BULWARK | UNBOWED if self.s.relic(BASTION) => {
                self.s.units[i].heal(d[BASTION].heal);
                self.s.action(Act::Drink, p, p, 1.44, 0.64);
            }
            DASH if self.s.relic(GALE) => self.relic_burst(r, GALE, DASH, q),
            NOVA if self.s.relic(GLACIER) => self.relic_burst(r, GLACIER, NOVA, q),
            STORM => self.s.seats[self.s.acting].leader.relics.storm = 0,
            _ => (),
        }
    }
    fn relic_burst(&mut self, r: &Rules, k: usize, spell: usize, q: P) {
        let d = &r.stores.legends[k];
        self.area(r, q, d.r, Strike::new(r, spell, d.dmg));
        self.s.action(if k == GLACIER { Act::FrostTip } else { Act::WindNova }, q, q, d.r, 0.74);
    }
    pub(super) fn relic_kills(&mut self, r: &Rules, n: u32) {
        if n == 0 {
            return;
        }
        let t = self.s.step;
        if self.s.relic(CYCLONE) && self.s.seats[self.s.acting].leader.storm > t {
            let d = &r.stores.legends[CYCLONE];
            let h = &mut self.s.seats[self.s.acting].leader;
            let more = ticks(d.step * n as f32).min(ticks(d.max).saturating_sub(h.relics.storm));
            h.storm += more;
            h.relics.storm += more;
            if let Some(a) = &mut h.cast
                && a.skill == STORM
            {
                a.end += more
            }
            self.s.emit(Event::Extended { seat: self.s.acting, extra: more });
        }
        if self.s.relic(CORPSE) {
            self.corpse_bursts(r)
        }
        let d = &r.stores.growth;
        let mut dirty = false;
        let mut grew = false;
        for g in self.s.seats[self.s.acting].kit.slots[..6].iter_mut().flatten() {
            if let Some(v) = &mut g.grow
                && *v < d.per * d.cap
            {
                let before = *v / d.per;
                *v = (*v + n).min(d.per * d.cap);
                if *v == d.per * d.cap {
                    self.s.events.push(
                        t,
                        Event::Dispatch(crate::dispatch::Notice::Growth { seat: self.s.acting, base: g.base }),
                    );
                }
                dirty |= before != *v / d.per;
                grew = true;
            }
        }
        if grew {
            self.s.seats[self.s.acting].kit.touch()
        }
        if dirty {
            self.reset_gear(r)
        }
    }
    fn corpse_bursts(&mut self, r: &Rules) {
        let d = &r.stores.legends[CORPSE];
        let mut list = vec![];
        for j in 0..self.s.units.len() {
            let u = &self.s.units[j];
            if u.credit == Some(self.s.acting) && u.slain && !u.alive() && u.age == 0 {
                let p = u.pos;
                if self.s.streams.combat.unit() < d.chance {
                    list.push(p)
                }
            }
        }
        for p in list {
            self.area(r, p, d.r, Strike::magic(r, d.dmg));
            self.s.action(Act::Burst, p, p, d.r, 0.53)
        }
    }
}
