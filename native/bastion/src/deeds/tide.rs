//! The sunken court: what each beat strikes, and how its water moves on. Every edge a warning shows is the edge used here.
use super::*;

fn head(u: &Body, d: &Deed, k: usize) -> (P, f32) {
    let [a, y, b] = d.tip.get(k).copied().unwrap_or([1., 1.4, 0.]);
    (ahead(u.pos, u.yaw, a, b), y)
}
pub fn ahead(p: P, yaw: f32, a: f32, b: f32) -> P {
    let (s, c) = math::sin_cos(yaw);
    P(p.0 + s * a - c * b, p.1 + c * a + s * b)
}
/// Place in a cast's own axes: ahead and to the right.
fn local(c: &Cast, q: P) -> (f32, f32) {
    let (s, k) = math::sin_cos(c.yaw);
    let (x, z) = (q.0 - c.p.0, q.1 - c.p.1);
    (x * s + z * k, -x * k + z * s)
}
fn front(g: &Sim, r: &Rules, u: &Body, reach: f32, cone: f32) -> Vec<Foe> {
    let mut list = g.foes_near(r, u.seat, u.pos, reach);
    list.retain(|q| {
        let a = u.pos.aim(q.p) - u.yaw;
        math::atan2(math::sin(a), math::cos(a)).abs() <= cone
    });
    list
}
/// One wound. The empress's fill the tide mark of whoever takes them, unless they are the mark's own.
fn hurt(g: &mut Sim, r: &Rules, by: Who, q: Foe, power: f32, quiet: bool) {
    g.harm(r, by, q.i, power);
    let empress = r.tide.fighter(by.k).is_some_and(|f| f.skills.iter().any(|d| d.key == Move::Depths));
    if !empress || quiet || !g.s.units[q.i].alive() {
        return;
    }
    let c = &r.tide.crown;
    let now = g.s.step;
    let n = g.s.house.marks.get(&q.id).filter(|m| m.1 > now).map_or(0, |m| m.0);
    if (n as f32) < c.full {
        g.s.house.marks.insert(q.id, (n + 1, now + ticks(c.lasts)));
        return;
    }
    g.s.house.marks.remove(&q.id);
    g.s.cast(Kind::Backflow, by, q.p, 0.).loose = true
}
fn loose(g: &mut Sim, r: &Rules, m: &Performer, i: usize, d: &Deed, kind: Kind) {
    let u = g.s.units[i];
    let (p, y) = head(&u, d, 0);
    let speed = speed(r, kind);
    let (aim, high) = match g.near.index_of(&m.mark) {
        Some(&j) => (g.s.units[j].pos, r.units[g.s.units[j].k].height * 0.5),
        None => (m.aim, 1.),
    };
    let far = math::sqrt(p.dist2(aim)).max(0.1);
    let yaw = p.aim(aim);
    let by = g.s.who(&u);
    let c = g.s.cast(kind, by, p, yaw);
    let (s, k) = math::sin_cos(yaw);
    let fall = if kind == Kind::Pierce { (1.1 - y) / (6. / speed) } else { (high - y) / far * speed };
    c.v = [s * speed, fall, k * speed];
    c.y = y;
    c.loose = true;
    c.mark = m.mark
}
fn speed(r: &Rules, kind: Kind) -> f32 {
    match kind {
        Kind::Lance => r.tide.lance.speed,
        Kind::Pearl => r.tide.pearl.speed,
        Kind::Spear => r.tide.spear.speed,
        _ => r.tide.pierce.speed,
    }
}
/// Water that is on the ground from the first moment of its move: the warning belongs to the cast.
pub fn forewarn(g: &mut Sim, r: &Rules, m: &Performer, i: usize, key: Move) {
    let u = g.s.units[i];
    let by = g.s.who(&u);
    match key {
        Move::Slam => g.s.cast(Kind::Slam, by, u.pos, u.yaw),
        Move::Eddy => g.s.cast(Kind::Eddy, by, m.aim, 0.),
        Move::Walls => g.s.cast(Kind::Walls, by, m.aim, u.yaw),
        Move::Depths => g.s.cast(Kind::Depths, by, ahead(u.pos, u.yaw, r.tide.depths.ahead, 0.), u.yaw),
        _ => return,
    };
}
pub fn beat(g: &mut Sim, r: &Rules, m: &mut Performer, i: usize, d: &Deed, k: usize) {
    let u = g.s.units[i];
    let by = g.s.who(&u);
    let w = &r.tide;
    match d.key {
        Move::Blow | Move::Left => blow(g, r, m, i, d, k),
        Move::Mend | Move::Eddy | Move::Walls | Move::Slam | Move::Depths => {
            if d.key == Move::Mend {
                let p = ahead(u.pos, u.yaw, 0.6, 0.);
                let c = g.s.cast(Kind::Mend, by, p, u.yaw);
                c.path.push([p.0, 1.5, p.1, 0.]);
                c.loose = true
            }
        }
        Move::Pierce => {
            m.thrown = k == 0;
            if k == 0 {
                loose(g, r, m, i, d, Kind::Pierce)
            }
        }
        Move::Shear => {
            for q in front(g, r, &u, w.shear.reach, 0.75) {
                g.s.units[q.i].condition.sunder = g.s.step + ticks(w.shear.lasts);
                g.s.splash(Drip::Sunder, q.p, r.units[g.s.units[q.i].k].height * 0.5, 1., u.yaw);
                hurt(g, r, by, q, w.shear.dmg, false);
                g.stagger(r, q.i, 0.4)
            }
            g.s.splash(Drip::Burst, ahead(u.pos, u.yaw, 3., 0.), 1.1, 1.9, u.yaw)
        }
        Move::Mines => {
            // Two spasms of two, and the last alone in the middle.
            for n in if k == 2 { 4..5 } else { k * 2..k * 2 + 2 } {
                let a = n as f32 * std::f32::consts::FRAC_PI_2 + 0.6 + (u.id % 7) as f32;
                let out = if n == 4 { 0. } else { w.mines.spread };
                let wait = d.hits[2] - d.hits[k] + if n == 4 { 0. } else { 0.6 };
                let c = g.s.cast(Kind::Mine, by, m.aim.along(a, out), a);
                c.path.push([u.pos.0, 1.6, u.pos.1, 0.]);
                c.size = w.mines.fuse + wait;
                c.loose = true
            }
        }
        Move::Veil => {
            m.guard = w.veil.hp;
            m.veil_end = g.s.step + ticks(w.veil.lasts);
            m.dents.clear();
            g.s.units[i].condition.guard = w.veil.hp;
            g.s.splash(Drip::Ring, u.pos, 0.2, 3., 0.)
        }
    }
}
fn blow(g: &mut Sim, r: &Rules, m: &mut Performer, i: usize, d: &Deed, k: usize) {
    let u = g.s.units[i];
    let by = g.s.who(&u);
    let kind = r.tide.fighter(u.k).unwrap();
    let knows = |key| kind.skills.iter().any(|s| s.key == key);
    if knows(Move::Depths) {
        loose(g, r, m, i, d, Kind::Lance)
    } else if knows(Move::Mend) {
        loose(g, r, m, i, d, Kind::Pearl)
    } else if knows(Move::Pierce) {
        m.thrown = k == 0;
        if k == 0 {
            loose(g, r, m, i, d, Kind::Spear)
        }
    } else if knows(Move::Mines) {
        let p = ahead(u.pos, u.yaw, 1.4, 0.);
        let c = g.s.cast(Kind::Arc, by, p, u.yaw);
        c.path.push([p.0, 1.8, p.1, 0.]);
        c.y = 1.8;
        c.mark = m.mark;
        c.loose = true
    } else {
        let slab = knows(Move::Slam);
        let h = &r.tide.hammer;
        let list = front(g, r, &u, kind.blow.range + 0.5, if slab { h.cone } else { 0.7 });
        let Some(main) = list.iter().find(|q| q.id == m.mark).or(list.first()).copied() else { return };
        let power = g.swing(r, by);
        for q in list.into_iter().filter(|q| slab || q.id == main.id) {
            hurt(g, r, by, q, power * if q.id == main.id { 1. } else { h.side }, false);
            if slab {
                g.heave(r, q.i, u.yaw, h.push)
            }
        }
        let (p, y) = if slab { head(&u, d, 0) } else { (main.p, 1.) };
        g.s.splash(Drip::Burst, p, y, if slab { 1. } else { 0.75 }, u.yaw)
    }
}
/// The pincer's rush: all of it between the lock and the bite, and it stops at the prey's hide.
pub fn rush(g: &mut Sim, r: &Rules, m: &Performer, i: usize, t: f32) {
    let to = r.tide.beat(Move::Shear, 0);
    let from = r.tide.fighters.iter().map(|f| f.deed(Move::Shear)).find(|d| d.key == Move::Shear).unwrap().lock;
    if t < from || t >= to {
        return;
    }
    let mut u = g.s.units[i];
    let room = g.near.index_of(&m.mark).map_or(r.tide.shear.dash, |&j| {
        let q = &g.s.units[j];
        math::sqrt(q.pos.dist2(u.pos)) - r.units[q.k].body - 2.4
    });
    let by = room.clamp(0., r.tide.shear.dash / (to - from) * DT);
    if by > 0. {
        let yaw = u.yaw;
        g.slide_foe(&mut u, yaw, by);
        g.s.units[i] = u
    }
}
fn patient(g: &Sim, r: &Rules, seat: SeatId, p: P, reach: f32, but: &BTreeSet<u32>) -> Option<(usize, f32)> {
    let mut best: Option<(usize, f32)> = None;
    g.near.visit(p, reach, |i| {
        let u = &g.s.units[i];
        let share = u.hp / u.max;
        if u.alive()
            && share < 0.999
            && !u.asleep
            && g.s.teams.friendly(seat, u.seat)
            && u.pos.dist2(p) <= reach * reach
            && !but.contains(&u.id)
            && !crate::war::lord(u.k)
            && r.units[u.k].wild == crate::wild::Aspect::default()
            && best.is_none_or(|b| share < b.1)
        {
            best = Some((i, share))
        }
        true
    });
    best
}
pub fn heals(g: &mut Sim, r: &Rules, m: &mut Performer, f: &Fighter, i: usize) -> bool {
    let Some(d) = f.skills.iter().find(|d| d.key == Move::Mend) else { return false };
    if m.wait.get(&Move::Mend).is_some_and(|w| *w > g.s.step) || m.rest > g.s.step {
        return false;
    }
    let u = g.s.units[i];
    let Some((j, share)) = patient(g, r, u.seat, u.pos, d.range, &BTreeSet::new()) else { return false };
    if share > 0.85 {
        return false;
    }
    let (id, p) = (g.s.units[j].id, g.s.units[j].pos);
    g.commence(r, m, i, d, id, p);
    true
}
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
        return;
    }
    c.p = c.p.offset(c.v[0] * DT, c.v[2] * DT);
    c.y = (c.y + c.v[1] * DT).max(if c.kind == Kind::Pierce { 1.1 } else { 0.15 });
    if t * v > far {
        c.end = t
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
fn slam(g: &mut Sim, r: &Rules, by: Who, c: &mut Cast, t: f32) {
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
fn eddy(g: &mut Sim, r: &Rules, by: Who, c: &mut Cast, t: f32) {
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
fn walls(g: &mut Sim, r: &Rules, by: Who, c: &mut Cast, t: f32) {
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
fn spill(g: &mut Sim, r: &Rules, by: Who, c: &mut Cast, t: f32) {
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
fn backflow(g: &mut Sim, r: &Rules, by: Who, c: &mut Cast, t: f32) {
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
fn depths(g: &mut Sim, r: &Rules, by: Who, c: &mut Cast, t: f32) {
    let w = &r.tide.depths;
    let v = &r.tide.whale;
    let age = t - r.tide.beat(Move::Depths, 0);
    if age < 0. {
        return;
    }
    c.loose = true;
    let lane = |g: &Sim, c: &Cast, far: f32| {
        let mut list = g.foes_near(r, c.seat, c.p.along(c.yaw, 12.), 17.);
        list.retain(|q| {
            let (a, b) = local(c, q.p);
            a >= w.from - q.r && a <= far + q.r && b.abs() <= w.half + q.r
        });
        list
    };
    if age > 0.8 && age < v.lunge {
        for q in lane(g, c, w.to) {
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
        for q in lane(g, c, jaws) {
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
impl State {
    pub(super) fn sound(&mut self, r: &Rules, clip: &str, p: P) {
        if let Some(index) = r.tide.sounds.iter().position(|s| s == clip) {
            self.emit(crate::events::Event::Water { p, index })
        }
    }
}
