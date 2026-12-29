//! Drake and emperor strikes, including the ascended moves.
use super::*;
impl Sim {
    pub(super) fn drake(&mut self, r: &Rules, e: &mut Engine, hit: Impact) {
        let Impact { u, by, act, k, p, y, dmg, .. } = hit;
        if act == Feat::Attack {
            self.sector(r, by, (u.pos, u.yaw), [6.6, 0.5], dmg, force(1.3, 0.5));
            return self.omen(r, Omen::Gnash, (p, y), u.yaw, 1., &[]);
        }
        if act == Feat::Breath {
            let yaw = u.yaw + 0.42 - k as f32 * 0.21;
            self.omen(r, Omen::Starfire, (p, y), yaw, 9.5, &[0.24]);
            self.sector(r, by, (p.along(yaw, -1.5), yaw), [11., 0.3], dmg * 0.4, force(0.7, 0.));
            return;
        }
        if k < 4 {
            // A burning line from its feet towards the mark.
            let d = math::sqrt(u.pos.dist2(e.aim));
            let q = u.pos.along(u.yaw, 3.5 + (d.max(6.) + 0.5) * k as f32 / 3.);
            self.omen(r, Omen::Starfire, (p, y), u.yaw, 0., &[0.24, q.0, 0., q.1]);
            return self.blast(r, by, q, 2.7, dmg * 0.5, force(1., 0.));
        }
        let q = u.pos.along(u.yaw, 2.);
        self.omen(r, Omen::Crown, (q, 0.), u.yaw, 8.5, &[]);
        self.blast(r, by, q, 8.5, dmg * 1.8, force(1.2, 1.6).rim(0.6));
        // The crystal holds them, then it bursts.
        self.later(r.sky.crown, by, Late::Blast { p: q, r: 9., dmg: dmg * 0.8, f: force(4.5, 0.).rim(1.) })
    }
    pub(super) fn emperor(&mut self, r: &Rules, e: &mut Engine, hit: Impact) {
        let Impact { u, by, act, k, p, dmg, .. } = hit;
        let yaw = u.yaw;
        match act {
            Feat::Attack | Feat::AttackL => {
                self.omen(r, Omen::Fulgur, (p, 0.), yaw, 5., &[]);
                self.omen(r, Omen::Fork, (p, 0.), 0., 1.6, &[p.0 + 2., 22., p.1 - 2., p.0, 0.1, p.1]);
                self.blast(r, by, p, 4.4, dmg, force(3.2, 1.).rim(0.6));
                e.charge += 1;
                if e.charge >= 3 {
                    // The third blow opens the heart: its current goes from body to body.
                    e.charge = 0;
                    self.current(r, u, muzzle(u, [2.3, 4.3, 0.]), 9, [16., 7.], dmg * 0.6)
                }
            }
            Feat::Clap => {
                self.omen(r, Omen::Squall, (u.pos, 0.), yaw, 19., &[]);
                // The great one is steel, not only wind.
                self.omen(r, Omen::Scythes, (u.pos, 0.), yaw, 19., &[]);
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
                self.sector(r, by, (u.pos, yaw), [16., 0.13], dmg * 0.32, force(0.6, 0.));
                if k.is_multiple_of(2) {
                    let f = force(2., 0.);
                    self.later(0.75, by, Late::Geyser { p: u.pos.along(yaw, 13.), size: 3., dmg: dmg * 0.5, f })
                }
            }
            Feat::Cannon => self.furrow(r, by, p, yaw, dmg),
            Feat::Wake => {
                self.omen(r, Omen::Pulse, (u.pos, 0.), yaw, 13., &[1.]);
                self.blast(r, by, u.pos, 12., dmg * 0.2, force(4.5, 1.).rim(1.))
            }
            Feat::Ascend => self.omen(r, Omen::Unveil, (u.pos, 0.), yaw, 1., &[]),
            _ => {}
        }
    }
    fn furrow(&mut self, r: &Rules, by: Who, p: P, yaw: f32, dmg: f32) {
        let long = r.sky.cannon.long;
        self.omen(r, Omen::Furrow, (p, 0.), yaw, long, &[]);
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
    pub(super) fn ascended(&mut self, r: &Rules, e: &mut Engine, hit: Impact) {
        let Impact { u, by, act, k, p, dmg, .. } = hit;
        let (yaw, o) = (u.yaw, u.pos);
        match act {
            // The claw goes through crowd and ground. What it leaves open bursts a moment later, all the way out.
            Feat::Attack | Feat::AttackL => {
                self.sector(r, by, (o, yaw), [11.5, 0.75], dmg * 0.75, force(1.2, 0.6));
                self.omen(r, Omen::Maul, (o, 0.), yaw, 14., &[if act == Feat::Attack { 1. } else { -1. }]);
                let f = force(3., 0.5);
                self.later(0.42, by, Late::Sector { p: o, yaw, r: 14., half: 0.5, dmg: dmg * 0.65, f })
            }
            Feat::Dive if k == 0 => {
                self.omen(r, Omen::Launch, (o, 0.), yaw, 5., &[]);
                self.blast(r, by, o, 5., dmg * 0.3, force(3., 0.))
            }
            // He is what falls.
            Feat::Dive => {
                self.omen(r, Omen::Crater, (p, 0.), yaw, 11., &[]);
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
                self.omen(r, Omen::Pulse, (o, 0.), yaw, 16., &[1.]);
                self.blast(r, by, o, 13., dmg * 0.6, force(6., 1.2).rim(0.8))
            }
            Feat::Born => {
                self.omen(r, Omen::Quake, (o, 0.), yaw, 11., &[3., 1.]);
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
        self.omen(r, Omen::Cleft, (p, 0.), u.yaw, w.long, &[e.full as u8 as f32]);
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
            self.omen(r, Omen::Weightless, (e.focus, 0.), u.yaw, wide, &[]);
            let lasts = w.down - w.lift;
            for q in self.in_disc(r, by, e.focus, wide) {
                if !self.firm(r, q.i) {
                    self.s.units[q.i].lift = crate::war::Lift::hang(self.s.step, lasts, q.id)
                }
            }
            return self.blast(r, by, e.focus, wide, dmg * 0.1, force(0., lasts + 0.3).rim(1.));
        }
        self.omen(r, Omen::Slam, (e.focus, 0.), u.yaw, wide, &[]);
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
            self.omen(r, Omen::Night, (e.focus, 0.), u.yaw, w.r, &[])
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
                self.omen(r, Omen::Sunk, (q, 0.), u.yaw, 5.6, &[]);
                self.blast(r, by, q, 7., dmg, force(0., 1.4).rim(0.7));
                for i in 1..10 {
                    self.later(i as f32 * 0.12, by, Late::Roll { dmg: dmg * 0.25 })
                }
            }
            4 => {
                self.omen(r, Omen::Supernova, (p, 0.), u.yaw, w.r + 2., &[]);
                self.blast(r, by, p, w.r + 2., dmg * 5., force(8., 2.).rim(0.6));
                if e.full {
                    self.later(0.75, by, Late::Aftershock { p, yaw: u.yaw, dmg: dmg * 2. })
                }
            }
            _ => {}
        }
    }
}
