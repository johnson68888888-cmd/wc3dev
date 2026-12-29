//! What each machine's blows do, by its role and the move: wounds, throws, dazes, mending, and the omens they leave.
use super::*;
mod contact;
mod royal;
pub(super) struct Contact {
    pub act: Feat,
    pub k: usize,
    pub at: [f32; 3],
}
struct Impact<'a> {
    u: &'a Body,
    by: Who,
    act: Feat,
    k: usize,
    p: P,
    y: f32,
    dmg: f32,
}
const BLADES: usize = 14;
const LONG: f32 = 24.;
/// Its fist or muzzle: the ground under it, and its height above that.
fn muzzle(u: &Body, at: [f32; 3]) -> (P, f32) {
    (super::super::tide::ahead(u.pos, u.yaw, at[0], at[2]), at[1])
}
fn passed(at: f32, e: &Engine) -> bool {
    Beats { was: e.was, t: e.t }.passed(at)
}
/// How far the hanging field has turned `t` seconds after gravity turned over: slowly, then faster.
pub fn field_turn(w: &Invert, t: f32) -> f32 {
    w.turns * math::powf((t / (w.down - w.lift)).clamp(0., 1.), 1.8)
}
impl Sim {
    /// Friends who have lost blood, the worst first: index, share of life left.
    fn worn(&self, u: &Body, reach: f32) -> Vec<(usize, f32)> {
        let mut out = vec![];
        self.near.visit(u.pos, reach, |j| {
            let q = &self.s.units[j];
            let share = q.hp / q.max;
            if q.id != u.id
                && q.alive()
                && !q.asleep
                && share < 0.995
                && self.s.teams.friendly(u.seat, q.seat)
                && q.pos.dist2(u.pos) <= reach * reach
                && !crate::war::lord(q.k)
            {
                out.push((j, share))
            }
            true
        });
        out.sort_by(|a, b| a.1.total_cmp(&b.1).then(self.s.units[a.0].id.cmp(&self.s.units[b.0].id)));
        out
    }
    /// The healer's own idea beside the fight: a friend in reach is mended.
    pub(super) fn tend(&mut self, r: &Rules, m: &Machine, e: &mut Engine, i: usize) -> bool {
        if m.role != Role::Healer || e.rest > 0. || self.lab.as_ref().is_some_and(|l| l.spent()) {
            return false;
        }
        let u = self.s.units[i];
        let Some(&(j, _)) = self.worn(&u, 9.).first() else { return false };
        e.friend = self.s.units[j].id;
        e.mark = 0;
        let great = self.lab.as_ref().map_or(e.wait <= 0., |l| !l.blows());
        self.strike(m, e, i, if great { Feat::Skill } else { Feat::Attack }, great);
        let _ = r;
        true
    }
    fn weld(&mut self, r: &Rules, (p, y): (P, f32), j: usize, dose: &Dose, size: f32) {
        let q = &mut self.s.units[j];
        q.hp = (q.hp + dose.most.min(q.max * dose.share)).min(q.max);
        let q = *q;
        let mid = r.units[q.k].height * 0.5;
        self.omen(r, Omen::Mend, q.pos, 0., 0., r.units[q.k].body * size, &[p.0, y, p.1, q.pos.0, mid, q.pos.1])
    }
    /// A current that goes from body to body, `n` at most.
    #[allow(clippy::too_many_arguments)]
    fn current(&mut self, r: &Rules, by: Who, u: &Body, from: (P, f32), n: usize, first: f32, next: f32, dmg: f32) {
        let mut path = vec![from.0.0, from.1, from.0.1];
        let mut struck = BTreeSet::new();
        let (mut p, mut reach) = (u.pos, first);
        for k in 0..n {
            let Some(q) = self.in_disc(r, by, p, reach).into_iter().find(|q| !struck.contains(&q.id)) else { break };
            struck.insert(q.id);
            path.extend(self.body_of(r, q.id).unwrap());
            self.later(k as f32 * 0.075, by, Late::Wound { mark: q.id, dmg });
            (p, reach) = (q.p, next)
        }
        if path.len() > 3 {
            self.omen(r, Omen::Chain, from.0, from.1, u.yaw, 1., &path)
        }
    }
    pub(super) fn during(&mut self, r: &Rules, m: &Machine, e: &mut Engine, i: usize, act: Feat) {
        let u = self.s.units[i];
        match (m.role, act) {
            (Role::Wolf, Feat::Skill) => {
                for at in [0.47, 0.82, 1.18] {
                    if passed(at, e) {
                        self.omen(r, Omen::Leap, u.pos, 0., u.yaw, 1., &[])
                    }
                }
            }
            (Role::Arbiter, Feat::Skill) => self.unsheathe(r, e, &u),
            (Role::Ascended, Feat::End) => self.shepherd(r, e, i),
            (Role::Ascended, Feat::Invert) => {
                let w = &r.sky.invert;
                let turn = field_turn(w, e.t - w.lift) - field_turn(w, e.was - w.lift);
                self.swirl(r, self.s.who(&u), e.focus, w.r * 1.3, turn)
            }
            (Role::Ascended, Feat::Dive) if passed(0.85, e) => {
                // Out of sight he crosses the field: his fist is what lands on them.
                if let Some(q) = self.body_of(r, e.mark) {
                    e.aim = P(q[0], q[2])
                }
                let yaw = u.pos.aim(e.aim);
                let mut to = u.pos.along(yaw, math::sqrt(u.pos.dist2(e.aim)) - 4.3);
                for _ in 0..40 {
                    if self.field.pass(to, u.seat) {
                        break;
                    }
                    to = to.along(yaw, -0.5)
                }
                let u = &mut self.s.units[i];
                (u.pos, u.prev, u.yaw) = (to, to, yaw)
            }
            _ => {}
        }
    }
    /// The blades leave the arbiter's wings one by one and hang over the condemned.
    fn unsheathe(&mut self, r: &Rules, e: &mut Engine, u: &Body) {
        let by = self.s.who(u);
        let dmg = self.swing(r, by);
        for k in 0..BLADES {
            if !passed(0.55 + k as f32 * 0.05, e) {
                continue;
            }
            let all = self.in_disc(r, by, e.aim, 7.5);
            let id = if all.is_empty() { 0 } else { all[k % all.len()].id };
            let a = k as f32 * 2.4;
            let q = self.body_of(r, id).unwrap_or([e.aim.0 + math::cos(a) * 2.6, 0., e.aim.1 + math::sin(a) * 2.6]);
            e.seals.push(id);
            let side = if k % 2 == 1 { 1. } else { -1. };
            let (f, y) = muzzle(u, [-0.4, 5. + (k % 3) as f32 * 0.6, side * (0.8 + (k % 5) as f32 * 0.3)]);
            let (late, home) = (k as f32 * 0.012, u.pos.along(u.yaw, 11.));
            let path = [f.0, y, f.1, 1.45 - e.t + late, k as f32, 2.2 - e.t + late, home.0, home.1, id as f32];
            self.omen(r, Omen::Verdict, P(q[0], q[2]), 0., u.yaw, 1., &path);
            self.later(1.54 - e.t + late, by, Late::Pin { mark: id, p: P(q[0], q[2]), dmg: dmg * 0.7 })
        }
    }
    /// He goes with his sun: down to where it lands, and on behind it as it rolls.
    fn shepherd(&mut self, r: &Rules, e: &Engine, i: usize) {
        let w = &r.sky.end;
        let (was, t) = (e.was, e.t);
        if t < w.cast || was >= w.burst {
            return;
        }
        let (till, short) = if t < w.land { (w.land, w.rolls) } else { (w.burst - 0.18, 0.) };
        if was >= till {
            return;
        }
        let mut u = self.s.units[i];
        let (s, c) = math::sin_cos(u.yaw);
        let left = (e.focus.0 - u.pos.0) * s + (e.focus.1 - u.pos.1) * c - w.arm - short;
        let by = left * ((t - was) / (till - was)).min(1.);
        let yaw = u.yaw;
        self.slide_foe(&mut u, yaw, by);
        self.s.units[i] = u
    }
}
/// Where the titan's hill comes down: on his mark, never at his own feet.
pub fn hill_fall(u: &Body, aim: P) -> P {
    u.pos.along(u.yaw, math::sqrt(u.pos.dist2(aim)).clamp(5.5, 9.5))
}
