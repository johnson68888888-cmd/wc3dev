//! Melee windups and delayed area impacts use stable ids even when casualties remove packed rows.
use crate::math;
use crate::space::reach::gap;
use crate::strike::Aim;
use crate::targeting::Target;
use crate::{game::Sim, hero::Stats, model::*};
/// With fewer bodies the bounds of the cells cost more than they save.
const CROWD: usize = 1000;
#[derive(Clone, Copy)]
pub struct Launch {
    pub p: P,
    pub id: u32,
    pub kind: Projectile,
    pub stats: Stats,
    pub perch: f32,
}
impl Launch {
    pub fn soldier(u: Body, stats: Stats, d: &Spec) -> Self {
        Self { p: u.pos, id: u.id, kind: Projectile::for_skill(u.k, d.skill), stats, perch: 0. }
    }
}
impl Sim {
    pub fn impacts(&mut self, r: &Rules) {
        for j in (0..self.s.shots.len()).rev() {
            if self.s.shots[j].due > self.s.step {
                continue;
            }
            let m = self.s.shots.swap_remove(j);
            self.as_seat(m.seat, |g| g.impact(r, m));
        }
    }
    fn impact(&mut self, r: &Rules, m: Missile) {
        if m.kind == Projectile::Acid {
            self.acid_hit(r, m);
            return;
        }
        let mut credit = 0;
        if matches!(m.kind, Projectile::Flame | Projectile::Mortar | Projectile::Incendiary) {
            self.fireburst(r, m);
        }
        if m.splash > 0. {
            let tick = self.s.step;
            self.near.visit(m.dst, m.splash + r.widest, |i| {
                let u = &mut self.s.units[i];
                if self.s.teams.hostile(self.s.acting, u.seat) && gap(u.pos.dist2(m.dst), r.units[u.k].body) <= m.splash
                {
                    credit += u32::from(self.s.seats[self.s.acting].tech.munition(r, u, tick, m, &mut self.s.events));
                }
                true
            });
            self.s.damage_sites(r, m.attack, m.damage, |b| b.edge(r, m.dst).dist2(m.dst) <= m.splash * m.splash);
            self.s.emit(Event::Explosion(m.dst, m.kind));
        } else if let Some(&i) = self.near.index_of(&m.id)
            && self.s.enemy(self.s.units[i].seat)
        {
            let sure = m.kind == Projectile::Snipe && self.s.seats[self.s.acting].tech.active(crate::research::PIERCE);
            if m.kind == Projectile::Unit(HERO) && self.awake(r) {
                self.s.emit(Event::SunArrow { p: m.dst, landed: true });
            } else if m.due.saturating_sub(m.fired) == 1
                && let Projectile::Unit(k) = m.kind
                && k != UnitKind::GUNNER
            {
                self.s.emit(Event::WeaponContact(m.dst, k));
            }
            if !sure && self.s.streams.combat.unit() < r.units[self.s.units[i].k].evade {
                self.s.emit(Event::Evaded(self.s.units[i].pos));
            } else if m.kind.hero() {
                self.hero_hit(r, i, m)
            } else {
                credit = u32::from(self.s.seats[self.s.acting].tech.munition(
                    r,
                    &mut self.s.units[i],
                    self.s.step,
                    m,
                    &mut self.s.events,
                ));
            }
        } else if self.s.opposing_sites()
            && let Some(j) = self.s.sites.iter().position(|b| b.id == m.id)
        {
            self.s.strike_site(r, j, m.attack, m.damage);
        }
        self.promote(r, m.shooter, credit);
    }
    pub fn fire(&mut self, r: &Rules, d: &Spec, target: Target, launch: Launch) {
        let Launch { p: src, kind, stats, id, perch } = launch;
        let dst = target.contact(&self.s, r, src);
        let aim = target.id(&self.s);
        if self.s.opposing_sites()
            && id != 0
            && match target {
                Target::Unit(i) => self.s.teams.guided(self.s.units[i].seat),
                Target::Site(_) => true,
            }
        {
            self.s.tactics.incoming(aim, id, self.s.step + ticks(stats.rate));
        }
        let dist = math::sqrt(src.dist2(dst));
        let speed = d.shot.max(1.);
        let (damage, critical) = self.roll(r, stats, kind.hero());
        let damage = if !d.hand_to_hand() { damage * self.advantage(r, src, dst) } else { damage };
        let mut m = Missile {
            seat: self.s.acting,
            src,
            dst,
            high: d.high + perch,
            shooter: id,
            arc: if d.arc < 0. { (dist * r.flight.arc_per_m).min(r.flight.arc_max) } else { d.arc },
            due: self.s.step + ticks(dist / speed).max(1),
            fired: self.s.step,
            damage,
            critical,
            attack: d.attack,
            id: aim,
            splash: d.splash,
            kind,
        };
        if d.hand_to_hand() && perch == 0. {
            if critical && let Projectile::Unit(k) = kind {
                self.s.emit(Event::WeaponContact(src, k));
            }
            let i = match target {
                Target::Unit(i) => i,
                Target::Site(j) => {
                    self.s.strike_site(r, j, m.attack, m.damage);
                    if kind.hero() {
                        self.break_stealth(r, m)
                    }
                    self.s.emit(Event::Melee);
                    return;
                }
            };
            if kind.hero() {
                self.hero_hit(r, i, m)
            } else {
                if kind == Projectile::Unit(GHOUL) {
                    let frozen = self.s.frozen_host();
                    m.damage *= self.s.units[i].winter_hit(r, self.s.step, frozen, true);
                }
                let kill = self.s.seats[self.s.acting].tech.munition(
                    r,
                    &mut self.s.units[i],
                    self.s.step,
                    m,
                    &mut self.s.events,
                );
                if kill {
                    self.promote(r, id, 1)
                }
                if kind == Projectile::Unit(GHOUL) {
                    self.claw(r, i)
                }
            }
            self.s.emit(Event::Melee);
        } else {
            if kind == Projectile::Unit(HERO)
                && let Target::Unit(i) = target
            {
                self.additional_arrows(r, i, m)
            }
            self.s.shots.push(m);
            self.alert(r, src, d.noise);
            self.s.emit(Event::Shot(kind));
            if kind == Projectile::Snipe || kind == Projectile::Unit(UnitKind::GUNNER) {
                self.s.emit(Event::Ray(src, dst))
            }
        }
    }
    pub fn weapons(&mut self, r: &Rules) {
        self.s.tactics.expire(self.s.step);
        // Nobody changes his place before the march, so the bounds hold for every shot of this phase.
        if self.s.units.len() >= CROWD {
            self.near.mark_bounds(r, &self.s.units, self.s.step);
        }
        let before = self.s.acting;
        for i in 0..self.s.sites.len() {
            self.s.acting = self.s.sites[i].seat;
            self.battery(r, i)
        }
        for i in 0..self.s.units.len() {
            let u = self.s.units[i];
            if !u.alive() || !self.s.teams.guided(u.seat) {
                continue;
            }
            self.s.acting = u.seat;
            let t = self.s.step;
            if u.rise > t || u.stun > t {
                continue;
            }
            let stats = self.stats(r, &u);
            if u.hp < u.max {
                let rest = self.rest(r, &u);
                self.s.units[i].heal((stats.regen + rest) * DT)
            }
            if u.condition.casting > t
                || u.hero()
                    && (self.s.seats[self.s.acting].leader.busy() || self.s.seats[self.s.acting].leader.storm > t)
            {
                continue;
            }
            if !u.heal_off
                && r.units[u.k].skill == crate::rules::Skill::Heal
                && !self.s.band.hushed(u.id, t)
                && u.heal_ready.is_none_or(|at| t >= at)
                && (t + i as u32).is_multiple_of(r.ministry.think_ticks)
            {
                self.heal(r, i)
            }
            self.s.units[i].aim = self.poise(r, &u, u.id, u.pos, stats.range);
            if u.goal.is_some() || u.cool > self.s.step {
                continue;
            }
            let d = self.s.actor_spec(r, u.k);
            let target = if u.victim != 0 {
                self.marked_target(r, u.victim)
            } else {
                self.acquire(r, u.id, u.pos, stats.range, d)
            };
            if let Some(j) = target {
                let (id, yaw) = (j.id(&self.s), u.pos.aim(j.contact(&self.s, r, u.pos)));
                let me = &mut self.s.units[i];
                me.yaw = yaw;
                me.swing = self.s.step;
                me.cool = self.s.step + ticks(stats.rate);
                me.aim = Aim::at(id, me.cool, yaw);
                self.fire(r, d, j, Launch::soldier(u, stats, d));
                self.aura_heal(r, i);
            } else {
                self.s.units[i].cool = self.s.step + 3
            }
            self.near.update_mark(i, &self.s.units[i], self.s.step);
        }
        self.near.clear_bounds();
        self.s.acting = before;
    }
    // One patient per cast. World order breaks ties even when the cell is visited in reverse.
    fn heal(&mut self, r: &Rules, priest: usize) {
        let m = &r.ministry;
        let source = self.s.units[priest];
        let mut best = (1f32, usize::MAX);
        self.near.visit(source.pos, m.radius, |i| {
            let u = &self.s.units[i];
            if u.seat == source.seat && u.alive() && u.hp < u.max && source.pos.dist2(u.pos) <= m.radius * m.radius {
                let key = (u.hp / u.max, i);
                if key < best {
                    best = key
                }
            }
            true
        });
        if best.1 == usize::MAX {
            return;
        }
        let patient = &mut self.s.units[best.1];
        patient.heal(if patient.hero() { m.hero_factor * m.amount } else { m.amount });
        let at = patient.pos;
        self.s.units[priest].heal_ready = Some(self.s.step + ticks(m.interval));
        self.s.emit(Event::Mended(at));
    }
    pub fn blow(&mut self, r: &Rules, u: &mut Body) {
        let spec = &r.units[u.k];
        if spec.skill == crate::rules::Skill::Acid {
            self.spit(r, u);
            return;
        }
        let rage = self.s.rage(r);
        if u.target_site {
            if let Some(j) = self.s.sites.iter().position(|b| b.id == u.victim && self.s.teams.hostile(u.seat, b.seat))
            {
                let edge = self.s.sites[j].edge(r, u.pos);
                let logs = self.rammed(r, u, Some(j), edge);
                let take = self.s.fort_factor(r, self.s.sites[j].seat);
                let b = &mut self.s.sites[j];
                let factor = 1. - r.studies.garrison.armor * b.crew.len() as f32;
                let house = b.k == Building::HOUSE && b.hp > 0.;
                b.damage(
                    self.s.step,
                    factor
                        * take
                        * u.strains.siege(r)
                        * r.damage(spec.bdmg * rage * logs, spec.attack, self.s.seats[b.seat].tech.design(r, b.k), 0.)
                            .power,
                    &mut self.s.events,
                );
                if house && b.hp <= 0. {
                    let owner = b.seat;
                    self.s.feed(r, u.seat, owner, r.colony.troops.feed_house);
                }
            }
        } else if let Some(&i) = self.near.index_of(&u.victim) {
            let target = self.s.units[i];
            let d = self.s.actor_spec(r, target.k);
            let stats = self.stats(r, &target);
            let reach = self.claws(r, spec, &target);
            if !self.s.teams.hostile(u.seat, target.seat)
                || !target.alive()
                || u.pos.dist2(target.pos) > math::square(reach + 0.8)
            {
                return;
            }
            if self.s.streams.combat.unit() < stats.evade {
                self.s.emit(Event::Evaded(target.pos));
                return;
            }
            let factor = if target.hero() { self.as_seat(target.seat, |g| g.hero_defend(r, u)) } else { 1. };
            let power = spec.damage
                * self.s.guard_factor(r, &target)
                * if u.camp > 0 { u.power } else { rage }
                * factor
                * (1. + u.growth * self.s.wave_growth(r).1);
            self.s.units[i].credit = Some(u.seat);
            self.s.units[i].wound(
                r,
                self.s.step,
                r.damage(power, spec.attack, d, stats.armor - d.armor),
                false,
                &mut self.s.events,
            );
            self.s.units[i].hit = self.s.step;
            self.rammed(r, u, None, target.pos);
            if !self.s.units[i].alive() && !target.hero() {
                self.s.feed(r, u.seat, target.seat, r.units[target.k].pop * r.colony.troops.feed_pop);
            }
        }
        self.s.emit(Event::Melee);
    }
}
