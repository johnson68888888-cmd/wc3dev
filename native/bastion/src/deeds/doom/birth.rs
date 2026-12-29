//! How the five come out of their lairs. The clip carries each of them from inside its walls to where it stands at the
//! end, so its place in the world does not change meanwhile. Until it is through nobody can strike it, and it has the
//! size it grew to in there. Nothing here hurts anybody.
use super::*;

/// Metres of its own ahead of the lair's middle at which each of them stands when it is out. The matriarch comes up
/// through her hatch, 26 metres out, and leaps the rest.
pub const STANDS: [f32; 5] = [19.4, 29.4, 34., 40.89, 33.];
/// Seconds of its birth after which each of them can be seen and struck.
const THROUGH: [f32; 5] = [2.6, 1.7, 2.05, 0.2, 1.72];
/// The bone emperor stands up in his own gateway and draws himself out of it in these seconds, so many metres.
const CLEARS: [f32; 2] = [3.7, 5.3];
const CLEAR: f32 = 4.6;

pub fn clip(r: &Rules, form: usize) -> Option<usize> {
    r.war.forms[form].clips.iter().position(|c| c.key == Stunt::Birth)
}
pub fn seconds(r: &Rules, form: usize) -> f32 {
    clip(r, form).map_or(0., |i| r.war.forms[form].clips[i].seconds)
}
/// Whether it is still inside.
pub fn within(form: usize, act: Stunt, t: f32) -> bool {
    act == Stunt::Birth && THROUGH.get(form).is_some_and(|&at| t < at)
}
/// The lens of a lair and of whoever is born in it.
pub fn lens(r: &Rules, form: usize) -> f32 {
    r.unsealed.seal.sites[form].scale
}
/// Where lair `form` at `p` has its middle, seen from which everything about it is measured.
pub fn middle(r: &Rules, form: usize, p: P, yaw: f32) -> P {
    let q = &r.unsealed.seal.sites[form];
    p.along(yaw, r.buildings[q.site].depth as f32 * 0.5 - q.front * q.scale)
}
/// Where its feet are while it is born, and where they are afterwards.
pub fn ground(r: &Rules, form: usize, p: P, yaw: f32) -> (P, P) {
    let stands = STANDS[form] * lens(r, form);
    let from = middle(r, form, p, yaw);
    let over = if form == war::SLAB { CLEAR * lens(r, form) } else { 0. };
    (from.along(yaw, stands), from.along(yaw, stands + over))
}
impl Sim {
    /// `a` begins to come out of the lair it stands before.
    pub fn deliver(&mut self, r: &Rules, a: &mut Lord) {
        let Some(i) = clip(r, a.form) else { return };
        a.clip = i;
        a.start = self.s.step;
        a.ready = a.start + war::step(r.war.forms[a.form].clips[i].seconds);
        if let Some(c) = self.s.seal.lairs.get_mut(a.form) {
            c.born = self.s.step
        }
    }
}
pub fn land(g: &mut Sim, q: &mut Turn, k: usize) {
    let yaw = q.a.yaw;
    let mut mark = |kind: Sign, at: [f32; 3], size: f32| {
        let [x, _, z] = q.spot(at);
        g.portend(kind, q.h, [x, 0., z], yaw, size, &[]);
    };
    /// How far the matriarch's hatch lies behind where she comes down.
    const HATCH: f32 = 26. - STANDS[war::JAWS];
    match (q.a.form, k) {
        (war::JAWS, 0) => mark(Sign::Breach, [HATCH, 0., 0.], 3.),
        (war::JAWS, 1) => [-6.1, 6.1].into_iter().for_each(|side| mark(Sign::Tread, [HATCH + 8., 0., side], 1.3)),
        (war::JAWS, 2) => mark(Sign::Rage, [HATCH, 0., 0.], 1.),
        (war::SLAB, 3) => [-4.3, 4.3].into_iter().for_each(|side| mark(Sign::Tread, [6.2, 0., side], 1.5)),
        (war::SUNDER, 2) => mark(Sign::Crater, [8., 0., 0.], leap::R),
        (war::CANNON, 4) => mark(Sign::Hammer, [6.7, 0., 0.], 1.7),
        (war::CANNON, 5) => mark(Sign::Uproar, [0.; 3], 1.),
        (war::CANNON, 3) => {
            let p = q.tip(k);
            g.portend(Sign::Rearmed, q.h, p, yaw, 1., &[]);
        }
        _ => {}
    }
}
pub fn during(g: &mut Sim, q: &mut Turn) {
    if q.passed(0.03) {
        let p = q.spot([-STANDS[q.a.form], 0., 0.]);
        g.portend(Sign::Birth, q.h, p, q.a.yaw, 1., &[q.a.form as f32]);
    }
    let [from, to] = CLEARS;
    if q.a.form == war::SLAB && q.t > from && q.was < to {
        let eased = |t: f32| {
            let u = ((t - from) / (to - from)).clamp(0., 1.);
            u * u * (3. - 2. * u)
        };
        let [x, _, z] = q.spot([CLEAR * (eased(q.t) - eased(q.was)), 0., 0.]);
        q.go_to(x, z)
    }
}
