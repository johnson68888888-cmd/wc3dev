//! Ground waves, whirlpools and the leviathan.
use super::tide::{hurt, local};
use super::*;
pub(super) fn slam(g: &mut Sim, r: &Rules, by: Who, c: &mut Cast, t: f32) {
    let w = &r.tide.slam;
    let age = t - r.tide.beat(Move::Slam, 0);
    if age < 0. {
        return;
    }
    if c.stage == 0 {
        c.stage = 1;
        c.loose = true;
        g.s.splash(Drip::Boom, c.p.along(c.yaw, w.ahead), 0.2, w.core * 1.4, c.yaw);
        for q in g.foes_near(r, c.seat, c.p.along(c.yaw, w.ahead), w.core) {
            c.struck.insert(q.id);
            hurt(g, r, by, q, w.dmg, false);
            g.stagger(r, q.i, w.stun);
            g.heave(r, q.i, c.yaw, w.push * 0.5)
        }
    }
    let front = w.ahead + age * w.speed;
    for q in g.foes_near(r, c.seat, c.p, front.min(w.ahead + w.length)) {
        let (a, b) = local(c, q.p);
        if a > 1. && math::atan2(b, a).abs() <= w.fan && c.struck.insert(q.id) {
            hurt(g, r, by, q, w.wave, false);
            g.stagger(r, q.i, w.stun);
            g.heave(r, q.i, c.p.aim(q.p), w.push)
        }
    }
    if front > w.ahead + w.length {
        c.end = t
    }
}
pub(super) fn eddy(g: &mut Sim, r: &Rules, by: Who, c: &mut Cast, t: f32) {
    let w = &r.tide.eddy;
    let pulls = &r.tide.fighters.iter().map(|f| f.deed(Move::Eddy)).find(|d| d.key == Move::Eddy).unwrap().hits;
    if t >= pulls[c.stage as usize] {
        c.stage += 1;
        c.loose = true;
        let last = c.stage as usize == pulls.len();
        g.s.splash(if last { Drip::Boom } else { Drip::Ring }, c.p, 0.2, if last { 3.4 } else { w.r }, 0.);
        if !last {
            g.s.sound(r, "court:drag", c.p)
        }
        for q in g.foes_near(r, c.seat, c.p, if last { w.r * 0.6 } else { w.r }) {
            hurt(g, r, by, q, if last { w.shut } else { w.dmg }, false);
            if last {
                g.stagger(r, q.i, w.stun)
            } else {
                let u = &mut g.s.units[q.i];
                u.chill = u.chill.max(g.s.step + ticks(0.9))
            }
        }
        if last {
            c.end = t;
            return;
        }
    }
    let since = if c.stage > 0 { t - pulls[c.stage as usize - 1] } else { 9. };
    if since > w.time {
        return;
    }
    for q in g.foes_near(r, c.seat, c.p, w.r) {
        let d = math::sqrt(q.p.dist2(c.p));
        if d >= w.core {
            // In, and a little round: the eddy turns.
            let by = (w.pull * (1. - since / w.time) + 2.).min((d - w.core * 0.6) / DT) * DT;
            g.heave(r, q.i, q.p.aim(c.p) - 0.4, by)
        }
    }
}
pub(super) fn walls(g: &mut Sim, r: &Rules, by: Who, c: &mut Cast, t: f32) {
    let w = &r.tide.walls;
    if t < w.from {
        return;
    }
    c.loose = true;
    let gap = r.tide.gap(t);
    let mut inside = g.foes_near(r, c.seat, c.p, w.length * 0.5 + w.half);
    inside.retain(|q| {
        let (a, b) = local(c, q.p);
        a.abs() <= w.length * 0.5 + q.r && b.abs() <= w.half + q.r
    });
    for q in &inside {
        let b = local(c, q.p).1;
        if b.abs() > gap {
            g.heave(r, q.i, c.yaw + math::sign(b) * std::f32::consts::FRAC_PI_2, (b.abs() - gap).min(3.))
        }
    }
    if t >= r.tide.beat(Move::Walls, 0) {
        for q in inside {
            hurt(g, r, by, q, w.dmg, false);
            g.stagger(r, q.i, w.stun)
        }
        g.s.splash(Drip::Boom, c.p, 0.4, 4., c.yaw);
        c.end = t
    }
}
pub(super) fn spill(g: &mut Sim, r: &Rules, by: Who, c: &mut Cast, t: f32) {
    let w = &r.tide.veil;
    if t >= 0.28 {
        g.s.splash(Drip::Ring, c.p, 0.2, w.r, 0.);
        g.s.sound(r, "court:spill", c.p);
        for q in g.foes_near(r, c.seat, c.p, w.r) {
            hurt(g, r, by, q, w.dmg, false);
            g.heave(r, q.i, c.p.aim(q.p), w.push)
        }
        c.end = t
    }
}
pub(super) fn backflow(g: &mut Sim, r: &Rules, by: Who, c: &mut Cast, t: f32) {
    let w = &r.tide.crown;
    let list = g.foes_near(r, c.seat, c.p, w.r);
    if t < 0.3 {
        for q in list.iter().filter(|q| q.p.dist2(c.p) > 0.16) {
            g.heave(r, q.i, q.p.aim(c.p), w.pull / 0.3 * DT)
        }
        return;
    }
    g.s.splash(Drip::Boom, c.p, 0.3, 2., 0.);
    g.s.sound(r, "court:mine", c.p);
    for q in list {
        hurt(g, r, by, q, w.dmg, true)
    }
    c.end = t
}
/// Suction towards the mouth, the gulp as the jaws pass, the tail over the near half. Each strikes a foe once.
pub(super) fn depths(g: &mut Sim, r: &Rules, by: Who, c: &mut Cast, t: f32) {
    let w = &r.tide.depths;
    let v = &r.tide.whale;
    let age = t - r.tide.beat(Move::Depths, 0);
    if age < 0. {
        return;
    }
    c.loose = true;
    if age > 0.8 && age < v.lunge {
        for q in lane(g, r, c, w.to) {
            let mouth = c.p.along(c.yaw, 5.);
            if q.p.dist2(mouth) > 1.44 {
                g.heave(r, q.i, q.p.aim(mouth), w.pull * DT)
            }
        }
    }
    if age >= v.lunge && c.stage < 2 {
        let [along, _, pitch] = v.at(age);
        let done = age >= v.bite;
        let jaws = if done { w.to } else { (along + v.nose * math::cos(pitch)).min(w.to) };
        for q in lane(g, r, c, jaws) {
            if c.struck.insert(q.id) {
                let side = if local(c, q.p).1 < 0. { 1. } else { -1. };
                hurt(g, r, by, q, w.gulp, false);
                g.stagger(r, q.i, w.stun);
                g.heave(r, q.i, c.yaw + side * 0.93, w.push)
            }
        }
        if done {
            c.stage = 2;
            c.struck.clear();
            g.s.splash(Drip::Boom, c.p.along(c.yaw, 20.), 0.5, 7., c.yaw)
        }
    }
    if age >= v.slap {
        g.s.splash(Drip::Boom, c.p.along(c.yaw, w.slap_at), 0.4, 6., c.yaw);
        for q in g.foes_near(r, c.seat, c.p.along(c.yaw, w.slap_at), w.slap_r) {
            hurt(g, r, by, q, w.slap, false);
            g.stagger(r, q.i, w.stun)
        }
        c.end = t
    }
}
fn lane(g: &Sim, r: &Rules, c: &Cast, far: f32) -> Vec<Foe> {
    let w = &r.tide.depths;
    let mut list = g.foes_near(r, c.seat, c.p.along(c.yaw, 12.), 17.);
    list.retain(|q| {
        let (a, b) = local(c, q.p);
        a >= w.from - q.r && a <= far + q.r && b.abs() <= w.half + q.r
    });
    list
}
