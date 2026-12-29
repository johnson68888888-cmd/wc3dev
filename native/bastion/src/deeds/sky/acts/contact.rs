//! Contact points and strike patterns for the forge fighters.
use super::*;
impl Sim {
    pub(in crate::deeds::sky) fn beat(
        &mut self,
        r: &Rules,
        m: &Machine,
        e: &mut Engine,
        i: usize,
        Contact { act, k, at }: Contact,
    ) {
        let u = self.s.units[i];
        let by = self.s.who(&u);
        let dmg = self.swing(r, by);
        let (p, y) = muzzle(&u, at);

        let hit = Impact { u: &u, by, act, k, p, y, dmg };
        match m.role {
            Role::Guard => self.guard_strike(r, m, hit),
            Role::Falcon => self.falcon(r, hit),
            Role::Wolf => self.wolf(r, e, hit),
            Role::Healer => self.healer(r, m, hit),
            Role::Drake => self.drake(r, e, hit),
            Role::Emperor => self.emperor(r, e, hit),
            Role::Ascended => self.ascended(r, e, hit),
            Role::Scorpion => self.sting(r, e, &u, act, (p, y), dmg),
            Role::Arbiter => self.arbitrate(r, hit),
            Role::Titan => self.titan(r, e, hit),
        }
    }
    fn guard_strike(&mut self, r: &Rules, m: &Machine, hit: Impact) {
        let Impact { u, by, act, p, y, dmg, .. } = hit;
        let yaw = u.yaw;
        if act != Feat::Skill {
            self.sector(r, by, (u.pos, yaw), [m.body + m.reach + 0.9, 0.75], dmg, force(1.9, 0.));
            self.omen(r, Omen::Fist, (p, y), yaw, 1., &[])
        } else {
            self.omen(r, Omen::Quake, (p, 0.), yaw, 5.4, &[3.]);
            for k in 0..3 {
                let dmg = dmg * if k > 0 { 0.7 } else { 1.4 };
                let f = force(2.6, 1.2).rim(0.8);
                self.later(k as f32 * 0.1, by, Late::Blast { p, r: 2. + k as f32 * 1.7, dmg, f })
            }
        }
    }
    fn falcon(&mut self, r: &Rules, hit: Impact) {
        let Impact { u, by, act, p, y, dmg, .. } = hit;
        let yaw = u.yaw;
        if act != Feat::Skill {
            self.sector(r, by, (u.pos, yaw), [5.4, 0.6], dmg, force(1.2, 0.));
            self.omen(r, Omen::Rend, (p, y), yaw, 1.1, &[])
        }
        // The boom is late: it follows the machine along its path.
        else {
            let p = u.pos.along(yaw, -4.);
            self.omen(r, Omen::Gale, (p, 0.), yaw, 22., &[0.2]);
            let f = force(3., 0.8).once(self.group());
            for k in 0..8 {
                let from = k as f32 * 2.8;
                let deed = Late::Rake { p, yaw, from, to: from + 2.8, half: 2.3, dmg: dmg * 2., f };
                self.later(0.2 + k as f32 * 0.035, by, deed)
            }
        }
    }
    fn wolf(&mut self, r: &Rules, e: &mut Engine, hit: Impact) {
        let Impact { u, by, act, k, p, y, dmg } = hit;
        let yaw = u.yaw;
        if act != Feat::Skill {
            self.sector(r, by, (u.pos, yaw), [3.6, 0.7], dmg, force(0.8, 0.4));
            self.omen(r, Omen::Rend, (p, y), yaw, 1.3, &[])
        } else if k < 3 {
            let mut all = self.sector(r, by, (u.pos, yaw), [4., 0.9], dmg, force(0.6, 1.6));
            all.truncate(5);
            self.omen(r, Omen::Rend, (p, y), yaw, 1.7, &[]);
            for id in all {
                if let Some(q) = self.body_of(r, id) {
                    self.omen(r, Omen::Seal, (P(q[0], q[2]), q[1]), 0., 1., &[1.95 - e.t, id as f32])
                }
                e.seals.push(id)
            }
        } else {
            self.howl(r, e, u, (p, y), dmg)
        }
    }
    fn healer(&mut self, r: &Rules, m: &Machine, hit: Impact) {
        let Impact { u, by, act, p, y, dmg, .. } = hit;
        let yaw = u.yaw;
        if act == Feat::Skill {
            self.omen(r, Omen::Pulse, (u.pos, 0.), yaw, 9., &[2.]);
            for (j, _) in self.worn(u, 11.) {
                self.weld(r, (p, y), j, &r.sky.mend.dome, 1.5)
            }
            self.blast(r, by, u.pos, 9., dmg * 1.5, force(1.2, 2.2).rim(1.))
        } else {
            match self.worn(u, 9.).first() {
                Some(&(j, _)) => self.weld(r, (p, y), j, &r.sky.mend.weld, 1.2),
                None => self.current(r, u, (p, y), 3, [m.reach + 2., 5.], dmg),
            }
        }
    }
    fn arbitrate(&mut self, r: &Rules, hit: Impact) {
        let Impact { u, by, act, k, dmg, .. } = hit;
        let yaw = u.yaw;
        match act {
            _ if act != Feat::Skill => {
                self.sector(r, by, (u.pos, yaw), [4.2, 1.15], dmg, force(1., 0.));
                self.omen(r, Omen::Slash, (u.pos, 0.), yaw, 3.7, &[if act == Feat::AttackL { -1. } else { 1. }])
            }
            _ if k == 0 => {}
            // The line he went through opens a moment after him.
            _ => {
                let p = u.pos.along(yaw, -9.5);
                self.omen(r, Omen::Slash, (u.pos, 0.), yaw, 4.6, &[1.]);
                self.omen(r, Omen::Parting, (p, 0.), yaw, 13., &[0.32]);
                let f = force(1.6, 0.);
                self.later(0.32, by, Late::Rake { p, yaw, from: 0., to: 13., half: 1.7, dmg: dmg * 2.4, f })
            }
        }
    }
    fn titan(&mut self, r: &Rules, e: &Engine, hit: Impact) {
        let Impact { u, by, act, k, p, dmg, .. } = hit;
        let yaw = u.yaw;
        match act {
            _ if act != Feat::Skill => {
                self.blast(r, by, p, 3.1, dmg, force(2.6, 0.7).rim(0.7));
                self.omen(r, Omen::Crush, (p, 0.), yaw, 3.1, &[])
            }
            _ if k == 0 => {
                self.omen(r, Omen::Dig, (p, 0.), yaw, 1., &[]);
                self.blast(r, by, p, 3.4, dmg * 0.5, force(1.6, 1.6).rim(1.))
            }
            _ => {
                let p = hill_fall(u, e.aim);
                self.omen(r, Omen::Shatter, (p, 0.), yaw, 11., &[u.pos.0, u.pos.1]);
                for (w, share) in [1.5, 0.8, 0.6].into_iter().enumerate() {
                    let f = force(3.6, 1.3).rim(1.);
                    let deed = Late::Blast { p, r: 4. + w as f32 * 3.5, dmg: dmg * share, f };
                    self.later(w as f32 * 0.2, by, deed)
                }
            }
        }
    }
    /// Every seal calls its own bolt, nearest first, so close together that the ear hears one.
    fn howl(&mut self, r: &Rules, e: &Engine, u: &Body, (p, y): (P, f32), dmg: f32) {
        self.omen(r, Omen::Pulse, (u.pos, 0.), u.yaw, 5., &[1.]);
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
            self.omen(r, Omen::Spark, (p, y), u.yaw, 1.5, &[])
        }
    }
    fn sting(&mut self, r: &Rules, e: &Engine, u: &Body, act: Feat, (p, y): (P, f32), dmg: f32) {
        let by = self.s.who(u);
        let yaw = u.yaw;
        if act == Feat::Attack {
            self.sector(r, by, (u.pos, yaw), [4.9, 0.55], dmg, force(0.5, 0.7));
            return self.omen(r, Omen::Rend, (p, y), yaw, 1.7, &[]);
        }
        if act == Feat::Shot {
            self.omen(r, Omen::Muzzle, (p, y), yaw, 1.3, &[-0.1]);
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
        self.omen(r, Omen::Muzzle, (p, y), yaw, 2.2, &[-0.3]);
        self.omen(r, Omen::Rift, (q, 0.), yaw, LONG, &[]);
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
}
