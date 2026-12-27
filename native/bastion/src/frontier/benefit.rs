//! Deposits respect storehouse limits. An individual claim keeps a single absolute cooldown across saves.
use super::*;
use crate::math;
impl Sim {
    pub(super) fn reward(&mut self, r: &Rules, p: P, gold: i32, drop: Option<usize>) {
        let paid = (self.revenue(r)[2] - self.s.seats[self.s.acting].gold).clamp(0, gold);
        self.s.seats[self.s.acting].gold += paid;
        if let Some(key) = drop {
            let width = self.s.width();
            let spot = self.approach(r, p).unwrap_or(p);
            let owner = &mut self.s.seats[self.s.acting];
            owner.kit.loot_roll(
                r,
                key,
                (spot, width),
                self.s.step,
                self.s.wave.number,
                owner.hero.map(|h| h.hero_slot()),
            );
        }
        self.s.action(Act::Treasure, p, p, paid as f32, 1.9);
    }
    pub(super) fn benefit(&mut self, r: &Rules, d: &Landmark, c: &mut Claim) {
        let f = &r.frontier;
        match d.kind {
            Kind::Mine => match d.skin.as_str() {
                "iron-mine" => {
                    self.s.seats[self.s.acting].kit.mats[0] += f.iron.scrap;
                    self.s.seats[self.s.acting].kit.touch();
                    c.ready = self.s.step + ticks(f.iron.cd)
                }
                "gem-mine" | "arcane-mine" => {
                    self.s.seats[self.s.acting].kit.random_jewel(&r.stores);
                    c.ready = self.s.step + ticks(if d.skin == "gem-mine" { f.gem.cd } else { f.arcane.mine.shard })
                }
                _ => {}
            },
            Kind::Shrine => {
                let p = d.p();
                let reach = f.shrine.r;
                self.near.visit(p, reach, |i| {
                    let u = &mut self.s.units[i];
                    if self.s.teams.friendly(self.s.acting, u.seat) && u.pos.dist2(p) <= reach * reach {
                        u.heal(f.shrine.heal * f.every as f32 * DT)
                    }
                    true
                });
            }
            Kind::Trap => self.rockfall(r, d.p(), c),
            _ => {}
        }
    }
    pub(super) fn site_bolt(&mut self, r: &Rules, p: P, c: &mut Claim) {
        let tower = &r.frontier.tower;
        let mut best = math::square(tower.range);
        let mut target = None;
        self.near.visit(p, tower.range, |i| {
            let u = &self.s.units[i];
            let d = p.dist2(u.pos);
            if u.alive() && self.s.teams.hostile(self.s.acting, u.seat) && !u.asleep && d <= best {
                target = Some(i);
                best = d
            }
            true
        });
        let Some(i) = target else { return };
        let u = &mut self.s.units[i];
        let power = r.damage(tower.dmg, DamageKind::PIERCE, &r.units[u.k], u.armor_extra(r, self.s.step));
        u.hit = self.s.step;
        u.credit = Some(self.s.acting);
        u.wound(r, self.s.step, power, false, &mut self.s.events);
        let q = u.pos;
        self.s.action(Act::SiteBolt, p, q, tower.range, 0.19);

        c.ready = self.s.step + ticks(tower.period)
    }
    fn rockfall(&mut self, r: &Rules, p: P, c: &mut Claim) {
        let trap = &r.frontier.trap;
        let mut n = 0;
        let affected = |u: &Body| {
            self.s.teams.hostile(self.s.acting, u.seat) && u.alive() && u.pos.dist2(p) <= math::square(trap.r)
        };
        self.near.visit(p, trap.r, |i| {
            let u = &self.s.units[i];
            n += usize::from(!u.asleep && affected(u));
            n < trap.crowd
        });
        if n < trap.crowd {
            return;
        }
        let t = self.s.step;
        self.near.visit(p, trap.r, |i| {
            let u = &mut self.s.units[i];
            if affected(u) {
                u.stun = u.stun.max(t + ticks(trap.stun));
                u.hit = t;
                u.credit = Some(self.s.acting);
                u.asleep = false;
                let power = r.damage(trap.dmg, DamageKind::SIEGE, &r.units[u.k], u.armor_extra(r, self.s.step));
                u.wound(r, t, power, false, &mut self.s.events);
            }
            true
        });
        c.ready = t + ticks(trap.cd);
        self.s.action(Act::Rockfall, p, p, trap.r, 1.65);
    }
}
