//! The sunken court selects targets and launches attacks from the weapon tip.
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
pub(super) fn local(c: &Cast, q: P) -> (f32, f32) {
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
pub(super) fn hurt(g: &mut Sim, r: &Rules, by: Who, q: Foe, power: f32, quiet: bool) {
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
pub(super) fn speed(r: &Rules, kind: Kind) -> f32 {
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
pub(super) fn patient(g: &Sim, r: &Rules, seat: SeatId, p: P, reach: f32, but: &BTreeSet<u32>) -> Option<(usize, f32)> {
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
impl State {
    pub(super) fn sound(&mut self, r: &Rules, clip: &str, p: P) {
        if let Some(index) = r.tide.sounds.iter().position(|s| s == clip) {
            self.emit(crate::events::Event::Water { p, index })
        }
    }
}
