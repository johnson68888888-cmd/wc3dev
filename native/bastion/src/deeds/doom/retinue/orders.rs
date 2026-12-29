//! Servants choose a target and execute their attacks.
use super::*;
impl Sim {
    pub(super) fn serve(&mut self, r: &Rules, s: &mut Servant) -> bool {
        let now = self.s.step;
        let Some(i) = self.place_of(s.id).filter(|&i| self.s.units[i].alive()) else { return false };
        let lady = self.s.war.actors.iter().find(|a| a.id == s.by && a.clip != war::DEATH).copied();
        if s.by != s.id {
            let Some(a) = lady else { return false };
            // They swear themselves to what she becomes, and are not called back any more.
            if a.form == war::ANCESTOR || r.war.forms[a.form].clips[a.clip].key == Stunt::Redden {
                s.until = u32::MAX
            }
        }
        if now >= s.until {
            return false;
        }
        s.was = s.t;
        s.t += DT;
        let u = &mut self.s.units[i];
        // He never strikes the common blow of the crowd or of a soldier.
        (u.windup, u.swing) = (0, 0);
        if self.s.teams.guided(u.seat) {
            u.cool = now + 3
        }
        u.hide = if s.act == Task::Emerge && s.t < steps::OPEN { 1. } else { 0. };
        if s.act == Task::Rest {
            self.ponder(r, s, i)
        } else {
            self.enact(r, s, i)
        }
        if let Some(a) = lady.filter(|a| s.act != Task::Emerge && !self.s.buried(r, a)) {
            self.make_way(r, &a, i)
        }
        true
    }
    fn stand(&mut self, i: usize) {
        let u = &mut self.s.units[i];
        u.prev = u.pos;
        u.condition.casting = self.s.step + 1
    }
    fn carry(&mut self, i: usize, q: P) {
        if self.field.pass(q, self.s.units[i].seat) {
            self.s.units[i].pos = q
        }
    }
    /// Nobody stands in her train: who is caught in it walks out of it.
    fn make_way(&mut self, r: &Rules, lady: &Lord, i: usize) {
        let k = r.war.forms[lady.form].scale;
        let (s, c) = math::sin_cos(lady.yaw);
        let u = self.s.units[i].pos;
        let (x, z) = ((u.0 - lady.last.0) / k, (u.1 - lady.last.1) / k);
        let along = (x * s + z * c).clamp(skirt::BACK, skirt::AHEAD);
        let (ox, oz) = (x - s * along, z - c * along);
        let d = math::hypot(ox, oz);
        if d >= skirt::R {
            return;
        }
        let by = (skirt::R - d).min(skirt::SPEED * DT) * k;
        // Right on her line: to her right.
        let (ux, uz) = if d > 0.05 { (ox / d, oz / d) } else { (-c, s) };
        self.carry(i, u.offset(ux * by, uz * by))
    }
    /// Between two moves: whoever is in reach is faced and struck, otherwise he walks on with the horde.
    fn ponder(&mut self, r: &Rules, s: &mut Servant, i: usize) {
        s.rest -= DT;
        s.skill -= DT;
        let d = &r.doom.servants[s.who];
        let u = self.s.units[i];
        if u.goal.is_some() || u.stun.max(u.rise) > self.s.step {
            return;
        }
        let k = s.h.k;
        let (x, z) = (u.pos.0 / k, u.pos.1 / k);
        // In the laboratory he does only what is asked for.
        let asked = self.lab.as_ref().filter(|_| s.by == s.id).map(|l| (l.blows(), l.slot() == Some(0)));
        let (blows, feats) = asked.unwrap_or((true, true));
        let ready = s.skill <= 0. && feats;
        let near = self.prey(r, s.h, x, z, if ready { d.from } else { d.reach });
        let far = |p: &Prey| p.from(x, z).2 - p.r;
        // The one he is at already, while in reach: with a ring of them about him the nearest changes too fast to face.
        let kept = near.iter().find(|p| p.id == s.mark && far(p) < d.reach);
        let Some(p) = kept.or_else(|| near.iter().find(|p| p.kind != Breed::Wall)).or(near.first()).copied() else {
            s.mark = 0;
            return;
        };
        if !blows && !feats {
            return;
        }
        s.mark = p.id;
        self.stand(i);
        let me = &mut self.s.units[i];
        let off = wrap(math::atan2(p.x - x, p.z - z) - me.yaw);
        me.yaw += off.clamp(-TURN * DT, TURN * DT);
        if off.abs() - TURN * DT >= 0.15 || !(ready || s.rest <= 0. && blows) {
            return;
        }
        s.rest = d.wait;
        (s.t, s.was) = (0., 0.);
        s.act = Task::Strike;
        if ready {
            s.act = Task::Feat;
            s.skill = if asked.is_some() { 1. } else { d.skill };
            s.left = u.pos;
            let (ax, az) = self.thick(r, s.h, p.x, p.z);
            s.aim = P(ax * k, az * k)
        }
    }
    /// One step of the move he is in. Nothing breaks it off but his death.
    fn enact(&mut self, r: &Rules, s: &mut Servant, i: usize) {
        self.stand(i);
        let d = &r.doom.servants[s.who];
        let (u, k) = (self.s.units[i], s.h.k);
        let share = |from: f32, to: f32| ((s.t.min(to) - s.was.max(from)) / (to - from)).max(0.);
        match (s.act, s.who) {
            (Task::Emerge, _) => {
                let by = share(steps::FROM, steps::TO) * steps::FAR * k;
                self.carry(i, u.pos.along(u.yaw, by))
            }
            (Task::Feat, GUARD) => {
                let by: f32 = d.feat.hits.iter().map(|h| share(h - moons::QUICK, *h)).sum();
                self.carry(i, u.pos.along(u.yaw, by * moons::RUSH * k))
            }
            (Task::Feat, HEADSMAN) if s.leapt(d, s.t) > 0. && s.leapt(d, s.was) < 1. => {
                let on = s.leapt(d, s.t);
                self.carry(i, s.left.offset((s.aim.0 - s.left.0) * on, (s.aim.1 - s.left.1) * on))
            }
            _ => {}
        }
        if let Some(act) = d.act(s.act) {
            for n in (Beats { was: s.was, t: s.t }).hits(&act.hits) {
                self.serve_blow(r, s, i, n)
            }
        }
        if s.t >= d.seconds(s.act) {
            s.act = Task::Rest;
            (s.t, s.was) = (0., 0.)
        }
    }
    fn serve_blow(&mut self, r: &Rules, s: &Servant, i: usize, n: usize) {
        let d = &r.doom.servants[s.who];
        let (u, h) = (self.s.units[i], s.h);
        let (x, z, yaw) = (u.pos.0 / h.k, u.pos.1 / h.k, u.yaw);
        let at = [x, 0., z];
        match (s.act, s.who) {
            (Task::Strike, GUARD) => {
                self.portend(Sign::Lunge, h, at, yaw, d.reach, &[]);
                for p in self.prey(r, h, x, z, d.reach + 1.) {
                    if p.in_strip(x, z, yaw, 0., d.reach, STAB) {
                        self.maul(r, h, &p, None, Blow::damage(d.share));
                    }
                }
            }
            (Task::Strike, WARLOCK) => {
                let Some(p) = self.known(r, h, s.mark) else { return };
                let (sy, cy) = math::sin_cos(yaw);
                self.portend(Sign::Bolt, h, [x + sy * 2., 4.6, z + cy * 2.], yaw, 0.4, &[p.x, p.z]);
                self.owe(h, 0.4, Fate::Bolt, &[s.mark as f32], true)
            }
            (Task::Strike, _) => {
                self.portend(Sign::Mow, h, at, yaw, d.reach, &[]);
                for p in self.fanned(r, h, [x, z, yaw], d.reach, MOWS) {
                    self.maul(r, h, &p, None, Blow::damage(d.share));
                }
            }
            (_, GUARD) => {
                self.portend(Sign::Moon, h, at, yaw, moons::RUNS, &[n as f32]);
                self.owe(h, moons::OVER * 0.5, Fate::Moon, &[x, z, yaw, n as f32], true)
            }
            (_, WARLOCK) => {
                let (ax, az) = (s.aim.0 / h.k, s.aim.1 / h.k);
                self.portend(Sign::Starfall, h, [ax, 0., az], yaw, star::R, &[x, star::HIGH, z]);
                self.owe(h, star::FALLS + star::LASTS * 0.5, Fate::Star, &[ax, az, 0.], true);
                self.owe(h, star::BURSTS, Fate::Star, &[ax, az, 1.], true)
            }
            _ => {
                self.portend(Sign::Harvest, h, at, yaw, harvest::R, &[]);
                for p in self.prey(r, h, x, z, harvest::R) {
                    self.maul(r, h, &p, None, Blow { hold: 0.4, ..Blow::damage(harvest::SHARE) });
                }
                self.owe(h, harvest::DRAWS, Fate::Hooks, &[x, z], true);
                self.owe(h, harvest::BURSTS + 0.16, Fate::Hooked, &[x, z], true)
            }
        }
    }
    /// Whoever has that number, if he lives.
    fn known(&self, r: &Rules, h: Hand, id: u32) -> Option<Prey> {
        if let Some(&i) = self.near.index_of(&id) {
            let u = self.s.units.get(i).filter(|u| u.id == id && u.alive())?;
            let kind = if u.hero() { Breed::Hero } else { Breed::Man };
            return Some(Prey { kind, i, id, x: u.pos.0 / h.k, z: u.pos.1 / h.k, r: r.units[u.k].body / h.k });
        }
        let i = self.s.sites.iter().position(|b| b.id == id && b.hp > 0.)?;
        let p = self.s.sites[i].p;
        Some(Prey { kind: Breed::Wall, i, id, x: p.0 / h.k, z: p.1 / h.k, r: 0. })
    }
}
/// What lands after the beat that called for it.
pub fn befall(g: &mut Sim, r: &Rules, d: &Due) {
    let (h, a) = (d.h, &d.a);
    if d.deed == Fate::Bolt {
        if let Some(p) = g.known(r, h, a[0] as u32) {
            g.maul(r, h, &p, None, Blow::damage(r.doom.servants[WARLOCK].share));
        }
        return;
    }
    let (x, z) = (a[0], a[1]);
    let reach = match d.deed {
        Fate::Moon => moons::RUNS + 2.,
        Fate::Star => star::R,
        _ => harvest::R,
    };
    for p in g.prey(r, h, x, z, reach) {
        let (dx, dz, far) = p.from(x, z);
        let (way, blow) = match d.deed {
            Fate::Moon if !p.in_strip(x, z, a[2], 0., moons::RUNS, moons::HALF) => continue,
            Fate::Moon => {
                let shove = if a[3] == 2. { 2. } else { 0.6 };
                (Some((dx, dz)), Blow { shove, ..Blow::damage(moons::SHARE) })
            }
            Fate::Star if a[2] == 0. => (None, Blow { hold: 0.6, ..Blow::damage(star::SHARE) }),
            Fate::Star => (None, Blow { lift: 1.6, ..Blow::damage(star::BURST) }),
            // Hooked and drawn in, nobody past the middle.
            Fate::Hooks => (Some((dx, dz)), Blow { shove: -far.min(2.), ..Blow::default() }),
            _ => (None, Blow { lift: 2., ..Blow::damage(harvest::BURST) }),
        };
        g.maul(r, h, &p, way, blow);
    }
}
