//! Raid poses, visible blows and rewind paths.
use super::*;
/// What the picture needs of one of them at one step.
#[derive(Clone)]
pub struct Stance {
    pub id: u32,
    pub k: UnitKind,
    pub p: P,
    pub prev: P,
    pub yaw: f32,
    pub act: Option<usize>,
    pub t: f32,
    pub reach: f32,
    pub leap: P,
    pub walks: bool,
    /// Share of its stride, and what it gained since the last step.
    pub stride: (f32, f32),
    /// Share of its life that is gone.
    pub wound: f32,
    /// How far the king's rage has come, 1..3.
    pub stage: u32,
    /// Seconds since it fell, below 0 while it lives.
    pub fell: f32,
    /// Whom the great moves of a leader reach for.
    pub prey: Vec<Prey>,
    /// Where they are whom the father sends back, and where to.
    pub past: Vec<(P, P)>,
    /// The same row the picture of the body is drawn from.
    pub row: [f32; 16],
}
#[derive(Clone, Default)]
pub struct Stage {
    pub stances: Vec<Stance>,
    pub after: Vec<After>,
    pub cries: Vec<Cried>,
    pub verses: Vec<Verse>,
    pub scars: Vec<Scar>,
}
impl Stage {
    pub fn quiet(&self) -> bool {
        self.stances.is_empty()
            && self.after.is_empty()
            && self.cries.is_empty()
            && self.verses.is_empty()
            && self.scars.is_empty()
    }
}
impl State {
    fn in_move(&self, r: &Rules, u: &Body) -> Option<(&Raider, usize)> {
        r.legion.kin(u.k)?;
        let m = &self.band.raiders[place(&self.band.raiders, u.id, |m| m.id)?];
        Some((m, m.act?))
    }
    pub(in crate::deeds) fn raid_pose(&self, r: &Rules, u: &Body) -> Option<(f32, f32)> {
        let (m, n) = self.in_move(r, u)?;
        let kin = r.legion.kin(u.k)?;
        let d = &kin.moves[n];
        // What still seeps out of the ground when the move is over does not hold the body.
        (m.t <= d.seconds).then(|| {
            let (now, was) = (kin.pose(d, m.t), kin.pose(d, m.was));
            // A new round of the clip begins with the pose the last one ended in.
            (now, if d.cycle > 0. && now < was { now - kin.pose(d, 0.) } else { now - was })
        })
    }
    /// Metres off the ground, and a step ago.
    pub fn raid_lift(&self, r: &Rules, u: &Body) -> Option<(f32, f32)> {
        if let Some(m) = self.band.mark(u.id).filter(|m| m.hung(self.step)) {
            return Some((m.height(self.step, u.id), m.height(self.step.saturating_sub(1), u.id)));
        }
        let (m, n) = self.in_move(r, u)?;
        let d = &r.legion.kin(u.k)?.moves[n];
        (!d.lift.is_empty()).then(|| (d.height(m.t), d.height(m.was)))
    }
    pub(in crate::deeds) fn camp(&self, r: &Rules, out: &mut Stage) {
        let lit = |p: P| self.visible(p);
        out.after.clear();
        out.after.extend(self.band.after.iter().filter(|a| lit(a.p)));
        out.cries.clear();
        out.cries.extend(self.band.cries.iter().filter(|c| lit(c.p)));
        out.verses.clear();
        out.verses.extend(self.band.verses.iter().filter(|v| lit(v.p)));
        out.scars.clear();
        out.scars.extend(self.band.rabble.scars.iter().filter(|s| lit(s.p)));
        out.stances.clear();
        for u in self.units.iter().filter(|u| r.legion.kin(u.k).is_some() && lit(u.pos)) {
            let m = place(&self.band.raiders, u.id, |m| m.id).map(|i| &self.band.raiders[i]);
            let gone = math::sqrt(u.prev.dist2(u.pos));
            out.stances.push(Stance {
                id: u.id,
                k: u.k,
                p: u.pos,
                prev: u.prev,
                yaw: u.yaw,
                act: m.and_then(|m| m.act),
                t: m.map_or(0., |m| m.t),
                reach: m.map_or(0., |m| m.reach),
                leap: m.map_or(P(0., 0.), |m| m.leap),
                walks: gone > 0.003,
                stride: (u.phase, gone / r.units[u.k].stride),
                wound: 1. - (u.hp / u.max).clamp(0., 1.),
                stage: m.map_or(1, |m| m.rage.stage),
                fell: if u.alive() { -1. } else { u.age as f32 * DT },
                prey: m.filter(|m| m.act.is_some()).map_or(vec![], |_| self.prey(r, u)),
                past: m.map_or(vec![], |m| self.sent_back(m)),
                row: [0.; 16],
            })
        }
    }
}
impl State {
    fn sent_back(&self, m: &Raider) -> Vec<(P, P)> {
        let now = |id: u32| self.units.iter().find(|u| u.id == id && u.alive()).map(|u| u.pos);
        m.past.iter().take(24).filter_map(|&(id, then)| Some((now(id)?, then))).collect()
    }
    /// Up to eight enemies on the ground before a leader, the nearest ones to begin with.
    pub(super) fn prey(&self, r: &Rules, u: &Body) -> Vec<Prey> {
        if r.legion.kin(u.k).is_none_or(|k| k.creed.is_none()) {
            return vec![];
        }
        let (sin, cos) = (math::sin(u.yaw), math::cos(u.yaw));
        let before = |q: &Body| {
            let (dx, dz) = (q.pos.0 - u.pos.0, q.pos.1 - u.pos.1);
            let (x, z) = (dx * sin + dz * cos, dz * sin - dx * cos);
            x > 0. && x < 15. && z.abs() < 5.
        };
        let foe = |q: &&Body| q.alive() && self.teams.hostile(u.seat, q.seat) && before(q);
        let held = |q: &Body| {
            let m = self.band.mark(q.id).filter(|m| m.hung(self.step));
            Prey { p: q.pos, lift: m.map_or(0., |m| m.height(self.step, q.id)), hung: m.is_some() }
        };
        let mut out: Vec<Prey> = self.units.iter().filter(foe).map(held).collect();
        out.sort_by(|a, b| a.p.dist2(u.pos).total_cmp(&b.p.dist2(u.pos)));
        out.truncate(8);
        out
    }
}
