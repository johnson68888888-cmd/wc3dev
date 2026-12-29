//! Unit picking and the selection geometry stored in the frame.
use crate::math;
use crate::{game::Sim, model::*};
use glam::Vec3;
#[derive(Clone, Copy)]
pub struct Capsule {
    pub id: u32,
    pub k: UnitKind,
    pub idle: bool,
    pub hostile: bool,
    pub pos: P,
    pub base: f32,
    pub tall: f32,
    pub radius: f32,
    pub ally: bool,
    pub own: bool,
    pub visible: bool,
    pub prev: P,
    /// Life left, 0 to 1, and the whole of it.
    pub share: f32,
    pub max: f32,
    /// Struck within the last four seconds.
    pub fresh: bool,
    /// The deputy holds the reins.
    pub auto: bool,
    pub friend: bool,
    pub ring: f32,
    /// Height the ground does not account for: a leap, a lifted slab.
    pub lift: f32,
}
impl Sim {
    pub(crate) fn live_capsules(&self, r: &Rules) -> impl Iterator<Item = Capsule> {
        self.s.units.iter().filter(|u| u.alive()).map(|u| {
            let ground = self.height(u.pos);
            self.capsule(r, u, ground, ground + self.s.lift(r, u), self.s.player_visible(u))
        })
    }
    pub(crate) fn capsule(&self, r: &Rules, u: &Body, ground: f32, base: f32, visible: bool) -> Capsule {
        Capsule {
            id: u.id,
            k: u.k,
            idle: self.s.controls(u.seat)
                && !u.hero()
                && !u.hold
                && u.goal.is_none()
                && !self.s.tactics.active(u.id)
                && u.cool <= self.s.step + 3,
            hostile: self.s.enemy(u.seat),
            pos: u.pos,
            ally: self.s.controls(u.seat),
            own: u.seat == self.s.acting,
            visible,
            base,
            tall: self.unit_height(r, u),
            radius: (r.units[u.k].body * 1.12).max(0.33),
            prev: u.prev,
            share: u.hp / u.max,
            max: u.max,
            fresh: u.hit > 0 && self.s.step - u.hit < 4 * HZ,
            auto: false,
            friend: self.s.friendly(u.seat),
            ring: self.ring(r, u),
            lift: base - ground,
        }
    }
    /// A ring sits close round the feet, whatever size the fighter has grown to.
    fn ring(&self, r: &Rules, u: &Body) -> f32 {
        let d = &r.units[u.k];
        if crate::war::lord(u.k) {
            return d.body * 1.3;
        }
        let size = u.scale * if d.factor > 0. { d.factor } else { 1. };
        if self.s.friendly(u.seat) { (0.5 * size).max(d.body * 1.3) } else { (d.body * 1.7 * size).max(0.42) }
    }
    /// Fighters the deputy commands wear a broken ring until the player gives them an order.
    pub fn mark_deputies(&self, actors: &mut [Capsule]) {
        use crate::seats::Domain;
        let deputy = &self.s.seats[self.s.acting].ai.deputy;
        let (army, hero) = (deputy.enabled(Domain::Army), deputy.enabled(Domain::Hero));
        if !army && !hero {
            return;
        }
        let own = self.manual();
        for u in actors.iter_mut().filter(|u| u.own) {
            u.auto = if is_hero(u.k) { hero } else { army } && !own.contains(&u.id)
        }
    }
}
/// The body a pointer rests on most squarely. `pad` is half the smallest target per metre of distance, so a far
/// fighter stays as easy to hit as a near one. A friend wins a tie.
pub fn pick_actor(units: impl Iterator<Item = Capsule>, eye: Vec3, ray: Vec3, pad: f32, foes: bool) -> i64 {
    let mut best = 1.;
    let mut pick = 0;
    if !eye.is_finite() || !ray.is_finite() || ray.y >= -0.01 {
        return 0;
    }
    let ground = eye + ray * (-eye.y / ray.y);
    let ray = ray / math::sqrt(ray.length_squared());
    let horizontal = (ray.x * ray.x + ray.z * ray.z).max(0.000001);
    for u in units {
        if !u.visible || foes && !u.hostile || u.pos.dist2(P(ground.x, ground.z)) > 48. * 48. {
            continue;
        }
        let base = u.base;
        let tall = u.tall;
        let t = ((u.pos.0 - eye.x) * ray.x + (u.pos.1 - eye.z) * ray.z) / horizontal;
        let h = (eye.y + t * ray.y).clamp(base + 0.12, base + tall * 0.92);
        let v = Vec3::new(u.pos.0, h, u.pos.1) - eye;
        let depth = v.dot(ray);
        if depth <= 0. {
            continue;
        }
        let half = u.radius.max(pad * depth);
        let score = (v - ray * depth).length_squared() / (half * half);
        if score < best || score == best && u.ally && pick < 0 {
            best = score;
            pick = if u.ally { u.id as i64 } else { -(u.id as i64) }
        }
    }
    pick
}
