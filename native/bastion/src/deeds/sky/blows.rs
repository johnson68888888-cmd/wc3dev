//! What the forge's blows do to whoever stands in them: circles, wedges, lanes, and the pull of a sun.
use super::*;

/// Metres it throws them, how long it dazes, the share of the blow left at the rim, and the set that is struck once.
#[derive(Clone, Copy, Deserialize, Serialize)]
pub struct Force {
    pub push: f32,
    pub stun: f32,
    pub rim: f32,
    pub group: u32,
}
pub const fn force(push: f32, stun: f32) -> Force {
    Force { push, stun, rim: 0.5, group: 0 }
}
impl Force {
    pub const fn rim(self, rim: f32) -> Self {
        Self { rim, ..self }
    }
    pub const fn once(self, group: u32) -> Self {
        Self { group, ..self }
    }
}
/// A blow that lands later, as data.
#[derive(Clone, Copy, Deserialize, Serialize)]
pub enum Late {
    Blast {
        p: P,
        r: f32,
        dmg: f32,
        f: Force,
    },
    Rake {
        p: P,
        yaw: f32,
        from: f32,
        to: f32,
        half: f32,
        dmg: f32,
        f: Force,
    },
    Sector {
        p: P,
        yaw: f32,
        r: f32,
        half: f32,
        dmg: f32,
        f: Force,
    },
    Wound {
        mark: u32,
        dmg: f32,
    },
    /// Pressure or heat that breaks out of the ground.
    Geyser {
        p: P,
        size: f32,
        dmg: f32,
        f: Force,
    },
    /// A sealed foe calls its bolt.
    Bolt {
        mark: u32,
        dmg: f32,
    },
    /// A hanging blade comes down on its foe, or where it was.
    Pin {
        mark: u32,
        p: P,
        dmg: f32,
    },
    /// The sun draws in whoever is near, then rolls on under its master's hand.
    Draw {
        p: P,
        dmg: f32,
    },
    Roll {
        dmg: f32,
    },
    Aftershock {
        p: P,
        yaw: f32,
        dmg: f32,
    },
    /// Ploughed ground goes off.
    Ember {
        p: P,
        dmg: f32,
    },
}
impl Sim {
    /// The middle of a living body: x, height above its ground, z.
    pub(in crate::deeds) fn body_of(&self, r: &Rules, id: u32) -> Option<[f32; 3]> {
        let u = &self.s.units[*self.near.index_of(&id)?];
        u.alive().then(|| [u.pos.0, r.units[u.k].height * 0.5, u.pos.1])
    }
    fn fresh(&self, group: u32, id: u32) -> bool {
        group == 0 || !self.s.war_of_forge.struck.get(&group).is_some_and(|s| s.contains(&id))
    }
    fn land(&mut self, r: &Rules, by: Who, q: Foe, dmg: f32, yaw: f32, f: Force) {
        if f.group > 0 {
            self.s.war_of_forge.struck.entry(f.group).or_default().insert(q.id);
        }
        self.harm(r, by, q.i, dmg);
        if f.push > 0. {
            self.heave(r, q.i, yaw, f.push)
        }
        if f.stun > 0. {
            self.stagger(r, q.i, f.stun)
        }
    }
    pub(in crate::deeds) fn in_disc(&self, r: &Rules, by: Who, p: P, reach: f32) -> Vec<Foe> {
        self.foes_near(r, by.seat, p, reach)
    }
    /// Buildings of the other side whose walls reach into the circle.
    fn walls(&mut self, r: &Rules, by: Who, dmg: f32, reaches: impl Fn(P, f32) -> bool) {
        let was = std::mem::replace(&mut self.s.acting, by.seat);
        self.s.damage_sites(r, r.units[by.k].attack, dmg, |b| reaches(b.p, r.buildings[b.k].body));
        self.s.acting = was
    }
    pub(in crate::deeds) fn blast(&mut self, r: &Rules, by: Who, p: P, reach: f32, dmg: f32, f: Force) {
        for q in self.in_disc(r, by, p, reach) {
            if self.fresh(f.group, q.id) {
                let d = math::sqrt(q.p.dist2(p));
                let share = 1. - (1. - f.rim) * (d / reach).min(1.);
                self.land(r, by, q, dmg * share, p.aim(q.p), f)
            }
        }
        self.walls(r, by, dmg * f.rim, |q, wide| q.dist2(p) <= math::square(reach + wide));
    }
    /// Everyone within `reach` before `p`, `half` radians to each side of `yaw`.
    #[allow(clippy::too_many_arguments)]
    pub(in crate::deeds) fn sector(
        &mut self,
        r: &Rules,
        by: Who,
        p: P,
        yaw: f32,
        reach: f32,
        half: f32,
        dmg: f32,
        f: Force,
    ) -> Vec<u32> {
        let ahead = |q: P| {
            let a = p.aim(q) - yaw;
            math::atan2(math::sin(a), math::cos(a)).abs() < half
        };
        let mut all = self.in_disc(r, by, p, reach);
        all.retain(|q| ahead(q.p) && self.fresh(f.group, q.id));
        for q in &all {
            self.land(r, by, *q, dmg, yaw, f)
        }
        self.walls(r, by, dmg, |q, wide| ahead(q) && q.dist2(p) <= math::square(reach + wide));
        all.iter().map(|q| q.id).collect()
    }
    /// Everyone in the strip from `p` along `yaw`, `half` metres to each side, nearest first.
    #[allow(clippy::too_many_arguments)]
    pub(in crate::deeds) fn rake(
        &mut self,
        r: &Rules,
        by: Who,
        p: P,
        yaw: f32,
        from: f32,
        to: f32,
        half: f32,
        dmg: f32,
        f: Force,
    ) -> Vec<u32> {
        let (s, c) = math::sin_cos(yaw);
        let inside = |q: P, wide: f32| {
            let (x, z) = (q.0 - p.0, q.1 - p.1);
            let a = x * s + z * c;
            a > from && a < to && (x * c - z * s).abs() <= half + wide
        };
        let mid = p.along(yaw, (from + to) / 2.);
        let mut all = self.in_disc(r, by, mid, math::hypot((to - from) / 2., half));
        all.retain(|q| inside(q.p, q.r) && self.fresh(f.group, q.id));
        for q in &all {
            self.land(r, by, *q, dmg, yaw, f)
        }
        self.walls(r, by, dmg, inside);
        all.iter().map(|q| q.id).collect()
    }
    /// Draws everyone near a few steps' worth towards `p`.
    pub(in crate::deeds) fn pull(&mut self, r: &Rules, by: Who, p: P, reach: f32, step: f32) {
        for q in self.in_disc(r, by, p, reach) {
            let d = math::sqrt(q.p.dist2(p));
            if d >= 0.6 {
                self.heave(r, q.i, q.p.aim(p), step.min(d))
            }
        }
    }
    /// Carries everyone round `mid` by `turn` radians.
    pub(in crate::deeds) fn swirl(&mut self, r: &Rules, by: Who, mid: P, reach: f32, turn: f32) {
        if turn <= 0. {
            return;
        }
        let (s, c) = math::sin_cos(turn);
        for q in self.in_disc(r, by, mid, reach) {
            let (x, z) = (q.p.0 - mid.0, q.p.1 - mid.1);
            let to = P(mid.0 + x * c - z * s, mid.1 + x * s + z * c);
            let far = math::sqrt(to.dist2(q.p));
            if far > 1e-6 {
                self.heave(r, q.i, q.p.aim(to), far)
            }
        }
    }
    /// Lands everything that has fallen due, in the order it was called for.
    pub(in crate::deeds) fn run_late(&mut self, r: &Rules) {
        let now = self.s.step;
        let all = std::mem::take(&mut self.s.war_of_forge.due);
        let (ripe, rest): (Vec<_>, Vec<_>) = all.into_iter().partition(|d| d.at <= now);
        self.s.war_of_forge.due = rest;
        for d in ripe {
            self.come_due(r, d.by, d.deed)
        }
    }
    fn roll_sun(&mut self, r: &Rules, by: Who, dmg: f32) {
        let Some(&i) = self.near.index_of(&by.id) else { return };
        let u = self.s.units[i];
        if u.alive() {
            self.blast(r, by, u.pos.along(u.yaw, r.sky.end.arm), 6.5, dmg, force(0., 0.6).rim(0.8))
        }
    }
    fn come_due(&mut self, r: &Rules, by: Who, deed: Late) {
        match deed {
            Late::Blast { p, r: reach, dmg, f } => self.blast(r, by, p, reach, dmg, f),
            Late::Rake { p, yaw, from, to, half, dmg, f } => {
                self.rake(r, by, p, yaw, from, to, half, dmg, f);
            }
            Late::Sector { p, yaw, r: reach, half, dmg, f } => {
                self.sector(r, by, p, yaw, reach, half, dmg, f);
            }
            Late::Wound { mark, dmg } => {
                if let Some(&i) = self.near.index_of(&mark) {
                    self.harm(r, by, i, dmg)
                }
            }
            Late::Geyser { p, size, dmg, f } => {
                self.omen(r, Omen::Geyser, p, 0., 0., size, &[]);
                self.blast(r, by, p, size, dmg, f)
            }
            Late::Bolt { mark, dmg } => {
                let Some([x, _, z]) = self.body_of(r, mark) else { return };
                let p = P(x, z);
                self.omen(r, Omen::Fork, p, 0., 0., 1.2, &[x + 1.5, 17., z - 1., x, 0.1, z]);
                self.blast(r, by, p, 2., dmg, force(1., 0.6))
            }
            Late::Pin { mark, p, dmg } => {
                let p = self.body_of(r, mark).map_or(p, |q| P(q[0], q[2]));
                self.blast(r, by, p, 1.3, dmg, force(0., 1.))
            }
            Late::Draw { p, dmg } => {
                self.pull(r, by, p, r.sky.end.r + 1., 0.16);
                for q in self.in_disc(r, by, p, 9.) {
                    self.harm(r, by, q.i, dmg)
                }
            }
            Late::Roll { dmg } => self.roll_sun(r, by, dmg),
            Late::Ember { p, dmg } => {
                self.blast(r, by, p, 3., dmg, force(2., 0.));
                self.omen(r, Omen::Nova, p, 0., 0., 2.6, &[])
            }
            Late::Aftershock { p, yaw, dmg } => {
                let wide = r.sky.end.r + 5.;
                self.omen(r, Omen::Aftershock, p, 0., yaw, wide, &[]);
                self.blast(r, by, p, wide, dmg, force(5., 1.).rim(1.))
            }
        }
    }
}
