//! Whom a calamity strikes: soldiers, heroes and buildings behind one shape, in the metres of the lens it strikes through.
use super::*;
use crate::war::{Blow, Rite};
use std::f32::consts::PI;

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Breed {
    Man,
    Hero,
    Wall,
}
#[derive(Clone, Copy)]
pub struct Prey {
    pub kind: Breed,
    pub i: usize,
    pub id: u32,
    pub x: f32,
    pub z: f32,
    pub r: f32,
}
impl Prey {
    /// The way to it from (x, z), and how far.
    pub fn from(&self, x: f32, z: f32) -> (f32, f32, f32) {
        let (dx, dz) = (self.x - x, self.z - z);
        let d = math::hypot(dx, dz);
        if d > 0. { (dx / d, dz / d, d) } else { (0., 0., 0.) }
    }
    /// What a move that wants a crowd counts it for.
    pub fn worth(&self) -> f32 {
        match self.kind {
            Breed::Man => 1.,
            Breed::Hero => 3.,
            Breed::Wall => 0.,
        }
    }
    /// Whether it stands in the strip from `from` to `to` ahead of (x, z), `half` to each side.
    pub fn in_strip(&self, x: f32, z: f32, yaw: f32, from: f32, to: f32, half: f32) -> bool {
        let (s, c) = math::sin_cos(yaw);
        let (dx, dz) = (self.x - x, self.z - z);
        let along = dx * s + dz * c;
        along > from - self.r && along < to + self.r && (dx * c - dz * s).abs() < half + self.r
    }
}
pub fn worth(list: &[Prey]) -> f32 {
    list.iter().map(Prey::worth).sum()
}
/// The same for those who break walls as gladly.
pub fn weigh(list: &[Prey]) -> f32 {
    list.iter().map(|p| if p.kind == Breed::Wall { 0.6 } else { p.worth() }).sum()
}
pub fn wrap(a: f32) -> f32 {
    math::atan2(math::sin(a), math::cos(a))
}
/// What it knows as it picks its next move. All in its own metres.
pub struct Sense<'a> {
    pub form: usize,
    pub m: &'a Mind,
    pub h: Hand,
    pub x: f32,
    pub z: f32,
    pub yaw: f32,
    /// The mark, how far off it is, and how far aside of the way it faces.
    pub mx: f32,
    pub mz: f32,
    pub d: f32,
    pub off: f32,
    /// Share of its life it has left.
    pub life: f32,
    great: bool,
    clips: &'a [war::defs::Clip],
}
impl<'a> Sense<'a> {
    pub fn new(g: &Sim, r: &'a Rules, a: &Lord, u: &Body, m: &'a Mind, h: Hand) -> Self {
        let q = a.target;
        let body = match g.near.index_of(&a.mark) {
            Some(&i) => r.units[g.s.units[i].k].body,
            None => 1.,
        };
        Self {
            form: a.form,
            m,
            h,
            x: u.pos.0 / h.k,
            z: u.pos.1 / h.k,
            yaw: a.yaw,
            mx: q.0 / h.k,
            mz: q.1 / h.k,
            d: (math::sqrt(u.pos.dist2(q)) - body).max(0.) / h.k,
            off: wrap(u.pos.aim(q) - a.yaw).abs(),
            life: u.hp / u.max,
            // By its longer reach it plans only the lesser ones.
            great: g.s.step >= a.next && h.k == r.war.forms[a.form].scale,
            clips: &r.war.forms[a.form].clips,
        }
    }
    pub fn can(&self, g: &Sim, act: Stunt) -> bool {
        self.clips
            .iter()
            .position(|c| c.key == act)
            .is_some_and(|i| if i == war::ULT { self.great } else { g.doom_ready(self.m, i) })
    }
}
impl Sim {
    /// Everybody `h` may strike whose body reaches into the circle, nearest first.
    pub fn prey(&self, r: &Rules, h: Hand, x: f32, z: f32, reach: f32) -> Vec<Prey> {
        let k = h.k;
        let p = P(x * k, z * k);
        let mut out: Vec<(f32, Prey)> = vec![];
        for q in self.foes_near(r, h.seat, p, reach * k) {
            let u = &self.s.units[q.i];
            let kind = if u.hero() { Breed::Hero } else { Breed::Man };
            let d = math::sqrt(q.p.dist2(p)) - q.r;
            out.push((d, Prey { kind, i: q.i, id: q.id, x: q.p.0 / k, z: q.p.1 / k, r: q.r / k }))
        }
        for (i, b) in self.s.sites.iter().enumerate() {
            if b.hp <= 0. || !self.s.teams.hostile(h.seat, b.seat) {
                continue;
            }
            let d = b.spec(r, &self.s.seats[b.seat].tech);
            let wide = math::sqrt((d.width * d.depth) as f32) * 0.5;
            let far = math::sqrt(b.p.dist2(p)) - wide;
            if far <= reach * k {
                out.push((far, Prey { kind: Breed::Wall, i, id: b.id, x: b.p.0 / k, z: b.p.1 / k, r: wide / k }))
            }
        }
        out.sort_by(|a, b| a.0.total_cmp(&b.0).then(a.1.id.cmp(&b.1.id)));
        out.into_iter().map(|q| q.1).collect()
    }
    /// Those in the fan `reach` long and `fan` to each side of `yaw`.
    #[allow(clippy::too_many_arguments)]
    pub fn fanned(&self, r: &Rules, h: Hand, x: f32, z: f32, yaw: f32, reach: f32, fan: f32) -> Vec<Prey> {
        let mut out = self.prey(r, h, x, z, reach);
        out.retain(|p| {
            let (dx, dz, d) = p.from(x, z);
            let slack = if d > 0.1 { math::atan2(p.r, d) } else { PI };
            wrap(math::atan2(dx, dz) - yaw).abs() <= fan + slack
        });
        out
    }
    /// The middle of the crowd round (x, z).
    pub fn thick(&self, r: &Rules, h: Hand, mut x: f32, mut z: f32) -> (f32, f32) {
        let wide = 5.5 / math::powf(h.k, 0.55);
        for _ in 0..4 {
            let men: Vec<_> = self.prey(r, h, x, z, wide).into_iter().filter(|p| p.kind != Breed::Wall).collect();
            if men.is_empty() {
                break;
            }
            let n = men.len() as f32;
            (x, z) = (men.iter().map(|p| p.x).sum::<f32>() / n, men.iter().map(|p| p.z).sum::<f32>() / n)
        }
        (x, z)
    }
    /// Strikes `p`; a shove goes along `way` when there is one. Returns the life it cost.
    pub fn maul(&mut self, r: &Rules, h: Hand, p: &Prey, way: Option<(f32, f32)>, blow: Blow) -> f32 {
        let slot = war::slot(h.form);
        let before = self.s.war.wounds[slot];
        let at = P(p.x * h.k, p.z * h.k);
        let (dx, dz) = way.unwrap_or((0., 0.));
        let rite =
            Rite { seat: h.seat, form: h.form, target: P(at.0 - dx, at.1 - dz), might: h.might, ..Rite::default() };
        if p.kind == Breed::Wall {
            if self.s.sites.get(p.i).is_some_and(|b| b.id == p.id) {
                self.ruin(r, p.i, &rite, blow)
            }
        } else if self.s.units.get(p.i).is_some_and(|u| u.id == p.id && u.alive()) {
            self.suffer(r, p.i, &rite, blow)
        }
        self.s.war.wounds[slot] - before
    }
    /// Carries `p` towards (x, z) for one step at `speed`; nobody is pulled past it.
    pub fn drag(&mut self, h: Hand, p: &Prey, x: f32, z: f32, speed: f32) {
        let (dx, dz, d) = p.from(x, z);
        if p.kind == Breed::Wall || d < 0.05 {
            return;
        }
        let by = d.min(speed * DT * if p.kind == Breed::Hero { 0.5 } else { 1. }) * h.k;
        let mut u = self.s.units[p.i];
        self.shove(&mut u, math::atan2(-dx, -dz), by);
        self.s.units[p.i] = u
    }
}
