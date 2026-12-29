//! Whom the contacts of the horde camp strike, and what they leave: pools, ghost fires, broken armour, open wounds.
use super::*;
struct Strike<'a> {
    u: &'a Body,
    e: &'a Contact,
    p: P,
    by: Who,
}
impl Strike<'_> {
    fn ahead(&self, q: P) -> bool {
        let Self { u, e, .. } = *self;
        let (dx, dz) = (q.0 - u.pos.0, q.1 - u.pos.1);
        e.arc == 0. || dx * math::sin(u.yaw) + dz * math::cos(u.yaw) >= e.arc * math::hypot(dx, dz)
    }
    // The forearm can connect before the fist reaches full extension.
    fn armed(&self, q: P, hide: f32) -> bool {
        let Self { u, e, .. } = *self;
        let (dx, dz) = (q.0 - u.pos.0, q.1 - u.pos.1);
        let d = math::hypot(dx, dz);
        e.near > 0. && d - hide < e.near && dx * math::sin(u.yaw) + dz * math::cos(u.yaw) >= 0.75 * d
    }
}

impl Sim {
    /// Share of the written damage it deals: difficulty for the horde, its whole for whoever a player leads.
    pub(super) fn might(&self, r: &Rules, by: Who) -> (f32, f32) {
        if self.s.teams.guided(by.seat) {
            return (1., 1.);
        }
        // The king's blows are written as they fall.
        let share = if by.k == UnitKind::KING { 1. } else { (self.s.difficulty * 0.42).min(1.) };
        let Some(u) = self.near.index_of(&by.id).map(|&i| self.s.units[i]) else { return (share, 1.) };
        let rage = if u.camp > 0 { u.power } else { self.s.rage(r) };
        (share, rage * (1. + u.growth * self.s.wave_growth(r).1))
    }
    pub(super) fn come_down(&mut self, r: &Rules, m: &mut Raider, i: usize, e: &Contact, plain: bool) {
        let u = self.s.units[i];
        let by = self.s.who(&u);
        let ahead = if e.along > 0. {
            e.along * m.reach
        } else if e.fix {
            e.x
        } else {
            m.reach
        };
        let p = u.pos.along(u.yaw, ahead).offset(-math::cos(u.yaw) * e.z, math::sin(u.yaw) * e.z);
        self.leave(r, by, e, p, u.yaw);
        if e.kind == "wind" {
            m.whole = u.hp;
            m.past = self.foes_near(r, u.seat, p, e.r).iter().map(|q| (q.id, q.p)).collect();
            return;
        }
        if e.kind == "rewind" {
            return self.send_back(r, m, i, e);
        }
        if e.kind == "howl" {
            return self.rouse(r, &u, e.r);
        }
        if let Some(reign) = r.legion.kin(u.k).and_then(|k| k.reign.as_ref()) {
            self.wound_ground(&u, e, p);
            if self.decree(r, reign, &u, e) {
                return;
            }
        }
        let strike = Strike { u: &u, e, p, by };
        self.apply_strike(r, m, i, plain, &strike)
    }
    fn struck_foes(&self, r: &Rules, m: &Raider, strike: &Strike) -> (Vec<Foe>, Option<u32>) {
        let Strike { u, e, p, .. } = *strike;
        let mut hit = self.foes_near(r, u.seat, p, if e.lane { e.r + m.reach } else { e.r.max(e.near) });
        let mark = hit.first().map(|q| q.id);
        hit.retain(|q| {
            if e.lane {
                return u.pos.to_segment(p, q.p) <= e.r + (q.r - PLAIN).max(0.) && !self.near.cloaked.contains(&q.id);
            }
            let hide = (q.r - PLAIN).max(0.);
            let far = math::sqrt(q.p.dist2(p)) - hide;
            let within = far <= e.r && (e.inner == 0. || far > e.inner);
            (within || strike.armed(q.p, hide)) && strike.ahead(q.p) && !self.near.cloaked.contains(&q.id)
        });
        if e.single {
            hit.truncate(1)
        }
        (hit, mark)
    }
    fn apply_strike(&mut self, r: &Rules, m: &mut Raider, i: usize, plain: bool, strike: &Strike) {
        let Strike { u, e, p, by } = *strike;
        let (hit, mark) = self.struck_foes(r, m, strike);
        let (share, rage) = self.might(r, by);
        let creed = r.legion.kin(u.k).and_then(|k| k.creed.as_ref());
        let mut drunk = 0.;
        for q in hit {
            if e.once > 0 && !m.struck.insert((e.once, q.id)) {
                continue;
            }
            self.displace(r, u.pos, p, q, e);
            let v = self.s.units[q.i];
            let low = if e.low > 0. && v.hp < v.max * r.legion.passive.low { e.low } else { 1. };
            self.brand(r, by, q, e, share);
            if e.amount == 0. {
                continue;
            }
            let guard = if plain && v.hero() {
                let mut me = self.s.units[i];
                let f = self.as_seat(v.seat, |g| g.hero_defend(r, &mut me));
                self.s.units[i] = me;
                f
            } else {
                1.
            };
            let extra = creed.map_or(0., |c| self.instil(r, c, m, by, q, e));
            let part = if e.others > 0. && Some(q.id) != mark { e.others } else { 1. };
            let harm = (e.amount * low * part + extra) * share * rage * guard;
            if harm > 0. {
                self.harm_as(r, by, q.i, harm, r.units[u.k].attack);
                drunk += v.hp - self.s.units[q.i].hp.max(0.)
            }
        }
        if e.drain > 0. {
            let me = &mut self.s.units[i];
            me.hp = (me.hp + (drunk * e.drain).clamp(0., e.most)).min(me.max)
        }
        let wall = e.wall.map_or(e.amount * share * rage * r.legion.siege, |wall| wall * share * rage);
        if wall > 0. {
            self.batter(r, m, strike, wall)
        }
    }
    /// Everybody the clock knew stands again where he stood when it was stopped, and pays for the way. What the father
    /// lost in the meantime comes back to him, up to a limit.
    fn send_back(&mut self, r: &Rules, m: &mut Raider, i: usize, e: &Contact) {
        let u = self.s.units[i];
        let by = self.s.who(&u);
        let (share, rage) = self.might(r, by);
        for (id, then) in std::mem::take(&mut m.past) {
            let Some(&j) = self.near.index_of(&id) else { continue };
            let q = self.s.units[j];
            if !q.alive() || self.near.cloaked.contains(&id) {
                continue;
            }
            if !self.firm(r, j) && self.field.pass(then, q.seat) {
                self.s.units[j].pos = then;
                self.near.moved(j, then)
            }
            self.stagger(r, j, e.stop);
            self.harm_as(r, by, j, e.amount * share * rage, r.units[u.k].attack)
        }
        let me = &mut self.s.units[i];
        me.hp += (std::mem::take(&mut m.whole) - me.hp).clamp(0., e.most)
    }
    fn batter(&mut self, r: &Rules, m: &mut Raider, strike: &Strike, dmg: f32) {
        let Strike { by, p, e, .. } = *strike;
        let me = self.near.index_of(&by.id).map_or(p, |&i| self.s.units[i].pos);
        for j in 0..self.s.sites.len() {
            let b = &self.s.sites[j];
            let q = b.edge(r, p);
            let near = q.dist2(p);
            let within = near <= e.r * e.r && (e.inner == 0. || near > e.inner * e.inner)
                || e.near > 0. && strike.armed(b.edge(r, me), 0.);
            if b.hp <= 0. || !self.s.teams.hostile(by.seat, b.seat) || !within || !strike.ahead(q) {
                continue;
            }
            if e.once > 0 && !m.struck.insert((e.once, b.id)) {
                continue;
            }
            self.as_seat(by.seat, |g| g.s.strike_site(r, j, r.units[by.k].attack, dmg))
        }
    }
    /// Dazes, throws back or drags in.
    fn displace(&mut self, r: &Rules, me: P, blow: P, q: Foe, e: &Contact) {
        if e.stop > 0. {
            self.stagger(r, q.i, e.stop)
        }
        if e.haul > 0. {
            let far = (math::sqrt(q.p.dist2(me)) - e.haul).max(0.);
            self.heave(r, q.i, q.p.aim(me), far)
        } else if e.draw > 0. {
            self.heave(r, q.i, q.p.aim(blow), e.draw * math::sqrt(q.p.dist2(blow)))
        } else if e.pull > 0. {
            self.heave(r, q.i, q.p.aim(me), e.pull.min(math::sqrt(q.p.dist2(me))))
        } else if e.push > 0. {
            let from = if q.p.dist2(me) > 1e-4 { me } else { blow };
            self.heave(r, q.i, from.aim(q.p), e.push)
        } else if e.radial.max(e.lift) > 0. {
            let from = if q.p.dist2(blow) > 1e-4 { blow } else { me };
            self.heave(r, q.i, from.aim(q.p), if e.radial > 0. { e.radial } else { e.lift })
        }
    }
    fn brand(&mut self, r: &Rules, by: Who, q: Foe, e: &Contact, share: f32) {
        if e.bleed + e.bind + e.hush + e.sunder + e.hang == 0. || self.protected(&self.s.units[q.i]) {
            return;
        }
        let (t, l) = (self.s.step, &r.legion);
        let m = self.s.band.marks.entry(q.id).or_default();
        if e.hang > 0. {
            m.hang = [t, t + ticks(e.hang), t + ticks(e.hang + e.fall)]
        }
        if e.bind > 0. {
            m.bind = m.bind.max(t + ticks(e.bind))
        }
        if e.hush > 0. {
            m.hush = m.hush.max(t + ticks(e.hush))
        }
        if e.sunder > 0. {
            let was = if m.sunder > t { m.broken } else { 0. };
            m.broken = (was + e.sunder).min(l.ail.sunder.most);
            m.sunder = t + ticks(l.ail.sunder.time)
        }
        if e.bleed > 0. && (m.bleed <= t || m.depth <= e.bleed * share) {
            (m.depth, m.by) = (e.bleed * share, Some(by));
            m.bleed = t + ticks(l.passive.bleed_time)
        }
    }
}
