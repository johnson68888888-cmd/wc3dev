//! Whom the contacts of the horde camp strike, and what they leave: pools, ghost fires, broken armour, open wounds.
use super::*;

#[derive(Clone, Copy, PartialEq, Eq, Deserialize, Serialize, Debug)]
pub enum Left {
    Pool,
    Fire,
    Wisp,
}
/// A blast still to come. The last tick of a pool stands for the whole of it in the picture.
#[derive(Clone, Copy, Deserialize, Serialize)]
pub struct After {
    pub kind: Left,
    pub p: P,
    pub r: f32,
    amount: f32,
    pub from: u32,
    pub at: u32,
    by: Who,
    spent: bool,
    pub last: bool,
}
/// What a victim still suffers, each until its step. `howled` is what drives a hunter on.
#[derive(Clone, Copy, Default, Deserialize, Serialize)]
pub struct Mark {
    pub sunder: u32,
    pub broken: f32,
    pub bind: u32,
    pub hush: u32,
    pub howled: u32,
    pub bleed: u32,
    /// Damage a second, and whose blow it was.
    depth: f32,
    by: Option<Who>,
}
impl Mark {
    fn over(&self, t: u32) -> bool {
        self.sunder.max(self.bind).max(self.hush).max(self.howled).max(self.bleed) <= t
    }
}
const LINGER: f32 = 0.5;
const GHOST: (f32, f32, f32, f32) = (0.55, 0.3, 1.4, 1.1);

impl Sim {
    /// Share of the written damage it deals: difficulty for the horde, its whole for whoever a player leads.
    fn might(&self, r: &Rules, u: &Body) -> (f32, f32) {
        if self.s.teams.guided(u.seat) {
            return (1., 1.);
        }
        let share = (self.s.difficulty * 0.42).min(1.);
        let rage = if u.camp > 0 { u.power } else { self.s.rage(r) };
        (share, rage * (1. + u.growth * self.s.wave_growth(r).1))
    }
    pub(super) fn come_down(&mut self, r: &Rules, m: &mut Raider, i: usize, e: &Contact, plain: bool) {
        let u = self.s.units[i];
        let by = self.s.who(&u);
        let p = u.pos.along(u.yaw, if e.fix { e.x } else { m.reach });
        self.leave(r, by, e, p, u.yaw);
        if e.kind == "howl" {
            return self.rouse(r, &u, e.r);
        }
        let ahead = |q: P| {
            let (dx, dz) = (q.0 - u.pos.0, q.1 - u.pos.1);
            e.arc == 0. || dx * math::sin(u.yaw) + dz * math::cos(u.yaw) >= e.arc * math::hypot(dx, dz)
        };
        let mut hit = self.foes_near(r, u.seat, p, e.r);
        hit.retain(|q| {
            let far = math::sqrt(q.p.dist2(p)) - (q.r - PLAIN).max(0.);
            far <= e.r && (e.inner == 0. || far > e.inner) && ahead(q.p) && !self.near.cloaked.contains(&q.id)
        });
        if e.single {
            hit.truncate(1)
        }
        let (share, rage) = self.might(r, &u);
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
            self.harm_as(r, by, q.i, e.amount * low * share * rage * guard, r.units[u.k].attack)
        }
        if e.amount > 0. {
            self.batter(r, m, by, p, e, e.amount * share * rage * r.legion.siege, ahead)
        }
    }
    #[allow(clippy::too_many_arguments)]
    fn batter(&mut self, r: &Rules, m: &mut Raider, by: Who, p: P, e: &Contact, dmg: f32, ahead: impl Fn(P) -> bool) {
        for j in 0..self.s.sites.len() {
            let b = &self.s.sites[j];
            let q = b.edge(r, p);
            let near = q.dist2(p);
            let within = near <= e.r * e.r && (e.inner == 0. || near > e.inner * e.inner);
            if b.hp <= 0. || !self.s.teams.hostile(by.seat, b.seat) || !within || !ahead(q) {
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
        } else if e.push > 0. {
            let from = if q.p.dist2(me) > 1e-4 { me } else { blow };
            self.heave(r, q.i, from.aim(q.p), e.push)
        }
    }
    fn brand(&mut self, r: &Rules, by: Who, q: Foe, e: &Contact, share: f32) {
        if e.bleed + e.bind + e.hush + e.sunder == 0. || self.protected(&self.s.units[q.i]) {
            return;
        }
        let (t, l) = (self.s.step, &r.legion);
        let m = self.s.band.marks.entry(q.id).or_default();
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
    fn leave(&mut self, r: &Rules, by: Who, e: &Contact, p: P, yaw: f32) {
        let from = self.s.step;
        let kind = if e.fire { Left::Fire } else { Left::Pool };
        let new = After { kind, p, r: 0., amount: 0., from, at: from, by, spent: false, last: false };
        if e.pool > 0. {
            let w = &r.legion.ail.pool;
            for k in 1..=w.ticks {
                let at = from + ticks(k as f32 * w.every);
                self.s.band.after.push(After { r: w.r, amount: e.pool, at, last: k == w.ticks, ..new })
            }
        }
        if e.wisps > 0. {
            let (first, every, r, out) = GHOST;
            for k in 0..3 {
                let p = p.along(yaw + k as f32 * 2.1, out);
                let at = from + ticks(first + k as f32 * every);
                self.s.band.after.push(After { kind: Left::Wisp, p, r, amount: e.wisps, at, last: true, ..new })
            }
        }
    }
    /// Hunters, stitched hounds and runners of its own side.
    fn rouse(&mut self, r: &Rules, u: &Body, reach: f32) {
        let until = self.s.step + ticks(r.legion.passive.howl.time);
        let pack =
            |k: UnitKind| k == UnitKind::RUNNER || r.legion.kin(k).is_some_and(|k| k.id == "E04" || k.id == "S04");
        for q in self.s.units.iter().filter(|q| q.alive() && pack(q.k) && q.pos.dist2(u.pos) <= reach * reach) {
            if self.s.teams.friendly(u.seat, q.seat) {
                self.s.band.marks.entry(q.id).or_default().howled = until
            }
        }
    }
    /// Everybody within `reach` of `p`, struck by what armour does not know.
    fn sear(&mut self, r: &Rules, by: Who, p: P, reach: f32, dmg: f32) -> Vec<Foe> {
        let mut hit = self.foes_near(r, by.seat, p, reach);
        hit.retain(|q| math::sqrt(q.p.dist2(p)) - (q.r - PLAIN).max(0.) <= reach);
        for q in &hit {
            self.harm_as(r, by, q.i, dmg, DamageKind::MAGIC)
        }
        hit
    }
    pub(super) fn fall_due(&mut self, r: &Rules) {
        let now = self.s.step;
        let mut after = std::mem::take(&mut self.s.band.after);
        let share = |g: &Self, a: &After| {
            if g.s.teams.guided(a.by.seat) { 1. } else { (g.s.difficulty * 0.42).min(1.) }
        };
        for a in after.iter_mut().filter(|a| !a.spent && a.at <= now) {
            a.spent = true;
            let dmg = a.amount * share(self, a);
            self.sear(r, a.by, a.p, a.r, dmg);
        }
        after.retain(|a| now < a.at + ticks(LINGER));
        self.s.band.after = after;
        self.s.band.cries.retain(|c| now - c.at < HZ)
    }
    pub(super) fn tend_marks(&mut self, r: &Rules) {
        let now = self.s.step;
        self.s.band.marks.retain(|_, m| !m.over(now));
        let open: Vec<_> = self.s.band.marks.iter().filter(|(_, m)| m.bleed > now).map(|(id, m)| (*id, *m)).collect();
        for (id, m) in open {
            if (m.bleed - now).is_multiple_of(HZ)
                && let (Some(&i), Some(by)) = (self.near.index_of(&id), m.by)
            {
                self.harm_as(r, by, i, m.depth, DamageKind::MAGIC)
            }
        }
    }
    /// The siren's last cry, out of the falling body.
    pub(super) fn last_cry(&mut self, r: &Rules, u: &Body) {
        let c = &r.legion.passive.cry;
        let share = self.might(r, u).0;
        self.s.band.cries.push(Cried { p: u.pos, at: self.s.step });
        for q in self.sear(r, self.s.who(u), u.pos, c.r, c.amount * share) {
            self.stagger(r, q.i, 0.3);
            self.heave(r, q.i, u.pos.aim(q.p), c.push)
        }
        if let Some(index) = r.legion.sounds.iter().position(|s| s == "atk-shock") {
            self.s.emit(Event::Horde { p: u.pos, index })
        }
    }
}
