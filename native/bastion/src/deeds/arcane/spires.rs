//! The seven towers of the court. On a spring's ground they hand each other their spells: a frost mark one leaves is
//! what the next one's bolt or flame sets off, and what the high tower counts.
mod casts;
use super::*;
use crate::space::reach::Reach;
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
            self.sign(r, Sign::Backlash, (s.p, 0.), 0., dome::BURSTS, &[]);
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
        self.sign(r, Sign::DomeUp, (s.p, 0.), 0., dome::R, &[])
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
}
