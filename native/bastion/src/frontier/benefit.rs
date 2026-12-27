//! Deposits respect storehouse limits. An individual claim keeps a single absolute cooldown across saves.
use super::*;
impl Sim {
    pub(super) fn reward(&mut self, r: &Rules, p: P, gold: i32, drop: Option<usize>) {
        let paid = (self.revenue(r)[2] - self.s.gold).clamp(0, gold);
        self.s.gold += paid;
        if let Some(key) = drop {
            let spot = self.approach(r, p).unwrap_or(p);
            self.s.kit.loot_roll(
                r,
                key,
                (spot, self.s.width()),
                self.s.step,
                self.s.wave.number,
                self.s.hero.map(|h| h.hero_slot()),
            );
        }
        self.s.cue("treasure", p, p, paid as f32, 1.9);
        self.sound |= 1 << 7;
    }
    pub(super) fn benefit(&mut self, r: &Rules, d: &Landmark, c: &mut Claim) {
        let f = &r.frontier;
        match d.kind {
            Kind::Mine => match d.skin.as_str() {
                "iron-mine" => {
                    self.s.kit.mats[0] += f.iron.scrap;
                    self.s.kit.touch();
                    c.ready = self.s.step + ticks(f.iron.cd)
                }
                "gem-mine" | "arcane-mine" => {
                    self.s.kit.random_jewel(&r.stores);
                    c.ready = self.s.step + ticks(if d.skin == "gem-mine" { f.gem.cd } else { f.arcane.mine.shard })
                }
                _ => {}
            },
            Kind::Shrine => {
                let p = d.p();
                let reach = f.shrine.r;
                self.near.visit(p, reach, |i| {
                    let u = &mut self.s.units[i];
                    if u.ally() && u.pos.dist2(p) <= reach * reach {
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
        let mut best = tower.range.powi(2);
        let mut target = None;
        self.near.visit(p, tower.range, |i| {
            let u = &self.s.units[i];
            let d = p.dist2(u.pos);
            if u.alive() && !u.ally() && !u.asleep && d <= best {
                target = Some(i);
                best = d
            }
            true
        });
        let Some(i) = target else { return };
        let u = &mut self.s.units[i];
        let power = r.damage(tower.dmg, DamageKind::PIERCE, &r.units[u.k], u.armor_extra(r, self.s.step));
        u.hit = self.s.step;
        u.wound(r, self.s.step, power, false);
        let q = u.pos;
        self.s.cue("siteBolt", p, q, tower.range, 0.19);
        self.sound |= 1;
        c.ready = self.s.step + ticks(tower.period)
    }
    fn rockfall(&mut self, r: &Rules, p: P, c: &mut Claim) {
        let trap = &r.frontier.trap;
        let mut n = 0;
        let affected = |u: &Body| !u.ally() && u.alive() && u.pos.dist2(p) <= trap.r.powi(2);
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
                u.asleep = false;
                let power = r.damage(trap.dmg, DamageKind::SIEGE, &r.units[u.k], u.armor_extra(r, self.s.step));
                u.wound(r, t, power, false);
            }
            true
        });
        c.ready = t + ticks(trap.cd);
        self.s.cue("rockfall", p, p, trap.r, 1.65);
        self.sound |= 1 << 5;
    }
}
