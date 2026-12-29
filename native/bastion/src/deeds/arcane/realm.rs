//! Delayed spells, elemental pairings, ground fire and protective wards.
use super::*;
/// Whose blow it is, and of which cast.
#[derive(Clone, Copy, Deserialize, Serialize)]
pub struct Hand {
    pub(super) by: Who,
    pub cast: u32,
    pub dmg: f32,
}
#[derive(Clone, Copy, PartialEq, Eq, Deserialize, Serialize, Debug)]
pub enum Fate {
    Cut,
    Frostbite,
    PeakBolts,
    Spell,
    Unseal,
    Pounced,
    Ripped,
    TrapWait,
    Haul,
    TrapBlow,
    CardShot,
    Reap,
    Nick,
    Embers,
    Replay,
    Echo,
    Scorch,
    SkyBolt,
    Glacier,
    Rupture,
    Upheaval,
    Doom,
    Cataclysm,
}
/// A blow still to come. It is void once its caster has fallen.
#[derive(Clone, Deserialize, Serialize)]
pub struct Due {
    at: u32,
    pub deed: Fate,
    pub h: Hand,
    pub p: P,
    pub yaw: f32,
    pub size: f32,
    pub keys: Vec<f32>,
}
/// Ground that burns: `long` metres along `yaw`, its middle at `p`.
#[derive(Clone, Deserialize, Serialize)]
pub struct Strip {
    pub p: P,
    pub yaw: f32,
    pub long: f32,
    pub half: f32,
    pub from: u32,
    pub until: u32,
    next: u32,
    h: Hand,
    pub seed: i32,
}
impl Due {
    pub(super) fn at(&self) -> u32 {
        self.at
    }
}
impl Strip {
    pub(super) fn of(&self) -> u32 {
        self.h.by.id
    }
}
/// A wall of light: part of a ball round `p`, `half` radians to each side of `yaw`. It stops what is thrown at it and
/// holds back most of every wound from friends behind it.
#[derive(Clone, Copy, Deserialize, Serialize)]
pub struct Ward {
    pub who: u32,
    pub(super) seat: SeatId,
    pub p: P,
    pub yaw: f32,
    pub r: f32,
    pub half: f32,
    pub from: u32,
    pub until: u32,
    pub(super) left: i32,
    pub held: f32,
}
impl Ward {
    /// Where the way from `a` to `b` goes in through it.
    pub(super) fn crossing(&self, a: [f32; 3], b: [f32; 3]) -> Option<[f32; 3]> {
        let from = [a[0] - self.p.0, a[1], a[2] - self.p.1];
        let d: [f32; 3] = std::array::from_fn(|n| b[n] - a[n]);
        let dot = |p: [f32; 3], q: [f32; 3]| p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
        let (aa, bb, cc) = (dot(d, d), dot(from, d), dot(from, from) - self.r * self.r);
        let root = bb * bb - aa * cc;
        if cc < 0. || aa < 1e-9 || root < 0. {
            return None;
        }
        let u = (-bb - math::sqrt(root)) / aa;
        if !(0. ..=1.).contains(&u) {
            return None;
        }
        let at: [f32; 3] = std::array::from_fn(|n| a[n] + d[n] * u);
        let off = math::atan2(at[0] - self.p.0, at[2] - self.p.1) - self.yaw;
        (math::atan2(math::sin(off), math::cos(off)).abs() <= self.half).then_some(at)
    }
}
/// Share of a wound that a wall of light holds back from a friend behind it.
pub const HOLDS: f32 = 0.6;
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Pair {
    Conduct,
    Steam,
}
impl State {
    pub(super) fn frosted(&self, id: u32) -> bool {
        self.realm.frost.get(&id).is_some_and(|t| *t > self.step)
    }
}
/// One more layer, up to `most`; how many there are now.
pub(super) fn layer(all: &mut BTreeMap<u32, (u32, u32)>, now: u32, id: u32, most: u32, by: u32) -> u32 {
    let own = all.entry(id).or_default();
    let had = if own.1 > now { own.0 } else { 0 };
    *own = ((had + by).min(most), now + 8 * HZ);
    own.0
}
impl Sim {
    #[allow(clippy::too_many_arguments)]
    pub(super) fn sign(&mut self, r: &Rules, kind: Sign, p: P, y: f32, yaw: f32, size: f32, path: &[f32]) {
        let w = &mut self.s.realm;
        w.serial += 1;
        let seed = (w.serial * 7 % 997) as i32;
        w.notes.push(Note { kind, p, y, yaw, at: self.s.step, size, seed, path: path.to_vec() });
        // The same page geometry carries ice or lightning.
        let kind = match kind {
            Sign::Leaf if size == 1. => Sign::Charged,
            Sign::Slapped if size == 1. => Sign::Sheet,
            _ => kind,
        };
        if let Some(&index) = r.arcane.heard.get(&kind) {
            self.s.emit(crate::events::Event::Arcane { p, index })
        }
    }
    #[allow(clippy::too_many_arguments)]
    pub(super) fn falls_due(&mut self, wait: f32, deed: Fate, h: Hand, p: P, yaw: f32, size: f32, keys: &[f32]) {
        let at = self.s.step + ticks(wait);
        self.s.realm.due.push(Due { at, deed, h, p, yaw, size, keys: keys.to_vec() })
    }
    pub(super) fn burns(&mut self, h: Hand, p: P, yaw: f32, [long, half]: [f32; 2], [wait, lasts]: [f32; 2]) {
        let from = self.s.step + ticks(wait);
        let w = &mut self.s.realm;
        if w.strips.len() < 40 {
            w.serial += 1;
            let seed = (w.serial * 7 % 997) as i32;
            w.strips.push(Strip { p, yaw, long, half, from, until: from + ticks(lasts), next: from, h, seed })
        }
    }
    pub(super) fn chill(&mut self, r: &Rules, id: u32, seconds: f32) {
        let now = self.s.step;
        self.s.realm.frost.insert(id, now + ticks(FROST_LASTS));
        if let Some(&i) = self.near.index_of(&id)
            && !self.firm(r, i)
        {
            let u = &mut self.s.units[i];
            u.chill = u.chill.max(now + ticks(seconds))
        }
    }
    /// Lightning or fire reaches `id`: true when it met frost there, which is gone now whoever comes next.
    pub(super) fn pair(&mut self, r: &Rules, kind: Pair, h: Hand, id: u32, share: f32) -> bool {
        let Some([x, y, z]) = self.body_of(r, id) else { return false };
        if !self.s.frosted(id) {
            return false;
        }
        self.s.realm.frost.remove(&id);
        self.erupt(r, kind, h, P(x, z), y, 3., h.dmg * share);
        self.kindle(r, kind, h);
        true
    }
    #[allow(clippy::too_many_arguments)]
    fn erupt(&mut self, r: &Rules, kind: Pair, h: Hand, p: P, y: f32, size: f32, dmg: f32) {
        let steam = kind == Pair::Steam;
        self.sign(r, if steam { Sign::Steam } else { Sign::Conduct }, p, y, 0., size, &[]);
        let f = if steam { force(2.2, 0.) } else { force(0., 0.7) };
        self.blast(r, h.by, p, size, dmg, f.rim(0.6))
    }
    /// One cast lights one of the master's lights, however many it struck. The sixth repeats the last pairing.
    fn kindle(&mut self, r: &Rules, kind: Pair, h: Hand) {
        self.feed_springs(h);
        for (id, body) in self.lords(r, h.by.seat) {
            let Some(m) = self.s.realm.mages.iter_mut().find(|m| m.id == id) else { continue };
            if m.lit == h.cast {
                continue;
            }
            m.lit = h.cast;
            m.lights += 1;
            if m.lights < LIGHTS {
                continue;
            }
            m.lights = 0;
            let by = self.s.who(&body);
            let kin = r.arcane.mage(body.k).unwrap();
            self.sign(r, Sign::Six, body.pos, kin.high, body.yaw, kin.tall, &[]);
            let again = Hand { by, cast: 0, dmg: self.swing(r, by) * 3. };
            self.falls_due(0.7, Fate::Replay, again, body.pos, 0., 1., &[(kind == Pair::Steam) as u32 as f32])
        }
    }
    fn lords(&self, r: &Rules, seat: SeatId) -> Vec<(u32, Body)> {
        let own = |u: &&Body| {
            u.alive() && self.s.teams.friendly(seat, u.seat) && r.arcane.mage(u.k).is_some_and(|m| m.lord())
        };
        self.s.units.iter().filter(own).map(|u| (u.id, *u)).collect()
    }
    /// The passive: the last pairing again, great, on whoever is nearest. It feeds nothing.
    pub(super) fn replay_pair(&mut self, r: &Rules, d: &Due) {
        let Some(q) = self.in_disc(r, d.h.by, d.p, 26.).first().copied() else { return };
        self.sign(r, Sign::Replay, q.p, 0., 0., 6., &[d.p.0, 4., d.p.1]);
        let kind = if d.keys[0] > 0. { Pair::Steam } else { Pair::Conduct };
        self.erupt(r, kind, d.h, q.p, 1., 6., d.h.dmg)
    }
    pub(super) fn burn(&mut self, r: &Rules) {
        let now = self.s.step;
        for k in 0..self.s.realm.strips.len() {
            let s = &mut self.s.realm.strips[k];
            if s.next > now {
                continue;
            }
            s.next += HZ / 2;
            let s = s.clone();
            for id in self.rake(r, s.h.by, s.p, s.yaw, -s.long / 2., s.long / 2., s.half, s.h.dmg, force(0., 0.)) {
                self.pair(r, Pair::Steam, s.h, id, 3.);
            }
        }
        self.s.realm.strips.retain(|s| s.until > now)
    }
    pub(super) fn raise_ward(&mut self, u: &Body, r: f32, half: f32, lasts: f32, left: i32) {
        let from = self.s.step;
        self.s.realm.wards.push(Ward {
            who: u.id,
            seat: u.seat,
            p: u.pos,
            yaw: u.yaw,
            r,
            half,
            from,
            until: from + ticks(lasts),
            left,
            held: 0.,
        })
    }
    /// Takes down whatever `who` put up; what it had held back.
    pub(super) fn drop_wards(&mut self, who: u32) -> f32 {
        let all = &mut self.s.realm.wards;
        let held = all.iter().filter(|w| w.who == who).map(|w| w.held).sum();
        all.retain(|w| w.who != who);
        held
    }
    /// Whoever is behind a wall of his side is covered for the next step.
    pub(super) fn cover(&mut self) {
        let now = self.s.step;
        let mut wards = std::mem::take(&mut self.s.realm.wards);
        wards.retain(|w| w.until > now);
        for w in &mut wards {
            self.near.visit(w.p, w.r, |j| {
                let u = &mut self.s.units[j];
                if u.alive() && self.s.teams.friendly(w.seat, u.seat) && u.pos.dist2(w.p) <= w.r * w.r {
                    u.condition.cover = now + 1;
                    w.held += std::mem::take(&mut u.condition.held)
                }
                true
            });
            for b in &mut self.s.sites {
                if self.s.teams.friendly(w.seat, b.seat) && b.p.dist2(w.p) <= w.r * w.r {
                    b.cover = now + 1;
                    w.held += std::mem::take(&mut b.held)
                }
            }
        }
        self.s.realm.wards = wards
    }
}
