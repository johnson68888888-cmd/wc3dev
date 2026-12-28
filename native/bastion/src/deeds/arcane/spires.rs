//! The seven towers of the court. On a spring's ground they hand each other their spells: a frost mark one leaves is
//! what the next one's bolt or flame sets off, and what the high tower counts.
use super::*;
use crate::space::reach::Reach;

#[derive(Clone, Copy, PartialEq, Eq, Deserialize, Serialize, Debug)]
pub enum Tower {
    Spring,
    Ember,
    Storm,
    Rime,
    Lance,
    Barrier,
    Doom,
}
/// One kind of tower: where its spell leaves it (`top` up, `ahead` in front, both times `size`), and its pace.
#[derive(Clone, Deserialize)]
pub struct Plan {
    pub site: Building,
    pub id: Tower,
    pub ground: f32,
    pub size: f32,
    pub every: f32,
    pub windup: f32,
    pub top: f32,
    pub ahead: f32,
    /// The landmark that must be held, and the lord who must have fallen.
    pub holds: String,
    pub master: Option<String>,
}
/// Seconds a tower stands still after its spell before it counts to the next.
const AFTER: f32 = 1.3;
pub mod breath {
    pub const LASTS: f32 = 1.2;
    pub const BEATS: usize = 9;
    pub const HALF: f32 = 9.;
    pub const R: f32 = 3.6;
    pub const BURNS: f32 = 4.;
}
pub mod skybolt {
    pub const WAIT: f32 = 0.3;
    pub const R: f32 = 6.;
    pub const SHARE: f32 = 2.6;
    pub const LINKS: usize = 6;
    pub const LINKED: usize = 9;
    pub const REACH: f32 = 9.;
}
pub mod comet {
    pub const FALLS: f32 = 0.85;
    pub const R: f32 = 8.;
}
/// The lance's one straight beam: its foot ploughs across the crowd, `SIDE` metres to each hand of its foe.
pub mod blade {
    pub const LASTS: f32 = 0.7;
    pub const SIDE: f32 = 14.;
    pub const CUTS: usize = 15;
    pub const R: f32 = 4.;
    pub const AFTER: f32 = 0.12;
    pub const DIP: f32 = 0.22;
    pub const HOLD: f32 = 0.32;
    /// Where its turret sits on the tower, up and ahead, and how far over that its barrel tips.
    pub const SEAT: [f32; 2] = [3.92, -0.5];
    pub const HINGE: f32 = 1.6;
}
/// Then the whole furrow goes up at once: metres before and behind it, share of the tower's damage.
mod upheaval {
    pub const NEAR: f32 = 5.;
    pub const BEYOND: f32 = 11.;
    pub const SHARE: f32 = 4.;
    pub const PUSH: f32 = 4.;
    pub const STUN: f32 = 1.2;
}
pub mod dome {
    pub const R: f32 = 13.;
    pub const SHOTS: i32 = 40;
    pub const BEARS: f32 = 1800.;
    pub const BACK: f32 = 20.;
    pub const BURSTS: f32 = 16.;
    pub const DMG: f32 = 240.;
}
/// Pairings the high tower waits for, or seconds without any. Then stars fall, the last of them much the greatest.
pub mod sentence {
    pub const NEEDS: u32 = 4;
    pub const ALONE: f32 = 45.;
    pub const WARNS: f32 = 1.5;
    pub const R: f32 = 12.;
    pub const STARS: usize = 9;
    pub const APART: f32 = 0.11;
    pub const LAST: f32 = 0.75;
    pub const GREAT: f32 = 10.;
    pub const FALLS: f32 = WARNS + STARS as f32 * APART + LAST;
}
/// How far off the middle the lance looks `u` of the way through its sweep: slow to bite, then hard across.
pub fn sweep_at(far: f32, u: f32) -> f32 {
    0.75f32.min(blade::SIDE / far) * (2. * u * u * (3. - 2. * u) - 1.)
}
/// Where star `k` of the constellation over `p` hangs and falls.
pub fn star_spot(p: P, k: usize) -> P {
    let turn = (k * 4) as f32 * std::f32::consts::TAU / sentence::STARS as f32;
    p.along(turn, sentence::R * if k.is_multiple_of(3) { 0.42 } else { 0.74 })
}
#[derive(Clone, Deserialize, Serialize)]
pub struct Spire {
    pub site: u32,
    pub kind: Tower,
    pub seat: SeatId,
    pub p: P,
    /// Way the building itself stands. Only the lance on its turntable follows a foe.
    pub front: f32,
    /// Way its barrel looks and how far that is bowed, now and a step ago.
    pub look: [f32; 2],
    pub was: [f32; 2],
    /// Seconds into its cast, below 0 at rest.
    pub t: f32,
    /// What it holds for its great blow, 0..1.
    pub charge: f32,
    /// How far out the lance cuts, and the middle of the cut.
    pub far: f32,
    pub sweep: f32,
    /// Pairings a spring has seen and nobody has used, and the cast that brought the last.
    pub fed: u32,
    lit: u32,
    mark: u32,
    aim: P,
    rest: f32,
    up: bool,
    down: f32,
    foot: P,
    cuts: usize,
    cast: u32,
}
impl Spire {
    fn new(b: &Site, kind: Tower, front: f32) -> Self {
        Self {
            site: b.id,
            kind,
            seat: b.seat,
            p: b.p,
            front,
            look: [front, 0.],
            was: [front, 0.],
            t: -1.,
            charge: 0.,
            far: 20.,
            sweep: 0.,
            fed: 0,
            lit: 0,
            mark: 0,
            aim: b.p,
            rest: 0.,
            up: false,
            down: 0.,
            foot: b.p,
            cuts: blade::CUTS,
            cast: 0,
        }
    }
    /// Where its spell leaves it, with the height above the tower's ground.
    pub fn muzzle(&self, d: &Plan, [yaw, dip]: [f32; 2]) -> [f32; 3] {
        let (mut up, mut out, mut way) = (d.top, d.ahead, self.front);
        if self.kind == Tower::Lance {
            let axle = blade::SEAT[0] + blade::HINGE;
            let (h, far) = (d.top - axle, d.ahead - blade::SEAT[1]);
            let (s, c) = math::sin_cos(dip);
            up = axle + h * c - far * s;
            out = blade::SEAT[1] + far * c + h * s;
            way = yaw
        }
        let p = self.p.along(way, out * d.size);
        [p.0, up * d.size, p.1]
    }
    /// Way and bow of the barrel `u` of the way through the cut, and the foot of the beam.
    pub fn beam_at(&self, d: &Plan, u: f32) -> ([f32; 2], P) {
        let yaw = self.sweep + sweep_at(self.far, u);
        ([yaw, bowed(d, self.far)], self.p.along(yaw, self.far))
    }
}
/// Bow of the lance's barrel for a foot `out` metres off.
fn bowed(d: &Plan, out: f32) -> f32 {
    math::atan2(d.top * d.size, out - d.ahead * d.size).min(blade::DIP)
}
/// The quarter turn that looks away from the keep.
pub(crate) fn faced(keep: P, p: P) -> f32 {
    use std::f32::consts::FRAC_PI_2;
    math::round(keep.aim(p) / FRAC_PI_2) * FRAC_PI_2
}
/// The shortest way from one bearing to another.
fn turned(from: f32, to: f32) -> f32 {
    let off = to - from;
    math::atan2(math::sin(off), math::cos(off))
}
impl State {
    /// A tower's front looks away from the camp, by quarters.
    pub fn spire_front(&self, seat: SeatId, p: P) -> f32 {
        if self.trial { 0. } else { faced(self.keep_of(seat), p) }
    }
    pub(crate) fn keep_of(&self, seat: SeatId) -> P {
        self.sites.iter().find(|b| b.seat == seat && b.k == CC).map_or(P(0., 0.), |b| b.p)
    }
    /// The spring on whose ground `p` lies.
    fn spring_at(&self, r: &Rules, seat: SeatId, p: P) -> Option<usize> {
        let far = |s: &Spire| r.arcane.plan(s.kind).ground;
        self.realm.spires.iter().position(|s| {
            s.kind == Tower::Spring && self.teams.friendly(seat, s.seat) && s.p.dist2(p) <= math::square(far(s))
        })
    }
    /// What a tower's panel tells: towers a spring joins or whether it stands by one, what a barrier still bears, how
    /// full the high tower is.
    pub fn spire_note(&self, r: &Rules, site: u32) -> Option<(usize, f32)> {
        let s = self.realm.spires.iter().find(|s| s.site == site)?;
        let joined = if s.kind == Tower::Spring {
            let reach = math::square(r.arcane.plan(s.kind).ground);
            let own = |o: &&Spire| o.kind != Tower::Spring && self.teams.friendly(s.seat, o.seat);
            self.realm.spires.iter().filter(own).filter(|o| o.p.dist2(s.p) <= reach).count()
        } else {
            usize::from(self.spring_at(r, s.seat, s.p).is_some())
        };
        let held = self.realm.wards.iter().find(|w| w.who == s.site).map_or(dome::BEARS, |w| w.held);
        Some((joined, if s.kind == Tower::Barrier { (dome::BEARS - held).max(0.) } else { s.charge }))
    }
}
impl Sim {
    /// A finished tower has its spells and loses them when it falls.
    pub(super) fn raise_spires(&mut self, r: &Rules) {
        let stands = |b: &Site| b.ready() && r.arcane.tower(b.k).is_some();
        if self.s.realm.spires.is_empty() && !self.s.sites.iter().any(stands) {
            return;
        }
        let left = |id: u32| !self.s.sites.iter().any(|b| b.id == id && stands(b));
        let gone: Vec<u32> = self.s.realm.spires.iter().map(|s| s.site).filter(|id| left(*id)).collect();
        for id in gone {
            self.s.realm.spires.retain(|s| s.site != id);
            self.drop_wards(id);
        }
        for b in self.s.sites.iter().filter(|b| stands(b)) {
            if !self.s.realm.spires.iter().any(|s| s.site == b.id) {
                let front = self.s.spire_front(b.seat, b.p);
                self.s.realm.spires.push(Spire::new(b, r.arcane.tower(b.k).unwrap().id, front))
            }
        }
    }
    pub(super) fn step_spires(&mut self, r: &Rules) {
        for k in 0..self.s.realm.spires.len() {
            // A spring is fed while others cast. It does nothing by itself.
            if self.s.realm.spires[k].kind == Tower::Spring {
                continue;
            }
            let mut s = self.s.realm.spires[k].clone();
            self.as_seat(s.seat, |g| g.run_spire(r, &mut s));
            self.s.realm.spires[k] = s
        }
    }
    fn run_spire(&mut self, r: &Rules, s: &mut Spire) {
        let d = r.arcane.plan(s.kind);
        s.was = s.look;
        if s.kind == Tower::Barrier {
            return self.shelter(r, s);
        }
        if s.kind == Tower::Doom {
            self.gather(r, s)
        }
        if s.t >= 0. {
            let was = s.t;
            s.t += DT;
            self.track(r, d, s, was < d.windup - 0.25);
            if was < d.windup && s.t >= d.windup {
                self.loose(r, d, s)
            }
            if s.kind == Tower::Lance {
                self.cutting(r, d, s, d.windup - s.t)
            }
            if s.t > d.windup + AFTER {
                s.t = -1.
            }
            return;
        }
        s.rest -= DT;
        if !self.seek(r, d, s) || s.rest > 0. || s.kind == Tower::Doom && s.charge < 1. {
            return;
        }
        s.rest = d.every * self.s.seats[s.seat].tech.boost.rate;
        s.t = 0.
    }
    /// Settles on somebody in reach and turns to him.
    fn seek(&mut self, r: &Rules, d: &Plan, s: &mut Spire) -> bool {
        let range = r.buildings[d.site].range + self.s.seats[s.seat].tech.boost.range;
        let held = |g: &Self| {
            let &i = g.near.index_of(&s.mark)?;
            let u = &g.s.units[i];
            (u.alive() && g.s.enemy(u.seat) && u.pos.dist2(s.p) <= math::square(range + 1. + r.units[u.k].body))
                .then_some(u.id)
        };
        s.mark = held(self)
            .or_else(|| self.aim_at(r, s.p, Reach { min: 3., ..Reach::to(range) }, 0).map(|i| self.s.units[i].id))
            .unwrap_or(0);
        self.track(r, d, s, true);
        s.mark != 0
    }
    fn track(&mut self, r: &Rules, d: &Plan, s: &mut Spire, follows: bool) {
        let Some([x, _, z]) = self.body_of(r, s.mark).filter(|_| follows) else { return };
        s.aim = P(x, z);
        let turn = turned(s.look[0], s.p.aim(s.aim));
        s.look[0] += turn.clamp(-2.6 * DT, 2.6 * DT);
        s.far = (math::sqrt(s.p.dist2(s.aim)) + 2.5).max(13.).min(r.buildings[d.site].range);
        s.look[1] += (bowed(d, s.far) - s.look[1]) * 5. * DT
    }
    fn tower_hand(&self, r: &Rules, s: &Spire, cast: u32) -> Hand {
        let d = &r.buildings[r.arcane.plan(s.kind).site];
        // Nobody of the court casts it, so its pairings feed the springs.
        let by = Who { id: 0, k: r.arcane.kin[0].unit, seat: s.seat };
        Hand { by, cast, dmg: d.damage * self.s.seats[s.seat].tech.boost.damage }
    }
    fn shelter(&mut self, r: &Rules, s: &mut Spire) {
        let own = self.s.realm.wards.iter().find(|w| w.who == s.site);
        if own.is_some_and(|w| w.left > 0 && w.held < dome::BEARS) {
            return;
        }
        // Broken: what it stopped goes back out at once, and it needs a while before it stands again.
        if s.up {
            s.up = false;
            s.down = dome::BACK;
            self.drop_wards(s.site);
            self.sign(r, Sign::Backlash, s.p, 0., 0., dome::BURSTS, &[]);
            let by = self.tower_hand(r, s, 0).by;
            self.blast(r, by, s.p, dome::BURSTS, dome::DMG, force(4., 0.8).rim(0.6))
        }
        s.down -= DT;
        if s.down > 0. {
            return;
        }
        s.up = true;
        let from = self.s.step;
        let (who, seat, p) = (s.site, s.seat, s.p);
        let (r_, half, until, left) = (dome::R, 4., u32::MAX, dome::SHOTS);
        self.s.realm.wards.push(Ward { who, seat, p, yaw: 0., r: r_, half, from, until, left, held: 0. });
        self.sign(r, Sign::DomeUp, s.p, 0., 0., dome::R, &[])
    }
    /// It fills by itself, and by a leap with each pairing of the spring it stands by.
    fn gather(&mut self, r: &Rules, s: &mut Spire) {
        if s.t >= 0. {
            return;
        }
        let fed = self.s.spring_at(r, s.seat, s.p).map_or(0, |k| std::mem::take(&mut self.s.realm.spires[k].fed));
        // Nobody waits so long in the laboratory.
        let alone = if self.s.trial { sentence::ALONE / 15. } else { sentence::ALONE };
        s.charge = (s.charge + DT / alone + fed as f32 / sentence::NEEDS as f32).min(1.)
    }
    /// One pairing of a tower lights every spring of its side once.
    pub(super) fn feed_springs(&mut self, h: Hand) {
        if h.by.id != 0 {
            return;
        }
        for s in self.s.realm.spires.iter_mut().filter(|s| s.kind == Tower::Spring) {
            if self.s.teams.friendly(h.by.seat, s.seat) && s.lit != h.cast {
                s.lit = h.cast;
                s.fed += 1
            }
        }
    }
    fn loose(&mut self, r: &Rules, d: &Plan, s: &mut Spire) {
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
        self.sign(r, leaves, P(from[0], from[2]), from[1], s.look[0], 1., &[]);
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
                self.sign(r, Sign::StormEye, p, 0., 0., skybolt::R, &from);
                let h = Hand { dmg: h.dmg * skybolt::SHARE, ..h };
                self.falls_due(skybolt::WAIT, Fate::SkyBolt, h, p, 0., skybolt::R, &[])
            }
            Tower::Rime => {
                let p = self.crowd(r, s, h, comet::R);
                self.sign(r, Sign::Comet, p, 0., 0., comet::R, &from);
                self.falls_due(comet::FALLS, Fate::Glacier, h, p, 0., comet::R, &[])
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
        self.sign(r, Sign::Breath, p, 0., across, breath::HALF, from);
        for k in 0..breath::BEATS {
            let u = (k as f32 + 0.5) / breath::BEATS as f32;
            let at = p.along(across, (2. * u - 1.) * breath::HALF);
            self.falls_due(0.12 + u * breath::LASTS, Fate::Scorch, h, at, 0., breath::R, &[])
        }
        let wait = 0.12 + breath::LASTS * 0.6;
        self.burns(Hand { dmg: h.dmg * 0.3, ..h }, p, across, [breath::HALF * 2., 2.], [wait, breath::BURNS])
    }
    /// The thickest crowd in reach is warned. Then the stars fall about it, and the greatest into its middle.
    fn starfall(&mut self, r: &Rules, s: &Spire, h: Hand, from: &[f32; 3]) {
        use sentence::*;
        let p = self.crowd(r, s, h, R);
        self.sign(r, Sign::Omen, p, 0., 0., R, from);
        for k in 0..STARS {
            self.falls_due(WARNS + k as f32 * APART, Fate::Doom, h, star_spot(p, k), 0., 4.2, &[])
        }
        self.falls_due(FALLS, Fate::Cataclysm, Hand { dmg: h.dmg * 3.5, ..h }, p, 0., GREAT, &[])
    }
    /// Settled on its foe the lance swings out to where its cut begins, `left` seconds before the beam.
    fn cutting(&mut self, r: &Rules, d: &Plan, s: &mut Spire, left: f32) {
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
            self.sign(r, Sign::Scar, s.foot, 0., s.foot.aim(foot), long, &[]);
            self.blast(r, h.by, foot, blade::R, h.dmg, force(0.5, 0.).rim(0.7));
            self.falls_due(blade::AFTER, Fate::Rupture, Hand { dmg: h.dmg * 0.7, ..h }, foot, 0., blade::R, &[]);
            s.foot = foot
        }
        if s.cuts == blade::CUTS {
            // The beam has gone out: the furrow swells, and goes up as one.
            self.sign(r, Sign::Swelling, s.p, 0., s.sweep, s.far, &[]);
            let h = Hand { dmg: h.dmg * upheaval::SHARE, ..h };
            self.falls_due(blade::HOLD, Fate::Upheaval, h, s.p, s.sweep, s.far, &[])
        }
    }
    /// What a tower called down arrives.
    pub(super) fn tower_blow(&mut self, r: &Rules, d: &Due) {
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
            self.sign(r, kind, p, 0., 0., size, &[])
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
        self.sign(r, Sign::Upheaval, d.p, 0., d.yaw, d.size, &[]);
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
        self.sign(r, Sign::Dent, at, up * dome::R, turn, 1., &[p.0, 0., p.1])
    }
}
