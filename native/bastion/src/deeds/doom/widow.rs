//! The pale widow: her hand of blood crystal, red rain, three coffins, and the bats she becomes. Every wound of hers
//! seals a mark of her pact on the living. Three of them are called in by her fist, and she drinks of it.
use super::*;
use crate::war::Blow;

pub mod pact {
    pub const FULL: u32 = 3;
    pub const LASTS: f32 = 7.;
    pub const SHARE: f32 = 0.55;
    pub const HEALS: f32 = 0.3;
}
pub mod talons {
    pub const REACH: f32 = 17.;
    pub const FAN: f32 = 0.95;
    pub const SHARE: f32 = 0.42;
    pub const OPENS: f32 = 0.75;
}
pub mod shower {
    pub const FAR: f32 = 24.;
    pub const R: f32 = 5.4;
    pub const STEP: f32 = 4.2;
    pub const FIRST: f32 = 0.42;
    pub const BEAT: f32 = 0.4;
    pub const FALLS: i32 = 3;
    pub const SHARE: f32 = 0.55;
    pub const THORNS: f32 = 0.4;
}
pub mod summon {
    pub const AHEAD: f32 = 12.;
    pub const ASIDE: f32 = 7.4;
    pub const STAND: f32 = 0.42;
    pub const LIDS: f32 = 0.62;
    pub const LASTS: f32 = 18.;
}
pub mod swap {
    pub const R: f32 = 6.5;
    pub const SHARE: f32 = 0.7;
    pub const CROSSES: f32 = 0.6;
    pub const FAR: f32 = 15.;
    /// Seconds of the clip between which she is nothing but bats, and at which she is elsewhere.
    pub const GONE: [f32; 2] = [0.36, 0.8];
    pub const THERE: f32 = 0.6;
}
/// One of the three that stand before her. It can be struck; broken before its lid falls it lets nobody out.
#[derive(Clone, Copy, Deserialize, Serialize)]
pub struct Coffin {
    pub id: u32,
    pub by: u32,
    /// Who lies in it, and whether he has stepped out.
    pub who: usize,
    pub open: bool,
    pub h: Hand,
    pub p: P,
    pub yaw: f32,
    /// How many metres of the world one of its own is.
    pub k: f32,
    pub at: u32,
}
impl Sim {
    /// Wounds `p` and seals one more mark; walls have no blood. Returns the life it cost.
    pub(super) fn bleed(&mut self, r: &Rules, h: Hand, p: &Prey, way: Option<(f32, f32)>, blow: Blow) -> f32 {
        let lost = self.maul(r, h, p, way, blow);
        if p.kind != Breed::Wall && self.s.units[p.i].alive() {
            let now = self.s.step;
            count(&mut self.s.doom.pacts, p.id, now, pact::FULL, pact::LASTS)
        }
        lost
    }
    /// Calls in every full pact among them: it bursts, and she drinks of it.
    pub(super) fn call_in(&mut self, q: &mut Turn, list: &[Prey]) {
        let now = self.s.step;
        for p in list {
            if !spend(&mut self.s.doom.pacts, p.id, now, pact::FULL, pact::LASTS) {
                continue;
            }
            self.portend(Sign::Bloom, q.h, [p.x, 0., p.z], q.a.yaw, 1.4, &[]);
            let lost = self.maul(q.r, q.h, p, None, Blow::damage(pact::SHARE));
            q.u.heal(lost * pact::HEALS)
        }
    }
    /// She goes for the thick of them until second `by` of the clip; then the place is settled.
    pub(super) fn go_for(&mut self, q: &mut Turn, by: f32) {
        if q.t >= by {
            return;
        }
        self.sight(q.a);
        let (x, z) = q.aim();
        let (x, z) = self.thick(q.r, q.h, x, z);
        q.a.target = P(x * q.h.k, z * q.h.k);
        Sim::lean(q.f, q.a, 1.)
    }
    /// Her coffins sink into the ground, or are broken before that.
    pub(super) fn coffins(&mut self, r: &Rules) {
        let now = self.s.step;
        let mut all = std::mem::take(&mut self.s.doom.coffins);
        all.retain_mut(|c| {
            let body = self.place_of(c.id);
            let calm = |a: &Lord| a.clip != war::DEATH && r.war.forms[a.form].clips[a.clip].key != Stunt::Redden;
            let hers = |a: &Lord| a.id == c.by && a.form == war::VIGIL && calm(a);
            let whole = body.is_some_and(|i| self.s.units[i].alive());
            if !whole || now >= c.at + ticks(summon::LASTS) || !self.s.war.actors.iter().any(hers) {
                if let Some(i) = body {
                    let u = &mut self.s.units[i];
                    u.hp = u.hp.min(0.);
                    u.ash = true
                }
                self.portend(Sign::Splinters, c.h, [c.p.0 / c.k, 0., c.p.1 / c.k], c.yaw, 1., &[]);
                return false;
            }
            // It stands where it came up, whatever pushes it, and nothing reaches it before that.
            let u = &mut self.s.units[body.unwrap()];
            (u.pos, u.prev) = (c.p, c.p);
            (u.windup, u.swing) = (0, 0);
            u.condition.casting = now + 1;
            u.hide = if now < c.at + ticks(summon::STAND) { 1. } else { 0. };
            if !c.open && now >= c.at + ticks(summon::LIDS) {
                c.open = true;
                self.step_out(r, c)
            }
            true
        });
        all.append(&mut self.s.doom.coffins);
        self.s.doom.coffins = all
    }
}
/// Numbers of the living among them as they are kept for later in the move.
pub(super) fn names(list: &[Prey]) -> Vec<f32> {
    list.iter().map(|p| p.id as f32).collect()
}
/// Where they are, two numbers each.
pub(super) fn spots_of(list: &[Prey]) -> Vec<f32> {
    list.iter().take(60).flat_map(|p| [p.x, p.z]).collect()
}
pub fn choose(g: &Sim, r: &Rules, q: &Sense) -> Option<Stunt> {
    if q.can(g, Stunt::Swap) && g.prey(r, q.h, q.x, q.z, swap::R).len() >= 4 {
        return Some(Stunt::Swap);
    }
    if q.off > 0.4 {
        return None;
    }
    if q.can(g, Stunt::Summon) && q.d < 30. {
        return Some(Stunt::Summon);
    }
    if q.can(g, Stunt::Banquet) && q.d < 24. && weigh(&g.prey(r, q.h, q.mx, q.mz, r.war.vigil.r)) >= 6. {
        return Some(Stunt::Banquet);
    }
    if q.can(g, Stunt::Shower) && q.d < shower::FAR && weigh(&g.prey(r, q.h, q.mx, q.mz, shower::R)) >= 3. {
        return Some(Stunt::Shower);
    }
    (q.d < talons::REACH * 0.75).then_some(Stunt::Talons)
}
pub fn land(g: &mut Sim, q: &mut Turn, k: usize) {
    let (x, z, yaw) = (q.x(), q.z(), q.a.yaw);
    match q.act {
        Stunt::Talons => claw(g, q, k),
        Stunt::Shower => rain(g, q),
        Stunt::Summon => raise(g, q),
        Stunt::Swap if k == 0 => {
            let to = refuge(g, q);
            g.portend(Sign::Bats, q.h, [x, 0., z], yaw, swap::CROSSES, &[to.0, to.1]).bound = true;
            g.owe(q.h, 0.12, Fate::Bite, &[x, z], true)
        }
        _ => {}
    }
}
/// Across, back, and shut: what stuck in them comes out.
fn claw(g: &mut Sim, q: &mut Turn, k: usize) {
    let (x, z, yaw) = (q.x(), q.z(), q.a.yaw);
    let list = g.fanned(q.r, q.h, [x, z, yaw], talons::REACH, talons::FAN);
    let at = [x, 0., z];
    if k < 2 {
        let path = if k == 0 { [1., 1., 0.66] } else { [-1., 1., 0.42] };
        g.portend(Sign::Claw, q.h, at, yaw, talons::REACH, &path).bound = true;
        for p in list {
            let (dx, dz, _) = p.from(x, z);
            g.bleed(q.r, q.h, &p, Some((dx, dz)), Blow { shove: 0.5, ..Blow::damage(talons::SHARE) });
        }
        return;
    }
    g.portend(Sign::Clench, q.h, at, yaw, talons::REACH, &spots_of(&list)).bound = true;
    g.call_in(q, &list);
    for p in list {
        g.maul(q.r, q.h, &p, None, Blow { lift: 1.2, ..Blow::damage(talons::OPENS) });
    }
}
/// Three showers: one short, one on, one beyond the crowd.
fn rain(g: &mut Sim, q: &mut Turn) {
    use shower::*;
    let (ax, az) = q.aim();
    let (dx, dz) = (ax - q.x(), az - q.z());
    let d = math::hypot(dx, dz).max(0.01);
    let mut path = vec![];
    for i in 0..FALLS {
        let by = (i - 1) as f32 * STEP / d;
        let (x, z) = (ax + dx * by, az + dz * by);
        path.extend([x, z]);
        let wait = FIRST + BEAT * i as f32;
        g.owe(q.h, wait, Fate::Pours, &[x, z], true);
        g.owe(q.h, wait + THORNS + 0.5, Fate::Breaks, &[x, z], true)
    }
    let p = q.spot([1., 17., 1.]);
    g.portend(Sign::Shower, q.h, p, q.a.yaw, R, &path).bound = true
}
/// All three break out before her at once. The outer ones stand a little back, so that they are seen as one row by her.
fn raise(g: &mut Sim, q: &mut Turn) {
    let now = g.s.step;
    g.dismiss(q.a.id);
    // They stand in her own metres, whatever she reaches.
    let h = Hand { k: q.f.scale, ..q.h };
    let (x, z) = (q.u.pos.0 / h.k, q.u.pos.1 / h.k);
    let (s, c) = math::sin_cos(q.a.yaw);
    for i in 0..3 {
        let right = (i - 1) as f32 * summon::ASIDE;
        let ahead = summon::AHEAD - if i == 1 { 0. } else { 1.6 };
        let (x, z) = (x + s * ahead - c * right, z + c * ahead + s * right);
        g.portend(Sign::Coffin, h, [x, 0., z], q.a.yaw, 1., &[i as f32]);
        let p = P(x * h.k, z * h.k);
        if g.s.units.len() < MAX_BODIES && p.inside() {
            g.s.spawn(q.r, h.seat, UnitKind::COFFIN, p, false);
            let u = g.s.units.last_mut().unwrap();
            (u.yaw, u.hide) = (q.a.yaw, 1.);
            let id = u.id;
            let own = Coffin { id, by: h.id, who: i as usize, open: false, h, p, yaw: q.a.yaw, k: h.k, at: now };
            g.s.doom.coffins.push(own)
        }
        for p in g.prey(q.r, h, x, z, 6.) {
            let (dx, dz, _) = p.from(q.x(), q.z());
            g.maul(q.r, h, &p, Some((dx, dz)), Blow { shove: 2.6, ..Blow::default() });
        }
    }
}
/// Behind her coffin, or away from who presses her.
fn refuge(g: &Sim, q: &mut Turn) -> (f32, f32) {
    let own = g.s.doom.coffins.iter().find(|c| c.by == q.a.id).copied();
    let (x, z) = if let Some(c) = own {
        let (s, co) = math::sin_cos(c.yaw);
        (c.p.0 / q.h.k - s * 4., c.p.1 / q.h.k - co * 4.)
    } else {
        let (mx, mz) = q.aim();
        let (s, c) = math::sin_cos(math::atan2(q.x() - mx, q.z() - mz) + 0.5);
        (q.x() + s * swap::FAR, q.z() + c * swap::FAR)
    };
    eclipse::landing(g, q, x, z)
}
pub fn during(g: &mut Sim, q: &mut Turn) {
    match q.act {
        Stunt::Shower => g.go_for(q, 0.5),
        Stunt::Swap if q.passed(swap::THERE) => {
            let to = refuge(g, q);
            eclipse::cross(q, to, 1.);
            g.sight(q.a);
            q.a.yaw = q.u.pos.aim(q.a.target)
        }
        _ => {}
    }
}
pub fn befall(g: &mut Sim, r: &Rules, d: &Due) {
    let (x, z) = (d.a[0], d.a[1]);
    let (reach, blow, away) = match d.deed {
        Fate::Bite => (swap::R, Blow { shove: 1., ..Blow::damage(swap::SHARE) }, true),
        Fate::Pours => (shower::R, Blow { hold: 0.35, ..Blow::damage(shower::SHARE) }, false),
        _ => (shower::R, Blow::damage(shower::THORNS), false),
    };
    for p in g.prey(r, d.h, x, z, reach) {
        let (dx, dz, _) = p.from(x, z);
        g.bleed(r, d.h, &p, away.then_some((dx, dz)), blow);
    }
}
