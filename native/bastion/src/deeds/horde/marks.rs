//! Lingering blows, hindrances and death effects.
use super::*;
const GHOST: (f32, f32, f32, f32) = (0.55, 0.3, 1.4, 1.1);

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
    pub(super) hang: [u32; 3],
    /// Damage a second, and whose blow it was.
    pub(super) depth: f32,
    pub(super) by: Option<Who>,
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
impl Sim {
    pub(super) fn leave(&mut self, r: &Rules, by: Who, e: &Contact, p: P, yaw: f32) {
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
    pub(super) fn rouse(&mut self, r: &Rules, u: &Body, reach: f32) {
        let until = self.s.step + ticks(r.legion.passive.howl.time);
        let pack =
            |k: UnitKind| k == UnitKind::RUNNER || r.legion.kin(k).is_some_and(|k| k.id == "E04" || k.id == "S04");
        for q in self.s.units.iter().filter(|q| q.alive() && pack(q.k) && q.pos.dist2(u.pos) <= reach * reach) {
            if self.s.teams.friendly(u.seat, q.seat) {
                self.s.band.marks.entry(q.id).or_default().howled = until
            }
        }
    }
    /// Binds the body in row `i`, as a blow that binds does.
    pub(crate) fn fetter(&mut self, i: usize, seconds: f32) {
        let u = self.s.units[i];
        if seconds > 0. && u.alive() && !self.protected(&u) {
            let until = self.s.step + ticks(seconds);
            let m = self.s.band.marks.entry(u.id).or_default();
            m.bind = m.bind.max(until)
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
