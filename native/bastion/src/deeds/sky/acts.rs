//! What each machine's blows do, by its role and the move: wounds, throws, dazes, mending, and the omens they leave.
use super::*;
const BLADES: usize = 14;
const LONG: f32 = 24.;
/// Its fist or muzzle: the ground under it, and its height above that.
fn muzzle(u: &Body, at: [f32; 3]) -> (P, f32) {
    (super::super::tide::ahead(u.pos, u.yaw, at[0], at[2]), at[1])
}
fn passed(at: f32, e: &Engine) -> bool {
    e.was < at && e.t >= at
}
/// How far the hanging field has turned `t` seconds after gravity turned over: slowly, then faster.
pub fn field_turn(w: &Invert, t: f32) -> f32 {
    w.turns * math::powf((t / (w.down - w.lift)).clamp(0., 1.), 1.8)
}
impl Sim {
    /// Friends who have lost blood, the worst first: index, share of life left.
    fn worn(&self, u: &Body, reach: f32) -> Vec<(usize, f32)> {
        let mut out = vec![];
        self.near.visit(u.pos, reach, |j| {
            let q = &self.s.units[j];
            let share = q.hp / q.max;
            if q.id != u.id
                && q.alive()
                && !q.asleep
                && share < 0.995
                && self.s.teams.friendly(u.seat, q.seat)
                && q.pos.dist2(u.pos) <= reach * reach
                && !crate::war::lord(q.k)
            {
                out.push((j, share))
            }
            true
        });
        out.sort_by(|a, b| a.1.total_cmp(&b.1).then(self.s.units[a.0].id.cmp(&self.s.units[b.0].id)));
        out
    }
    /// The healer's own idea beside the fight: a friend in reach is mended.
    pub(super) fn tend(&mut self, r: &Rules, m: &Machine, e: &mut Engine, i: usize) -> bool {
        if m.role != Role::Healer || e.rest > 0. || self.lab.as_ref().is_some_and(|l| l.spent()) {
            return false;
        }
        let u = self.s.units[i];
        let Some(&(j, _)) = self.worn(&u, 9.).first() else { return false };
        e.friend = self.s.units[j].id;
        e.mark = 0;
        let great = self.lab.as_ref().map_or(e.wait <= 0., |l| !l.blows());
        self.strike(m, e, i, if great { Feat::Skill } else { Feat::Attack }, great);
        let _ = r;
        true
    }
    fn weld(&mut self, r: &Rules, (p, y): (P, f32), j: usize, dose: &Dose, size: f32) {
        let q = &mut self.s.units[j];
        q.hp = (q.hp + dose.most.min(q.max * dose.share)).min(q.max);
        let q = *q;
        let mid = r.units[q.k].height * 0.5;
        self.omen(r, Omen::Mend, q.pos, 0., 0., r.units[q.k].body * size, &[p.0, y, p.1, q.pos.0, mid, q.pos.1])
    }
    /// A current that goes from body to body, `n` at most.
    #[allow(clippy::too_many_arguments)]
    fn current(&mut self, r: &Rules, by: Who, u: &Body, from: (P, f32), n: usize, first: f32, next: f32, dmg: f32) {
        let mut path = vec![from.0.0, from.1, from.0.1];
        let mut struck = BTreeSet::new();
        let (mut p, mut reach) = (u.pos, first);
        for k in 0..n {
            let Some(q) = self.in_disc(r, by, p, reach).into_iter().find(|q| !struck.contains(&q.id)) else { break };
            struck.insert(q.id);
            path.extend(self.body_of(r, q.id).unwrap());
            self.later(k as f32 * 0.075, by, Late::Wound { mark: q.id, dmg });
            (p, reach) = (q.p, next)
        }
        if path.len() > 3 {
            self.omen(r, Omen::Chain, from.0, from.1, u.yaw, 1., &path)
        }
    }
    pub(super) fn during(&mut self, r: &Rules, m: &Machine, e: &mut Engine, i: usize, act: Feat) {
        let u = self.s.units[i];
        match (m.role, act) {
            (Role::Wolf, Feat::Skill) => {
                for at in [0.47, 0.82, 1.18] {
                    if passed(at, e) {
                        self.omen(r, Omen::Leap, u.pos, 0., u.yaw, 1., &[])
                    }
                }
            }
            (Role::Arbiter, Feat::Skill) => self.unsheathe(r, e, &u),
            (Role::Ascended, Feat::End) => self.shepherd(r, e, i),
            (Role::Ascended, Feat::Invert) => {
                let w = &r.sky.invert;
                let turn = field_turn(w, e.t - w.lift) - field_turn(w, e.was - w.lift);
                self.swirl(r, self.s.who(&u), e.focus, w.r * 1.3, turn)
            }
            (Role::Ascended, Feat::Dive) if passed(0.85, e) => {
                // Out of sight he crosses the field: his fist is what lands on them.
                if let Some(q) = self.body_of(r, e.mark) {
                    e.aim = P(q[0], q[2])
                }
                let yaw = u.pos.aim(e.aim);
                let mut to = u.pos.along(yaw, math::sqrt(u.pos.dist2(e.aim)) - 4.3);
                for _ in 0..40 {
                    if self.field.pass(to, u.seat) {
                        break;
                    }
                    to = to.along(yaw, -0.5)
                }
                let u = &mut self.s.units[i];
                (u.pos, u.prev, u.yaw) = (to, to, yaw)
            }
            _ => {}
        }
    }
    /// The blades leave the arbiter's wings one by one and hang over the condemned.
    fn unsheathe(&mut self, r: &Rules, e: &mut Engine, u: &Body) {
        let by = self.s.who(u);
        let dmg = self.swing(r, by);
        for k in 0..BLADES {
            if !passed(0.55 + k as f32 * 0.05, e) {
                continue;
            }
            let all = self.in_disc(r, by, e.aim, 7.5);
            let id = if all.is_empty() { 0 } else { all[k % all.len()].id };
            let a = k as f32 * 2.4;
            let q = self.body_of(r, id).unwrap_or([e.aim.0 + math::cos(a) * 2.6, 0., e.aim.1 + math::sin(a) * 2.6]);
            e.seals.push(id);
            let side = if k % 2 == 1 { 1. } else { -1. };
            let (f, y) = muzzle(u, [-0.4, 5. + (k % 3) as f32 * 0.6, side * (0.8 + (k % 5) as f32 * 0.3)]);
            let (late, home) = (k as f32 * 0.012, u.pos.along(u.yaw, 11.));
            let path = [f.0, y, f.1, 1.45 - e.t + late, k as f32, 2.2 - e.t + late, home.0, home.1, id as f32];
            self.omen(r, Omen::Verdict, P(q[0], q[2]), 0., u.yaw, 1., &path);
            self.later(1.54 - e.t + late, by, Late::Pin { mark: id, p: P(q[0], q[2]), dmg: dmg * 0.7 })
        }
    }
    /// He goes with his sun: down to where it lands, and on behind it as it rolls.
    fn shepherd(&mut self, r: &Rules, e: &Engine, i: usize) {
        let w = &r.sky.end;
        let (was, t) = (e.was, e.t);
        if t < w.cast || was >= w.burst {
            return;
        }
        let (till, short) = if t < w.land { (w.land, w.rolls) } else { (w.burst - 0.18, 0.) };
        if was >= till {
            return;
        }
        let mut u = self.s.units[i];
        let (s, c) = math::sin_cos(u.yaw);
        let left = (e.focus.0 - u.pos.0) * s + (e.focus.1 - u.pos.1) * c - w.arm - short;
        let by = left * ((t - was) / (till - was)).min(1.);
        let yaw = u.yaw;
        self.slide_foe(&mut u, yaw, by);
        self.s.units[i] = u
    }
    #[allow(clippy::too_many_arguments)]
    pub(super) fn beat(&mut self, r: &Rules, m: &Machine, e: &mut Engine, i: usize, act: Feat, k: usize, at: [f32; 3]) {
        let u = self.s.units[i];
        let by = self.s.who(&u);
        let dmg = self.swing(r, by);
        let (p, y) = muzzle(&u, at);
        let yaw = u.yaw;
        let skill = act == Feat::Skill;
        match m.role {
            Role::Guard if !skill => {
                self.sector(r, by, u.pos, yaw, m.body + m.reach + 0.9, 0.75, dmg, force(1.9, 0.));
                self.omen(r, Omen::Fist, p, y, yaw, 1., &[])
            }
            Role::Guard => {
                self.omen(r, Omen::Quake, p, 0., yaw, 5.4, &[3.]);
                for k in 0..3 {
                    let dmg = dmg * if k > 0 { 0.7 } else { 1.4 };
                    let f = force(2.6, 1.2).rim(0.8);
                    self.later(k as f32 * 0.1, by, Late::Blast { p, r: 2. + k as f32 * 1.7, dmg, f })
                }
            }
            Role::Falcon if !skill => {
                self.sector(r, by, u.pos, yaw, 5.4, 0.6, dmg, force(1.2, 0.));
                self.omen(r, Omen::Rend, p, y, yaw, 1.1, &[])
            }
            // The boom is late: it follows the machine along its path.
            Role::Falcon => {
                let p = u.pos.along(yaw, -4.);
                self.omen(r, Omen::Gale, p, 0., yaw, 22., &[0.2]);
                let f = force(3., 0.8).once(self.group());
                for k in 0..8 {
                    let from = k as f32 * 2.8;
                    let deed = Late::Rake { p, yaw, from, to: from + 2.8, half: 2.3, dmg: dmg * 2., f };
                    self.later(0.2 + k as f32 * 0.035, by, deed)
                }
            }
            Role::Wolf if !skill => {
                self.sector(r, by, u.pos, yaw, 3.6, 0.7, dmg, force(0.8, 0.4));
                self.omen(r, Omen::Rend, p, y, yaw, 1.3, &[])
            }
            Role::Wolf if k < 3 => {
                let mut all = self.sector(r, by, u.pos, yaw, 4., 0.9, dmg, force(0.6, 1.6));
                all.truncate(5);
                self.omen(r, Omen::Rend, p, y, yaw, 1.7, &[]);
                for id in all {
                    if let Some(q) = self.body_of(r, id) {
                        self.omen(r, Omen::Seal, P(q[0], q[2]), q[1], 0., 1., &[1.95 - e.t, id as f32])
                    }
                    e.seals.push(id)
                }
            }
            Role::Wolf => self.howl(r, e, &u, (p, y), dmg),
            Role::Healer if skill => {
                self.omen(r, Omen::Pulse, u.pos, 0., yaw, 9., &[2.]);
                for (j, _) in self.worn(&u, 11.) {
                    self.weld(r, (p, y), j, &r.sky.mend.dome, 1.5)
                }
                self.blast(r, by, u.pos, 9., dmg * 1.5, force(1.2, 2.2).rim(1.))
            }
            Role::Healer => match self.worn(&u, 9.).first() {
                Some(&(j, _)) => self.weld(r, (p, y), j, &r.sky.mend.weld, 1.2),
                None => self.current(r, by, &u, (p, y), 3, m.reach + 2., 5., dmg),
            },
            Role::Scorpion => self.sting(r, e, &u, act, (p, y), dmg),
            Role::Arbiter if !skill => {
                self.sector(r, by, u.pos, yaw, 4.2, 1.15, dmg, force(1., 0.));
                self.omen(r, Omen::Slash, u.pos, 0., yaw, 3.7, &[if act == Feat::AttackL { -1. } else { 1. }])
            }
            Role::Arbiter if k == 0 => {}
            // The line he went through opens a moment after him.
            Role::Arbiter => {
                let p = u.pos.along(yaw, -9.5);
                self.omen(r, Omen::Slash, u.pos, 0., yaw, 4.6, &[1.]);
                self.omen(r, Omen::Parting, p, 0., yaw, 13., &[0.32]);
                let f = force(1.6, 0.);
                self.later(0.32, by, Late::Rake { p, yaw, from: 0., to: 13., half: 1.7, dmg: dmg * 2.4, f })
            }
            Role::Titan if !skill => {
                self.blast(r, by, p, 3.1, dmg, force(2.6, 0.7).rim(0.7));
                self.omen(r, Omen::Crush, p, 0., yaw, 3.1, &[])
            }
            Role::Titan if k == 0 => {
                self.omen(r, Omen::Dig, p, 0., yaw, 1., &[]);
                self.blast(r, by, p, 3.4, dmg * 0.5, force(1.6, 1.6).rim(1.))
            }
            Role::Titan => {
                let p = hill_fall(&u, e.aim);
                self.omen(r, Omen::Shatter, p, 0., yaw, 11., &[u.pos.0, u.pos.1]);
                for (w, share) in [1.5, 0.8, 0.6].into_iter().enumerate() {
                    let f = force(3.6, 1.3).rim(1.);
                    let deed = Late::Blast { p, r: 4. + w as f32 * 3.5, dmg: dmg * share, f };
                    self.later(w as f32 * 0.2, by, deed)
                }
            }
            Role::Drake => self.drake(r, e, &u, act, k, (p, y), dmg),
            Role::Emperor => self.emperor(r, e, &u, act, k, (p, y), dmg),
            Role::Ascended => self.ascended(r, e, &u, act, k, p, dmg),
        }
    }
    /// Every seal calls its own bolt, nearest first, so close together that the ear hears one.
    fn howl(&mut self, r: &Rules, e: &Engine, u: &Body, (p, y): (P, f32), dmg: f32) {
        self.omen(r, Omen::Pulse, u.pos, 0., u.yaw, 5., &[1.]);
        let by = self.s.who(u);
        let mut marks: Vec<u32> = vec![];
        for &id in &e.seals {
            if !marks.contains(&id) && self.body_of(r, id).is_some() {
                marks.push(id)
            }
        }
        if marks.len() < 3 {
            let near = self.in_disc(r, by, u.pos, 9.);
            let more: Vec<u32> = near.iter().map(|q| q.id).filter(|id| !marks.contains(id)).take(5).collect();
            marks.extend(more)
        }
        for (k, &mark) in marks.iter().enumerate() {
            self.later(0.06 + k as f32 * 0.035, by, Late::Bolt { mark, dmg: dmg * 1.5 })
        }
        if marks.is_empty() {
            self.omen(r, Omen::Spark, p, y, u.yaw, 1.5, &[])
        }
    }
    fn sting(&mut self, r: &Rules, e: &Engine, u: &Body, act: Feat, (p, y): (P, f32), dmg: f32) {
        let by = self.s.who(u);
        let yaw = u.yaw;
        if act == Feat::Attack {
            self.sector(r, by, u.pos, yaw, 4.9, 0.55, dmg, force(0.5, 0.7));
            return self.omen(r, Omen::Rend, p, y, yaw, 1.7, &[]);
        }
        if act == Feat::Shot {
            self.omen(r, Omen::Muzzle, p, y, yaw, 1.3, &[-0.1]);
            let from = [p.0, y, p.1];
            let life = (math::sqrt(p.dist2(e.aim)) / 42.).max(0.2);
            let w = &mut self.s.war_of_forge;
            w.serial += 1;
            let seed = (w.serial * 13 % 991) as i32;
            let (to, v) = ([e.aim.0, 0.8, e.aim.1], [math::sin(yaw), 0., math::cos(yaw)]);
            let (mark, dmg) = (e.mark, dmg * 0.9);
            return w.shots.push(Shot {
                by,
                from,
                to,
                p: from,
                was: from,
                v,
                t: 0.,
                life,
                mark,
                dmg,
                splash: 2.4,
                seed,
                kind: Flight::Sting,
                struck: vec![],
            });
        }
        let q = u.pos.along(yaw, 3.4);
        self.omen(r, Omen::Muzzle, p, y, yaw, 2.2, &[-0.3]);
        self.omen(r, Omen::Rift, q, 0., yaw, LONG, &[]);
        let f = force(1.4, 0.9).once(self.group());
        for k in 0..8 {
            let from = k as f32 * 3.;
            let deed = Late::Rake { p: q, yaw, from, to: from + 3., half: 1.7, dmg: dmg * 1.6, f };
            self.later(0.03 + k as f32 * 0.045, by, deed)
        }
        // Then the pressure finds its way out, column after column.
        for k in 0..6 {
            let p = q.along(yaw, 2. + k as f32 * 4.);
            let deed = Late::Blast { p, r: 2.6, dmg: dmg * 0.9, f: force(1.8, 0.) };
            self.later(0.55 + k as f32 * 0.09, by, deed)
        }
    }
    #[allow(clippy::too_many_arguments)]
    fn drake(&mut self, r: &Rules, e: &Engine, u: &Body, act: Feat, k: usize, (p, y): (P, f32), dmg: f32) {
        let by = self.s.who(u);
        if act == Feat::Attack {
            self.sector(r, by, u.pos, u.yaw, 6.6, 0.5, dmg, force(1.3, 0.5));
            return self.omen(r, Omen::Gnash, p, y, u.yaw, 1., &[]);
        }
        if act == Feat::Breath {
            let yaw = u.yaw + 0.42 - k as f32 * 0.21;
            self.omen(r, Omen::Starfire, p, y, yaw, 9.5, &[0.24]);
            self.sector(r, by, p.along(yaw, -1.5), yaw, 11., 0.3, dmg * 0.4, force(0.7, 0.));
            return;
        }
        if k < 4 {
            // A burning line from its feet towards the mark.
            let d = math::sqrt(u.pos.dist2(e.aim));
            let q = u.pos.along(u.yaw, 3.5 + (d.max(6.) + 0.5) * k as f32 / 3.);
            self.omen(r, Omen::Starfire, p, y, u.yaw, 0., &[0.24, q.0, 0., q.1]);
            return self.blast(r, by, q, 2.7, dmg * 0.5, force(1., 0.));
        }
        let q = u.pos.along(u.yaw, 2.);
        self.omen(r, Omen::Crown, q, 0., u.yaw, 8.5, &[]);
        self.blast(r, by, q, 8.5, dmg * 1.8, force(1.2, 1.6).rim(0.6));
        // The crystal holds them, then it bursts.
        self.later(r.sky.crown, by, Late::Blast { p: q, r: 9., dmg: dmg * 0.8, f: force(4.5, 0.).rim(1.) })
    }
    #[allow(clippy::too_many_arguments)]
    fn emperor(&mut self, r: &Rules, e: &mut Engine, u: &Body, act: Feat, k: usize, (p, _): (P, f32), dmg: f32) {
        let by = self.s.who(u);
        let yaw = u.yaw;
        match act {
            Feat::Attack | Feat::AttackL => {
                self.omen(r, Omen::Fulgur, p, 0., yaw, 5., &[]);
                self.omen(r, Omen::Fork, p, 0., 0., 1.6, &[p.0 + 2., 22., p.1 - 2., p.0, 0.1, p.1]);
                self.blast(r, by, p, 4.4, dmg, force(3.2, 1.).rim(0.6));
                e.charge += 1;
                if e.charge >= 3 {
                    // The third blow opens the heart: its current goes from body to body.
                    e.charge = 0;
                    self.current(r, by, u, muzzle(u, [2.3, 4.3, 0.]), 9, 16., 7., dmg * 0.6)
                }
            }
            Feat::Clap => {
                self.omen(r, Omen::Squall, u.pos, 0., yaw, 19., &[]);
                // The great one is steel, not only wind.
                self.omen(r, Omen::Scythes, u.pos, 0., yaw, 19., &[]);
                let f = force(5.5, 0.6).once(self.group());
                for k in 0..8 {
                    let reach = 4. + 15. * (k + 1) as f32 / 8.;
                    let deed = Late::Sector { p: u.pos, yaw, r: reach, half: 0.95, dmg: dmg * 1.1, f };
                    self.later(k as f32 * 0.045, by, deed)
                }
            }
            // Fifteen breaths, from his left to his right.
            Feat::Breath => {
                let yaw = yaw + 0.98 - k as f32 * 1.96 / 14.;
                self.sector(r, by, u.pos, yaw, 16., 0.13, dmg * 0.32, force(0.6, 0.));
                if k.is_multiple_of(2) {
                    let f = force(2., 0.);
                    self.later(0.75, by, Late::Geyser { p: u.pos.along(yaw, 13.), size: 3., dmg: dmg * 0.5, f })
                }
            }
            Feat::Cannon => {
                let long = r.sky.cannon.long;
                self.omen(r, Omen::Furrow, p, 0., yaw, long, &[]);
                for k in 0..14 {
                    let to = long.min((k + 1) as f32 * 15.);
                    let deed = Late::Rake { p, yaw, from: -1., to, half: 3.4, dmg: dmg * 0.55, f: force(1.2, 0.) };
                    self.later(k as f32 * 0.1, by, deed)
                }
                // The trench holds the heat for a moment, then gives it back from end to end.
                for k in 0..10 {
                    let q = p.along(yaw, 5. + k as f32 * 4.);
                    let deed = Late::Geyser { p: q, size: 3.8, dmg: dmg * 0.8, f: force(3.4, 0.8) };
                    self.later(1.65 + k as f32 * 0.045, by, deed)
                }
            }
            Feat::Wake => {
                self.omen(r, Omen::Pulse, u.pos, 0., yaw, 13., &[1.]);
                self.blast(r, by, u.pos, 12., dmg * 0.2, force(4.5, 1.).rim(1.))
            }
            Feat::Ascend => self.omen(r, Omen::Unveil, u.pos, 0., yaw, 1., &[]),
            _ => {}
        }
    }
    #[allow(clippy::too_many_arguments)]
    fn ascended(&mut self, r: &Rules, e: &mut Engine, u: &Body, act: Feat, k: usize, p: P, dmg: f32) {
        let by = self.s.who(u);
        let (yaw, o) = (u.yaw, u.pos);
        match act {
            // The claw goes through crowd and ground. What it leaves open bursts a moment later, all the way out.
            Feat::Attack | Feat::AttackL => {
                self.sector(r, by, o, yaw, 11.5, 0.75, dmg * 0.75, force(1.2, 0.6));
                self.omen(r, Omen::Maul, o, 0., yaw, 14., &[if act == Feat::Attack { 1. } else { -1. }]);
                let f = force(3., 0.5);
                self.later(0.42, by, Late::Sector { p: o, yaw, r: 14., half: 0.5, dmg: dmg * 0.65, f })
            }
            Feat::Dive if k == 0 => {
                self.omen(r, Omen::Launch, o, 0., yaw, 5., &[]);
                self.blast(r, by, o, 5., dmg * 0.3, force(3., 0.))
            }
            // He is what falls.
            Feat::Dive => {
                self.omen(r, Omen::Crater, p, 0., yaw, 11., &[]);
                let f = force(5., 1.6).rim(0.8).once(self.group());
                for (w, share) in [4., 2.6, 1.8, 1.2].into_iter().enumerate() {
                    let deed = Late::Blast { p, r: 3.5 + w as f32 * 2.8, dmg: dmg * share, f };
                    self.later(w as f32 * 0.07, by, deed)
                }
            }
            Feat::Verdict if k > 0 => self.cleave(r, e, u, by, dmg),
            Feat::Invert => self.invert(r, e, u, k, dmg),
            Feat::End => self.finish(r, e, u, k, dmg),
            Feat::Born if k == 0 => {
                self.omen(r, Omen::Pulse, o, 0., yaw, 16., &[1.]);
                self.blast(r, by, o, 13., dmg * 0.6, force(6., 1.2).rim(0.8))
            }
            Feat::Born => {
                self.omen(r, Omen::Quake, o, 0., yaw, 11., &[3., 1.]);
                self.blast(r, by, o, 10., dmg, force(3., 1.))
            }
            _ => {}
        }
        // Each great move leaves one more wing alight.
        if k == 1 && !e.full && r.sky.form(Role::Ascended).is_some_and(|m| m.great.iter().any(|g| g.0 == act)) {
            e.charge = (e.charge + 1).min(4)
        }
    }
    /// One sword, one line. The ground stands open, and shuts.
    fn cleave(&mut self, r: &Rules, e: &Engine, u: &Body, by: Who, dmg: f32) {
        let w = &r.sky.verdict;
        let half = w.long / 2.;
        let p = u.pos.along(u.yaw, w.from + half);
        self.omen(r, Omen::Cleft, p, 0., u.yaw, w.long, &[e.full as u8 as f32]);
        for i in 0..1 + e.full as usize {
            let yaw = u.yaw + i as f32 * std::f32::consts::FRAC_PI_2;
            let lane = |from: f32, to: f32, share: f32, f: Force| Late::Rake {
                p,
                yaw,
                from,
                to,
                half: 5.,
                dmg: dmg * share,
                f,
            };
            self.later(i as f32 * 0.2, by, lane(-half, half, 4., force(1.5, 1.6)));
            for k in 0..4 {
                let from = -half + k as f32 * half / 2.;
                self.later(w.bursts + k as f32 * 0.13, by, lane(from, from + half / 2., 0.8, force(0., 0.6)))
            }
            self.later(w.shuts, by, lane(-half, half, 0.8, force(2.5, 0.6)))
        }
    }
    fn invert(&mut self, r: &Rules, e: &mut Engine, u: &Body, k: usize, dmg: f32) {
        let by = self.s.who(u);
        let w = &r.sky.invert;
        let wide = w.r * if e.full { 1.25 } else { 1. };
        if k == 0 {
            e.focus = u.pos.along(u.yaw, math::sqrt(u.pos.dist2(e.aim)).clamp(9., 16.));
            self.omen(r, Omen::Weightless, e.focus, 0., u.yaw, wide, &[]);
            let lasts = w.down - w.lift;
            for q in self.in_disc(r, by, e.focus, wide) {
                if !self.firm(r, q.i) {
                    self.s.units[q.i].lift = crate::war::Lift::hang(self.s.step, lasts, q.id)
                }
            }
            return self.blast(r, by, e.focus, wide, dmg * 0.1, force(0., lasts + 0.3).rim(1.));
        }
        self.omen(r, Omen::Slam, e.focus, 0., u.yaw, wide, &[]);
        self.blast(r, by, e.focus, wide, dmg * 4.2, force(0., 1.2).rim(0.9));
        // The wave of it goes on over the ground outside.
        let f = force(4., 0.6).rim(0.7);
        self.later(0.12, by, Late::Blast { p: e.focus, r: wide * 1.5, dmg: dmg * 0.6, f })
    }
    /// The last skill: he draws the stars out of the sky into one sun, and rolls it over them.
    fn finish(&mut self, r: &Rules, e: &mut Engine, u: &Body, k: usize, dmg: f32) {
        let by = self.s.who(u);
        let w = &r.sky.end;
        if k == 0 {
            e.focus = u.pos.along(u.yaw, math::sqrt(u.pos.dist2(e.aim)).clamp(16., 20.));
            self.omen(r, Omen::Night, e.focus, 0., u.yaw, w.r, &[])
        }
        let p = e.focus;
        match k {
            1 => self.blast(r, by, p, w.r, dmg * 0.2, force(0., w.burst - w.still + 0.2).rim(1.)),
            2 => {
                for i in 0..16 {
                    self.later(i as f32 * 0.1, by, Late::Draw { p, dmg: dmg * 0.06 })
                }
            }
            3 => {
                let q = u.pos.along(u.yaw, w.arm);
                self.omen(r, Omen::Sunk, q, 0., u.yaw, 5.6, &[]);
                self.blast(r, by, q, 7., dmg, force(0., 1.4).rim(0.7));
                for i in 1..10 {
                    self.later(i as f32 * 0.12, by, Late::Roll { dmg: dmg * 0.25 })
                }
            }
            4 => {
                self.omen(r, Omen::Supernova, p, 0., u.yaw, w.r + 2., &[]);
                self.blast(r, by, p, w.r + 2., dmg * 5., force(8., 2.).rim(0.6));
                if e.full {
                    self.later(0.75, by, Late::Aftershock { p, yaw: u.yaw, dmg: dmg * 2. })
                }
            }
            _ => {}
        }
    }
}
/// Where the titan's hill comes down: on his mark, never at his own feet.
pub fn hill_fall(u: &Body, aim: P) -> P {
    u.pos.along(u.yaw, math::sqrt(u.pos.dist2(aim)).clamp(5.5, 9.5))
}
