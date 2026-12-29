//! Pylon shocks and the shield that absorbs hits for nearby allies.
use super::*;
impl Sim {
    /// Whoever comes near a pylon or crosses the line between two is shocked and slowed, nobody twice in one beat.
    pub(super) fn shock(&mut self, r: &Rules) {
        let d = &r.sky.yard.shock;
        const TOP: f32 = 4.4;
        const SPARKS: usize = 8;
        let on = |w: &&Plant| w.id == P05 && w.run;
        let posts: Vec<(SeatId, P)> = self.s.war_of_forge.plants.iter().filter(on).map(|w| (w.seat, w.p)).collect();
        let mut struck: Vec<(Foe, P, SeatId)> = vec![];
        let mut take = |all: Vec<Foe>, from: P, seat: SeatId| {
            for q in all {
                if !struck.iter().any(|s| s.0.id == q.id) {
                    struck.push((q, from, seat))
                }
            }
        };
        for &(seat, p) in &posts {
            take(self.foes_near(r, seat, p, d.r), p, seat)
        }
        for (a, b) in self.s.fences(r) {
            let Some(&(seat, _)) = posts.iter().find(|w| w.1 == a) else { continue };
            let long = math::sqrt(a.dist2(b));
            let (s, c) = math::sin_cos(a.aim(b));
            let mut all = self.foes_near(r, seat, a.along(a.aim(b), long / 2.), long / 2.);
            all.retain(|q| {
                let (x, z) = (q.p.0 - a.0, q.p.1 - a.1);
                let u = x * s + z * c;
                u >= 0. && u <= long && (x * c - z * s).abs() <= d.wide + q.r
            });
            take(all, a, seat)
        }
        for (k, (q, from, seat)) in struck.into_iter().enumerate() {
            if k < SPARKS {
                let y = r.units[self.s.units[q.i].k].height * 0.5;
                self.omen(r, Omen::Shock, (q.p, y), 0., 1., &[from.0, TOP, from.1, q.p.0, y, q.p.1])
            }
            if !self.firm(r, q.i) {
                self.s.units[q.i].condition.shocked = self.s.step + ticks(d.slowed)
            }
            let by = self.machine_hand(r, seat, DamageKind::MAGIC);
            self.harm(r, by, q.i, d.dmg)
        }
    }
    /// What it stopped since the last step comes off its strength. The first that covers somebody takes the blow alone.
    pub(super) fn shelter_yard(&mut self, r: &Rules, w: &mut Plant) {
        let d = &r.sky.yard.ward;
        w.calm += DT;
        if w.gone > 0. {
            w.rose = 0.;
            if w.run {
                w.gone -= DT * if self.s.trial { 6. } else { 1. }
            }
            if w.gone <= 0. {
                (w.left, w.gone) = (d.bears, 0.)
            }
            return;
        }
        w.rose = (w.rose + if w.run { DT } else { -DT } / d.close).clamp(0., 1.);
        if !w.closed() {
            return;
        }
        if w.calm >= d.calm {
            w.left = (w.left + d.bears * d.mend * DT).min(d.bears)
        }
        self.absorb_hits(r, w)
    }
    fn absorb_hits(&mut self, r: &Rules, w: &mut Plant) {
        let d = &r.sky.yard.ward;
        let now = self.s.step;
        let mut dents = vec![];
        self.near.visit(w.p, d.r, |j| {
            let u = &mut self.s.units[j];
            if u.alive() && self.s.teams.friendly(w.seat, u.seat) && u.pos.dist2(w.p) <= d.r * d.r {
                let held = std::mem::take(&mut u.condition.screened);
                if held > 0. {
                    dents.push((u.pos, held))
                }
                u.condition.screen = now + 2
            }
            true
        });
        for b in &mut self.s.sites {
            if b.hp > 0. && self.s.teams.friendly(w.seat, b.seat) && b.p.dist2(w.p) <= d.r * d.r {
                let held = std::mem::take(&mut b.screened);
                if held > 0. {
                    dents.push((b.p, held))
                }
                b.screen = now + 2
            }
        }
        for (p, held) in dents {
            if w.calm > 0.12 {
                self.omen(r, Omen::Dent, (p, 1.), 0., 1., &[w.p.0, 0., w.p.1])
            }
            w.left -= held;
            w.calm = 0.;
            if w.left <= 0. {
                w.left = 0.;
                w.gone = d.down;
                self.omen(r, Omen::Burst, (p, 2.), 0., d.r, &[w.p.0, 0., w.p.1]);
                break;
            }
        }
        if w.gone > 0. {
            self.unscreen(w.p, d.r)
        }
    }
    /// A broken shield covers nobody from this moment on.
    fn unscreen(&mut self, p: P, reach: f32) {
        self.near.visit(p, reach, |j| {
            self.s.units[j].condition.screen = 0;
            true
        });
        for b in self.s.sites.iter_mut().filter(|b| b.p.dist2(p) <= reach * reach) {
            b.screen = 0
        }
    }
    /// In the laboratory nobody shoots at a shield, so the room does.
    pub(crate) fn try_shield(&mut self, r: &Rules, site: u32) {
        let d = &r.sky.yard.ward;
        let turn = (self.s.step % 97) as f32 * 2.4;
        let Some(w) = self.s.war_of_forge.plants.iter_mut().find(|w| w.site == site && w.closed()) else { return };
        w.left = (w.left - d.bears / 26.).max(0.);
        w.calm = 0.;
        let p = w.p;
        let at = p.along(turn, d.r * 0.8);
        let broken = w.left <= 0.;
        if broken {
            w.gone = d.down
        }
        let sign = if broken { Omen::Burst } else { Omen::Dent };
        self.omen(r, sign, (at, 1.), 0., if broken { d.r } else { 1. }, &[p.0, 0., p.1])
    }
}
