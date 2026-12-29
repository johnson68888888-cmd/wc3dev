//! Attack and impact patterns of the seven towers.
use super::*;
impl Sim {
    pub(super) fn loose(&mut self, r: &Rules, d: &Plan, s: &mut Spire) {
        self.s.realm.serial += 1;
        s.cast = self.s.realm.serial;
        let h = self.tower_hand(r, s, s.cast);
        let from = s.muzzle(d, s.look);
        let leaves = match s.kind {
            Tower::Ember => Sign::CastT02,
            Tower::Storm => Sign::CastT03,
            Tower::Rime => Sign::CastT04,
            Tower::Lance => Sign::CastT05,
            _ => Sign::CastT07,
        };
        self.sign(r, leaves, (P(from[0], from[2]), from[1]), s.look[0], 1., &[]);
        s.cuts = 0;
        s.foot = s.beam_at(d, 0.).1;
        match s.kind {
            Tower::Ember => self.pour(r, s, h, &from),
            Tower::Storm => {
                let linked = self.s.spring_at(r, s.seat, s.p).is_some();
                self.chain_on(
                    r,
                    h,
                    from,
                    s.mark,
                    if linked { skybolt::LINKED } else { skybolt::LINKS },
                    skybolt::REACH,
                );
                let p = self.crowd(r, s, h, skybolt::R);
                self.sign(r, Sign::StormEye, (p, 0.), 0., skybolt::R, &from);
                let h = Hand { dmg: h.dmg * skybolt::SHARE, ..h };
                self.falls_due(skybolt::WAIT, Fate::SkyBolt, h, (p, 0.), skybolt::R, &[])
            }
            Tower::Rime => {
                let p = self.crowd(r, s, h, comet::R);
                self.sign(r, Sign::Comet, (p, 0.), 0., comet::R, &from);
                self.falls_due(comet::FALLS, Fate::Glacier, h, (p, 0.), comet::R, &[])
            }
            Tower::Doom => {
                self.starfall(r, s, h, &from);
                s.charge = 0.
            }
            _ => {}
        }
    }
    /// The spot in reach with the most foes about it.
    fn crowd(&self, r: &Rules, s: &Spire, h: Hand, wide: f32) -> P {
        let mut all = self.in_disc(r, h.by, s.p, r.buildings[r.arcane.plan(s.kind).site].range);
        all.truncate(60);
        let (mut best, mut most) = (s.aim, 0);
        for q in &all {
            let n = all.iter().filter(|o| o.p.dist2(q.p) < wide * wide).count();
            if n > most {
                (best, most) = (q.p, n)
            }
        }
        best
    }
    /// A river of fire drawn across the crowd, and the ground under it burns on.
    fn pour(&mut self, r: &Rules, s: &Spire, h: Hand, from: &[f32; 3]) {
        let p = self.crowd(r, s, h, 6.);
        let across = s.p.aim(p) + std::f32::consts::FRAC_PI_2;
        self.sign(r, Sign::Breath, (p, 0.), across, breath::HALF, from);
        for k in 0..breath::BEATS {
            let u = (k as f32 + 0.5) / breath::BEATS as f32;
            let at = p.along(across, (2. * u - 1.) * breath::HALF);
            self.falls_due(0.12 + u * breath::LASTS, Fate::Scorch, h, (at, 0.), breath::R, &[])
        }
        let wait = 0.12 + breath::LASTS * 0.6;
        self.burns(Hand { dmg: h.dmg * 0.3, ..h }, p, across, [breath::HALF * 2., 2.], [wait, breath::BURNS])
    }
    /// The thickest crowd in reach is warned. Then the stars fall about it, and the greatest into its middle.
    fn starfall(&mut self, r: &Rules, s: &Spire, h: Hand, from: &[f32; 3]) {
        use sentence::*;
        let p = self.crowd(r, s, h, R);
        self.sign(r, Sign::Omen, (p, 0.), 0., R, from);
        for k in 0..STARS {
            self.falls_due(WARNS + k as f32 * APART, Fate::Doom, h, (star_spot(p, k), 0.), 4.2, &[])
        }
        self.falls_due(FALLS, Fate::Cataclysm, Hand { dmg: h.dmg * 3.5, ..h }, (p, 0.), GREAT, &[])
    }
    /// Settled on its foe the lance swings out to where its cut begins, `left` seconds before the beam.
    pub(super) fn cutting(&mut self, r: &Rules, d: &Plan, s: &mut Spire, left: f32) {
        if left <= 0. {
            self.slice(r, d, s)
        } else if left >= 0.25 {
            s.sweep = s.look[0]
        } else {
            let u = 1. - left / 0.25;
            s.look[0] = s.sweep + sweep_at(s.far, 0.) * u * u * (3. - 2. * u)
        }
    }
    /// The foot of the beam goes its way and cuts piece after piece.
    fn slice(&mut self, r: &Rules, d: &Plan, s: &mut Spire) {
        if s.cuts >= blade::CUTS {
            return;
        }
        let u = ((s.t - d.windup) / blade::LASTS).min(1.);
        s.look = s.beam_at(d, u).0;
        let h = self.tower_hand(r, s, s.cast);
        while s.cuts < blade::CUTS && u >= (s.cuts + 1) as f32 / blade::CUTS as f32 {
            s.cuts += 1;
            let foot = s.beam_at(d, s.cuts as f32 / blade::CUTS as f32).1;
            let long = math::sqrt(s.foot.dist2(foot));
            self.sign(r, Sign::Scar, (s.foot, 0.), s.foot.aim(foot), long, &[]);
            self.blast(r, h.by, foot, blade::R, h.dmg, force(0.5, 0.).rim(0.7));
            self.falls_due(blade::AFTER, Fate::Rupture, Hand { dmg: h.dmg * 0.7, ..h }, (foot, 0.), blade::R, &[]);
            s.foot = foot
        }
        if s.cuts == blade::CUTS {
            // The beam has gone out: the furrow swells, and goes up as one.
            self.sign(r, Sign::Swelling, (s.p, 0.), s.sweep, s.far, &[]);
            let h = Hand { dmg: h.dmg * upheaval::SHARE, ..h };
            self.falls_due(blade::HOLD, Fate::Upheaval, h, (s.p, s.sweep), s.far, &[])
        }
    }
    /// What a tower called down arrives.
    pub(in crate::deeds::arcane) fn tower_blow(&mut self, r: &Rules, d: &Due) {
        let (h, p, size) = (d.h, d.p, d.size);
        let (kind, f) = match d.deed {
            Fate::SkyBolt => (Some(Sign::SkyBolt), force(2., 0.9)),
            Fate::Glacier => (Some(Sign::Glacier), force(1.2, 0.5).rim(0.6)),
            Fate::Doom => (Some(Sign::Doom), force(1.2, 0.6)),
            Fate::Cataclysm => (Some(Sign::Cataclysm), force(4.5, 1.2).rim(0.6)),
            Fate::Rupture => (None, force(1.6, 0.).rim(0.6)),
            Fate::Upheaval => return self.erupted(r, d),
            _ => (None, force(0.4, 0.).rim(0.6)),
        };
        if let Some(kind) = kind {
            self.sign(r, kind, (p, 0.), 0., size, &[])
        }
        self.blast(r, h.by, p, size, h.dmg, f);
        match d.deed {
            Fate::Scorch => self.spend(r, Pair::Steam, h, p, size, 1.),
            Fate::SkyBolt => self.spend(r, Pair::Conduct, h, p, size, 0.6),
            Fate::Glacier => {
                for q in self.in_disc(r, h.by, p, size) {
                    self.chill(r, q.id, 3.5)
                }
            }
            _ => {}
        }
    }
    /// Up to three of those struck give back their frost.
    fn spend(&mut self, r: &Rules, kind: Pair, h: Hand, p: P, reach: f32, share: f32) {
        let mut n = 0;
        for q in self.in_disc(r, h.by, p, reach) {
            if n < 3 && self.pair(r, kind, h, q.id, share) {
                n += 1
            }
        }
    }
    /// All in the furrow and close behind it, each once.
    fn erupted(&mut self, r: &Rules, d: &Due) {
        self.sign(r, Sign::Upheaval, (d.p, 0.), d.yaw, d.size, &[]);
        let half = sweep_at(d.size, 1.) + 1.5 / d.size;
        for q in self.in_disc(r, d.h.by, d.p, d.size + upheaval::BEYOND) {
            let way = d.p.aim(q.p);
            if d.p.dist2(q.p) < math::square(d.size - upheaval::NEAR) || turned(d.yaw, way).abs() > half {
                continue;
            }
            self.harm(r, d.h.by, q.i, d.h.dmg);
            self.heave(r, q.i, way, upheaval::PUSH);
            self.stagger(r, q.i, upheaval::STUN)
        }
    }
    /// In the laboratory nobody shoots at a barrier, so the room does.
    pub(crate) fn try_dome(&mut self, r: &Rules, site: u32) {
        let t = self.s.step;
        let Some(w) = self.s.realm.wards.iter_mut().find(|w| w.who == site) else { return };
        let turn = (t % 97) as f32 * 2.4;
        let up = 0.2 + (t % 13) as f32 * 0.045;
        w.held += dome::BEARS / 60.;
        let (p, flat) = (w.p, w.r * math::sqrt(1. - up * up));
        let at = p.along(turn, flat);
        self.sign(r, Sign::Dent, (at, up * dome::R), turn, 1., &[p.0, 0., p.1])
    }
}
