//! Whom the contacts of the horde camp strike, and what they leave: pools, ghost fires, broken armour, open wounds.
use super::*;

#[derive(Clone, Copy, PartialEq, Eq, Deserialize, Serialize, Debug)]
pub enum Left {
    Pool,
    Fire,
    Wisp,
    /// What the hits of the four leaders call up.
    Crown,
    Cocoon,
    Soul,
    Venom,
}
impl Left {
    /// Seconds the eye still sees it after it went off.
    fn lingers(self) -> f32 {
        match self {
            Left::Crown => 1.55,
            Left::Cocoon => 2.,
            Left::Soul => 1.15,
            _ => 0.5,
        }
    }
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
impl After {
    pub(super) fn blast(kind: Left, by: Who, p: P, r: f32, amount: f32, from: u32, at: u32) -> Self {
        Self { kind, p, r, amount, from, at, by, spent: false, last: true }
    }
    pub fn owner(&self) -> u32 {
        self.by.id
    }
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
    /// Drawn up into a net from this step, let go at the second, on the ground at the third.
    #[serde(default)]
    hang: [u32; 3],
    /// Damage a second, and whose blow it was.
    depth: f32,
    by: Option<Who>,
}
impl Mark {
    fn over(&self, t: u32) -> bool {
        self.sunder.max(self.bind).max(self.hush).max(self.howled).max(self.bleed).max(self.hang[2]) <= t
    }
    pub(super) fn hung(&self, t: u32) -> bool {
        self.hang[0] <= t && t < self.hang[2]
    }
    /// Metres off the ground. Neighbours do not hang at one height.
    pub(super) fn height(&self, t: u32, id: u32) -> f32 {
        let [from, let_go, down] = self.hang;
        if t <= from {
            return 0.;
        }
        let up = ((t - from) as f32 * DT / HOIST).min(1.);
        let fell = t.saturating_sub(let_go) as f32 / (down - let_go).max(1) as f32;
        (1.46 + 0.26 * (id % 3) as f32) * up * up * (3. - 2. * up) * (1. - fell * fell).max(0.)
    }
}
const GHOST: (f32, f32, f32, f32) = (0.55, 0.3, 1.4, 1.1);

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
        let ahead = |q: P| {
            let (dx, dz) = (q.0 - u.pos.0, q.1 - u.pos.1);
            e.arc == 0. || dx * math::sin(u.yaw) + dz * math::cos(u.yaw) >= e.arc * math::hypot(dx, dz)
        };
        // The forearm can connect before the fist reaches full extension.
        let armed = |q: P, hide: f32| {
            let (dx, dz) = (q.0 - u.pos.0, q.1 - u.pos.1);
            let d = math::hypot(dx, dz);
            e.near > 0. && d - hide < e.near && dx * math::sin(u.yaw) + dz * math::cos(u.yaw) >= 0.75 * d
        };
        let mut hit = self.foes_near(r, u.seat, p, if e.lane { e.r + m.reach } else { e.r.max(e.near) });
        let mark = hit.first().map(|q| q.id);
        hit.retain(|q| {
            if e.lane {
                return u.pos.to_segment(p, q.p) <= e.r + (q.r - PLAIN).max(0.) && !self.near.cloaked.contains(&q.id);
            }
            let hide = (q.r - PLAIN).max(0.);
            let far = math::sqrt(q.p.dist2(p)) - hide;
            let within = far <= e.r && (e.inner == 0. || far > e.inner);
            (within || armed(q.p, hide)) && ahead(q.p) && !self.near.cloaked.contains(&q.id)
        });
        if e.single {
            hit.truncate(1)
        }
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
            self.batter(r, m, by, p, e, wall, ahead, armed)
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
    #[allow(clippy::too_many_arguments)]
    fn batter(
        &mut self,
        r: &Rules,
        m: &mut Raider,
        by: Who,
        p: P,
        e: &Contact,
        dmg: f32,
        ahead: impl Fn(P) -> bool,
        armed: impl Fn(P, f32) -> bool,
    ) {
        let me = self.near.index_of(&by.id).map_or(p, |&i| self.s.units[i].pos);
        for j in 0..self.s.sites.len() {
            let b = &self.s.sites[j];
            let q = b.edge(r, p);
            let near = q.dist2(p);
            let within = near <= e.r * e.r && (e.inner == 0. || near > e.inner * e.inner)
                || e.near > 0. && armed(b.edge(r, me), 0.);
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
    fn leave(&mut self, r: &Rules, by: Who, e: &Contact, p: P, yaw: f32) {
        let from = self.s.step;
        let kind = if e.fire { Left::Fire } else { Left::Pool };
        let new = After { last: false, ..After::blast(kind, by, p, 0., 0., from, from) };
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
            if a.amount > 0. {
                let dmg = a.amount * share(self, a);
                self.sear(r, a.by, a.p, a.r, dmg);
            }
        }
        after.retain(|a| now < a.at + ticks(a.kind.lingers()));
        self.s.band.after = after;
        self.s.band.cries.retain(|c| now - c.at < HZ);
        self.s.band.verses.retain(|v| now - v.at < 3 * HZ)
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
        let share = self.might(r, self.s.who(u)).0;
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
