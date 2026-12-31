//! The troops whose recipe holds their technique. Aim is locked on wind-up and contact is tested in world space,
//! even if the chosen victim has gone. Only directors that trained a soldier need a cooldown entry.
use super::*;

#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Power {
    /// The share of its health a trained soldier has at difficulty 1, all of it at most.
    pub health: f32,
    pub difficulty: f32,
    pub siege: f32,
    pub max_sunder: f32,
    pub sunder_time: f32,
}
impl Power {
    pub(super) fn valid(&self) -> bool {
        [self.health, self.difficulty, self.siege].iter().all(|x| (0.01..=1.).contains(x))
            && [self.max_sunder, self.sunder_time].iter().all(|x| (0.01..=60.).contains(x))
    }
    /// Those the wider camp trains are weaker in the easier matches.
    pub(super) fn enlist(&self, u: &mut Body, difficulty: f32) {
        u.max *= (self.health * difficulty).min(1.);
        u.hp = u.max;
    }
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Technique {
    name: String,
    cooldown: f32,
    duration: f32,
    contact: Vec<f32>,
    radius: f32,
    damage: f32,
    sunder: f32,
    stun: f32,
    basic: f32,
    basic_radius: f32,
}
impl Technique {
    pub(super) fn valid(&self, r: &Rules, k: UnitKind) -> bool {
        !self.name.trim().is_empty()
            && (0.1..=10.).contains(&self.duration)
            && (self.duration..=120.).contains(&self.cooldown)
            && (0.01..=10000.).contains(&self.damage)
            && [self.radius, self.basic_radius].iter().all(|d| (0.01..=24.).contains(d))
            && (0.0..=r.colony.legion.max_sunder).contains(&self.sunder)
            && (0.0..=20.).contains(&self.stun)
            && (DT..r.units[k].rate).contains(&self.basic)
            && (1..=8).contains(&self.contact.len())
            && self.contact.windows(2).all(|e| ticks(e[0]) < ticks(e[1]))
            && self.contact.iter().all(|&at| (DT..self.duration).contains(&at))
    }
    fn length(&self, r: &Rules, u: &Body, special: bool) -> u32 {
        ticks(if special { self.duration } else { r.units[u.k].rate }).max(1)
    }
}
impl Rules {
    fn technique(&self, k: UnitKind) -> &Technique {
        self.colony.factories.of(k).and_then(|f| f.attack.as_ref()).expect("validated workshop product")
    }
    /// It fights by the technique of its recipe. The other troops of the camp have a book of their own moves.
    #[inline]
    pub(crate) fn workshop_troop(&self, k: UnitKind) -> bool {
        self.colony.factories.of(k).is_some_and(|f| f.attack.is_some())
    }
}
#[derive(Serialize, Deserialize, Clone, Copy, Default)]
pub(super) struct Casting {
    ready: u32,
    special: bool,
    reach: f32,
}
impl Casting {
    pub(super) fn valid(&self, r: &Rules, s: &State, seat: SeatId, id: u32) -> bool {
        self.ready < 100_000_000
            && (0.0..=128.).contains(&self.reach)
            && s.units.iter().find(|u| u.id == id).is_none_or(|u| u.seat == seat && r.workshop_troop(u.k))
    }
}
impl State {
    fn legion_cast(&self, u: &Body) -> Option<Casting> {
        self.seats[u.seat].colony.as_ref()?.casts.get(&u.id).copied()
    }
    pub(crate) fn legion_pose(&self, r: &Rules, u: &Body) -> Option<(f32, f32)> {
        if u.windup == 0 {
            return None;
        }
        let cast = self.legion_cast(u)?;
        let steps = r.technique(u.k).length(r, u, cast.special);
        let speed = 19. / steps as f32;
        Some((if cast.special { 80. } else { 20. } + speed * steps.saturating_sub(u.windup) as f32, speed))
    }
}
impl Sim {
    pub(crate) fn legion_start(&mut self, r: &Rules, u: &mut Body, at: P) -> bool {
        let aim = if u.target_site {
            self.s.sites.iter().find(|b| b.id == u.victim).map_or(at, |b| b.edge(r, u.pos))
        } else {
            at
        };
        let Some(c) = self.s.seats[u.seat].colony.as_mut() else { return false };
        let d = r.technique(u.k);
        let cast = c.casts.entry(u.id).or_default();
        cast.special = cast.ready <= self.s.step;
        if cast.special {
            cast.ready = self.s.step + ticks(d.cooldown)
        }
        cast.reach = math::sqrt(u.pos.dist2(aim));
        u.yaw = u.pos.aim(aim);
        u.windup = d.length(r, u, cast.special);
        u.cool = self.s.step + u.windup;
        true
    }
    pub(crate) fn legion_advance(&mut self, r: &Rules, u: &mut Body) -> bool {
        let Some(cast) = self.s.legion_cast(u) else { return false };
        let d = r.technique(u.k);
        u.windup -= 1;
        let elapsed = d.length(r, u, cast.special).saturating_sub(u.windup);
        let hit = if cast.special { d.contact.iter().any(|&t| ticks(t) == elapsed) } else { ticks(d.basic) == elapsed };
        if hit {
            self.as_seat(u.seat, |g| g.legion_strike(r, u, d, cast));
        }
        true
    }
    fn legion_strike(&mut self, r: &Rules, source: &Body, d: &Technique, cast: Casting) {
        let p = source.pos.along(source.yaw, cast.reach);
        let unit = &r.units[source.k];
        let pow = &r.colony.legion;
        let t = self.s.step;
        let (radius, amount) = if cast.special { (d.radius, d.damage) } else { (d.basic_radius, unit.damage) };
        let power = amount * (pow.difficulty * self.s.difficulty).min(1.) * self.s.rage(r);
        let area = math::square(radius);
        for i in 0..self.s.units.len() {
            let mut target = self.s.units[i];
            if !target.alive()
                || !self.s.enemy(target.seat)
                || self.near.cloaked[target.seat.index()] == target.id
                || p.dist2(target.pos) > area
            {
                continue;
            }
            if cast.special && !self.protected(&target) {
                if d.stun > 0. {
                    target.stun = target.stun.max(t + ticks(d.stun))
                }
                if d.sunder > 0. {
                    let old = self.s.seats[target.seat].rended.entry(target.id).or_default();
                    let loss = if old.0 > t { old.1 } else { 0. };
                    *old = (t + ticks(pow.sunder_time), (loss + d.sunder).min(pow.max_sunder));
                }
            }
            let spec = self.s.actor_spec(r, target.k);
            let extra = self.stats(r, &target).armor - spec.armor;
            let damage = power * (1. + source.growth * self.s.wave_growth(r).1) * self.s.guard_factor(r, &target);
            let dealt = r.damage(damage, unit.attack, spec, extra);
            target.hit = t;
            target.credit = Some(source.seat);
            target.wound(r, t, dealt, false, &mut self.s.events);
            if !target.alive() && !target.hero() {
                self.s.feed(r, source.seat, target.seat, r.units[target.k].pop * r.colony.troops.feed_pop);
            }
            self.s.units[i] = target;
        }
        self.s.damage_sites(r, unit.attack, power * pow.siege, |b| p.dist2(b.edge(r, p)) <= area);
        self.s.emit(Event::Melee);
    }
}
