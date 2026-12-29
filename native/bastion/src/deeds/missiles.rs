//! Advance water casts and resolve projectile contacts in travel order.
use super::currents::*;
use super::tide::{hurt, local, patient, speed};
use super::*;
/// One step of water `n`.
pub fn flow(g: &mut Sim, r: &Rules, all: &mut [Cast], n: usize) {
    let t = g.s.seconds(all[n].start);
    if all[n].kind == Kind::Mine {
        return mine(g, r, all, n, t);
    }
    let c = &mut all[n];
    if c.end >= 0. {
        return;
    }
    let by = Who { id: c.by, k: c.k, seat: c.seat };
    match c.kind {
        Kind::Lance | Kind::Pearl | Kind::Spear | Kind::Pierce => fly(g, r, by, c, t),
        Kind::Arc => arc(g, r, by, c, t),
        Kind::Mend => mend(g, r, c, t),
        Kind::Slam => slam(g, r, by, c, t),
        Kind::Eddy => eddy(g, r, by, c, t),
        Kind::Walls => walls(g, r, by, c, t),
        Kind::Spill => spill(g, r, by, c, t),
        Kind::Backflow => backflow(g, r, by, c, t),
        Kind::Depths => depths(g, r, by, c, t),
        Kind::Mine => unreachable!(),
    }
}
fn fly(g: &mut Sim, r: &Rules, by: Who, c: &mut Cast, t: f32) {
    let w = &r.tide;
    let (wide, far) = match c.kind {
        Kind::Lance => (w.lance.r, 19.),
        Kind::Pearl => (w.pearl.r, 17.),
        Kind::Spear => (w.spear.r, 18.),
        _ => (w.pierce.r, w.pierce.length),
    };
    let v = speed(r, c.kind);
    let step = v * DT;
    let mut met = g.foes_near(r, c.seat, c.p.along(c.yaw, step * 0.5), step * 0.5 + wide);
    met.retain(|q| {
        let (a, b) = local(c, q.p);
        !c.struck.contains(&q.id) && a > -q.r && a <= step + q.r && b.abs() <= wide + q.r
    });
    met.sort_by(|a, b| local(c, a.p).0.total_cmp(&local(c, b.p).0));
    for q in met {
        c.struck.insert(q.id);
        if c.kind == Kind::Pierce {
            let nth = c.struck.len() as i32 - 1;
            hurt(g, r, by, q, w.pierce.dmg * math::powi(w.pierce.fade, nth), false);
            g.heave(r, q.i, c.yaw, w.pierce.push);
            let high = r.units[g.s.units[q.i].k].height * 0.5;
            g.s.splash(Drip::Burst, q.p, high, 0.9, c.yaw);
            continue;
        }
        return impact_water(g, r, by, c, t, q);
    }
    c.p = c.p.offset(c.v[0] * DT, c.v[2] * DT);
    c.y = (c.y + c.v[1] * DT).max(if c.kind == Kind::Pierce { 1.1 } else { 0.15 });
    if t * v > far {
        c.end = t
    }
}
fn impact_water(g: &mut Sim, r: &Rules, by: Who, c: &mut Cast, t: f32, q: Foe) {
    let w = &r.tide;
    let power = g.swing(r, by);
    c.end = t;
    c.p = q.p;
    c.y = r.units[g.s.units[q.i].k].height * 0.5;
    hurt(g, r, by, q, power, false);
    g.s.splash(Drip::Burst, q.p, c.y, if c.kind == Kind::Lance { 1.6 } else { 0.8 }, c.yaw);
    if c.kind == Kind::Lance {
        g.s.sound(r, "court:jet", q.p)
    }
    let part = match c.kind {
        Kind::Lance => &w.lance,
        Kind::Pearl => &w.pearl,
        _ => return,
    };
    for o in g.foes_near(r, c.seat, q.p, part.splash) {
        if o.id != q.id {
            hurt(g, r, by, o, power * part.part, false)
        }
    }
}
fn arc(g: &mut Sim, r: &Rules, by: Who, c: &mut Cast, t: f32) {
    let w = &r.tide.arc;
    while c.end < 0. && t >= c.stage as f32 * w.hop {
        let next = if c.stage == 0 {
            g.foes_near(r, c.seat, c.p, 16.).into_iter().find(|q| q.id == c.mark)
        } else {
            g.foes_near(r, c.seat, c.p, w.leap).into_iter().find(|q| !c.struck.contains(&q.id))
        };
        let Some(q) = next.filter(|_| c.stage as f32 <= w.jumps) else {
            c.end = t;
            return;
        };
        c.struck.insert(q.id);
        let high = r.units[g.s.units[q.i].k].height * 0.5;
        c.path.push([q.p.0, high, q.p.1, t]);
        c.p = q.p;
        let power = g.swing(r, by) * math::powi(w.fade, c.stage as i32);
        hurt(g, r, by, q, power, false);
        g.s.splash(Drip::Burst, q.p, high, 0.5, 0.);
        c.stage += 1
    }
}
/// The water picks its next patient when it arrives, so nobody healed meanwhile and nobody dead is visited.
fn mend(g: &mut Sim, r: &Rules, c: &mut Cast, t: f32) {
    let w = &r.tide.mend;
    while c.end < 0. && t >= (c.stage + 1) as f32 * w.hop {
        let found = patient(g, r, c.seat, c.p, if c.stage == 0 { 14. } else { w.leap }, &c.struck);
        let Some((i, _)) = found.filter(|_| (c.stage as usize) < w.heal.len()) else {
            c.end = t;
            return;
        };
        let u = &mut g.s.units[i];
        u.heal(w.heal[c.stage as usize]);
        c.struck.insert(u.id);
        c.p = u.pos;
        c.path.push([u.pos.0, 1.1, u.pos.1, t]);
        g.s.splash(Drip::Heal, c.p, 1.4, 1., 0.);
        c.stage += 1
    }
}
/// It flies, lies and tightens until its fuse ends or a neighbour's blast reaches it, and goes off once.
fn mine(g: &mut Sim, r: &Rules, all: &mut [Cast], n: usize, t: f32) {
    let w = &r.tide.mines;
    let c = &mut all[n];
    let by = Who { id: c.by, k: c.k, seat: c.seat };
    if c.end >= 0. {
        if c.stage == 1 && t >= c.end + w.after {
            c.stage = 2;
            for q in g.foes_near(r, c.seat, c.p, w.r * 0.8) {
                hurt(g, r, by, q, w.wake, false)
            }
        }
        return;
    }
    if t < c.size {
        return;
    }
    c.end = t;
    c.stage = 1;
    let (p, now) = (c.p, g.s.step);
    g.s.splash(Drip::Boom, p, 0.5, w.r, 0.);
    g.s.sound(r, "court:mine", p);
    for q in g.foes_near(r, c.seat, p, w.r) {
        hurt(g, r, by, q, w.dmg, false);
        g.stagger(r, q.i, w.stun)
    }
    // The blast runs on: the nearer the sooner, and never before a mine has landed.
    for o in all.iter_mut().filter(|o| o.kind == Kind::Mine && o.by == by.id && o.end < 0.) {
        let d = math::sqrt(o.p.dist2(p));
        if d <= w.link {
            let age = (now - o.start) as f32 * DT;
            o.size = o.size.min((age + w.hop * (0.5 + d / w.link)).max(w.fly))
        }
    }
}
