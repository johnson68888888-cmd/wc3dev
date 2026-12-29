//! The rift crown matriarch: her tail, her bile, her breath, her way below the ground and her hunger.
use super::*;
use crate::war::Blow;

pub mod hunger {
    pub const FULL: u32 = 3;
    pub const LASTS: f32 = 8.;
    pub const BITE: f32 = 1.25;
    pub const LEECH: f32 = 0.25;
}
/// A closing mouth: how far ahead of her chest its fan begins.
const FROM: f32 = 3.;
const BITE: [f32; 2] = [8.4, 0.62];
pub mod sweep {
    pub const R: f32 = 9.;
    pub const DEAD: f32 = 0.6;
}
pub mod spit {
    pub const FAR: f32 = 21.;
    pub const NEAR: f32 = 9.;
    pub const FLIGHT: f32 = 0.72;
    pub const R: f32 = 2.5;
    pub const LASTS: f32 = 4.;
    pub const TICK: f32 = 0.25;
    pub const SPREAD: f32 = 4.2;
}
pub mod siphon {
    pub const REACH: f32 = 13.;
    pub const FAN: f32 = 0.52;
    pub const PULL: f32 = 2.1;
    pub const SNAP: f32 = 4.;
}
pub mod burrow {
    /// Second of the dive from which the way is fixed.
    pub const LOCK: f32 = 0.95;
    pub const UNDER: f32 = 0.5;
    pub const R: f32 = 3.4;
    pub const WIDE: f32 = 2.4;
    /// Metres she comes to rest beyond the hole.
    pub const LEAP: f32 = 12.79;
}
pub fn started(g: &Sim, act: Stunt, m: &mut Mind) {
    if act == Stunt::Frenzy {
        m.count = 0;
        m.until = g.s.step
    }
}
fn feed(g: &Sim, m: &mut Mind) {
    if m.until <= g.s.step {
        m.count = (m.count + 1).min(hunger::FULL)
    }
}
/// Drinks a share of what a wound cost while she rages.
fn leech(g: &Sim, q: &mut Turn, cost: f32) {
    if q.m.until > g.s.step {
        q.u.heal(cost * hunger::LEECH)
    }
}
/// To the side of her or behind, where the mouth does not reach.
fn behind(x: f32, z: f32, yaw: f32, p: &Prey) -> bool {
    let (dx, dz, _) = p.from(x, z);
    wrap(math::atan2(dx, dz) - yaw).abs() > sweep::DEAD
}
pub fn choose(g: &Sim, r: &Rules, q: &Sense) -> Option<Stunt> {
    let raging = q.m.until > g.s.step;
    if q.m.count >= hunger::FULL && !raging {
        return Some(Stunt::Frenzy);
    }
    let crowd = |reach: f32| worth(&g.prey(r, q.h, q.mx, q.mz, reach));
    if q.can(g, Stunt::Sweep) {
        let all = g.prey(r, q.h, q.x, q.z, sweep::R);
        if all.iter().filter(|p| behind(q.x, q.z, q.yaw, p)).map(Prey::worth).sum::<f32>() >= 2. {
            return Some(Stunt::Sweep);
        }
    }
    if q.off > 0.5 {
        return None;
    }
    if q.can(g, Stunt::Devour) && q.d > 9. && q.d < r.war.jaws.far && crowd(r.war.jaws.r) >= 4. {
        return Some(Stunt::Devour);
    }
    if q.can(g, Stunt::Dive) && q.d > 12. && q.d < 40. {
        return Some(Stunt::Dive);
    }
    if q.can(g, Stunt::Spit) && q.d > spit::NEAR && q.d < spit::FAR {
        return Some(Stunt::Spit);
    }
    if q.can(g, Stunt::Siphon) && q.d < siphon::REACH && crowd(5.) >= 3. {
        return Some(Stunt::Siphon);
    }
    (q.d < BITE[0] && q.off < BITE[1] * 0.6).then_some(if raging { Stunt::Maul } else { Stunt::Bite })
}
pub fn land(g: &mut Sim, q: &mut Turn, k: usize) {
    match q.act {
        Stunt::Bite | Stunt::Maul => bite(g, q),
        Stunt::Sweep => lash(g, q),
        Stunt::Spit => glob(g, q, k),
        Stunt::Siphon => gulp(g, q, k),
        Stunt::Dive => {
            let [x, _, z] = q.tip(0);
            q.m.gate = P(x, z);
            g.portend(Sign::Plunge, q.h, [x, 0., z], q.a.yaw, 1., &[]);
        }
        Stunt::Breach => erupt(g, q, k),
        Stunt::Frenzy => {
            q.m.until = g.s.step + ticks(hunger::LASTS);
            g.portend(Sign::Rage, q.h, [q.x(), 0., q.z()], q.a.yaw, 1., &[]);
        }
        _ => {}
    }
}
fn bite(g: &mut Sim, q: &mut Turn) {
    let [x, _, z] = q.spot([FROM, 0., 0.]);
    let caught = g.fanned(q.r, q.h, [x, z, q.a.yaw], BITE[0], BITE[1]);
    g.portend(Sign::Chomp, q.h, q.tip(0), q.a.yaw, if caught.is_empty() { 0.6 } else { 1. }, &[]);
    let share = if q.m.until > g.s.step { hunger::BITE } else { 1. };
    for p in &caught {
        let cost = g.maul(q.r, q.h, p, None, Blow { crack: 6., ..Blow::damage(share) });
        leech(g, q, cost)
    }
    if caught.iter().any(|p| p.kind != Breed::Wall) {
        feed(g, q.m)
    }
}
fn lash(g: &mut Sim, q: &mut Turn) {
    let (x, z, yaw) = (q.x(), q.z(), q.a.yaw);
    g.portend(Sign::Lash, q.h, [x, 0., z], yaw, sweep::R, &[]);
    for p in g.prey(q.r, q.h, x, z, sweep::R) {
        if behind(x, z, yaw, &p) {
            let (dx, dz, _) = p.from(x, z);
            let blow = Blow { shove: 3.2, lift: 1.8, hold: 0.35, ..Blow::damage(0.9) };
            let cost = g.maul(q.r, q.h, &p, Some((dx, dz)), blow);
            leech(g, q, cost)
        }
    }
}
/// One of three globs, thrown at where the crowd is and to its sides; each leaves a pool that eats.
fn glob(g: &mut Sim, q: &mut Turn, k: usize) {
    let from = q.tip(k);
    let side = (k as f32 - 1.) * spit::SPREAD;
    let (dx, dz) = math::sin_cos(q.a.yaw);
    let stray = |j| (crate::deeds::show::dice(g.s.doom.serial as i32, j) - 0.5) * 1.4;
    let (ax, az) = q.aim();
    let (x, z) = (ax + dz * side + stray(1), az - dx * side + stray(2));
    g.portend(Sign::Glob, q.h, from, q.a.yaw, spit::FLIGHT, &[x, 0., z]);
    g.owe(q.h, spit::FLIGHT, Fate::Splash, &[x, z], false)
}
pub fn befall(g: &mut Sim, r: &Rules, d: &Due) {
    let (x, z) = (d.a[0], d.a[1]);
    let first = d.deed == Fate::Splash;
    if first {
        g.portend(Sign::Pool, d.h, [x, 0., z], 0., spit::R, &[]);
        for n in 1..(spit::LASTS / spit::TICK) as i32 {
            g.owe(d.h, n as f32 * spit::TICK, Fate::Simmer, &[x, z], false)
        }
    }
    for p in g.prey(r, d.h, x, z, spit::R) {
        if first || p.kind != Breed::Wall {
            g.maul(r, d.h, &p, None, Blow::damage(if first { 0.55 } else { 0.09 }));
        }
    }
}
fn breath(g: &Sim, q: &Turn) -> Vec<Prey> {
    let [x, _, z] = q.spot([FROM, 0., 0.]);
    g.fanned(q.r, q.h, [x, z, q.a.yaw], siphon::REACH, siphon::FAN)
}
/// Six gulps of her breath, and the bite that ends it.
fn gulp(g: &mut Sim, q: &mut Turn, k: usize) {
    if k < 6 {
        for p in breath(g, q) {
            g.maul(q.r, q.h, &p, None, Blow::damage(0.14));
        }
        return;
    }
    let [x, _, z] = q.spot([8., 0., 0.]);
    g.portend(Sign::Chomp, q.h, [x, 3., z], q.a.yaw, 1.15, &[]);
    for p in g.prey(q.r, q.h, x, z, siphon::SNAP) {
        g.maul(q.r, q.h, &p, None, Blow { swallow: true, ..Blow::damage(1.3) });
        if p.kind != Breed::Wall {
            feed(g, q.m)
        }
    }
    let lost = q.u.max - q.u.hp;
    // In a match a wound this deep would close at once.
    q.u.heal(lost.min(q.u.max * 0.2) * 0.15)
}
/// Out of the ground under whoever she went for; she comes to rest a body's length beyond.
pub fn rise(q: &mut Turn) {
    let (ax, az) = q.aim();
    let (dx, dz) = (ax - q.m.gate.0, az - q.m.gate.1);
    if math::hypot(dx, dz) > 1. {
        q.a.yaw = math::atan2(dx, dz);
        q.a.old_yaw = q.a.yaw
    }
    let (s, c) = math::sin_cos(q.a.yaw);
    q.go_to(ax + s * burrow::LEAP, az + c * burrow::LEAP);
    q.u.prev = q.u.pos;
    q.a.prev = q.u.pos
}
fn erupt(g: &mut Sim, q: &mut Turn, k: usize) {
    let (s, c) = math::sin_cos(q.a.yaw);
    if k == 0 {
        let (x, z) = q.aim();
        g.portend(Sign::Breach, q.h, [x, 0., z], q.a.yaw, burrow::R, &[]);
        for p in g.prey(q.r, q.h, x, z, burrow::R) {
            let (dx, dz, d) = p.from(x, z);
            let blow = Blow { shove: 3.4, lift: 7.5 - 0.7 * d, hold: 0.5, ..Blow::damage(1.25) };
            g.maul(q.r, q.h, &p, Some((dx, dz)), blow);
        }
        return;
    }
    // The front of her comes down like a felled tower.
    let (x, z) = (q.x(), q.z());
    g.portend(Sign::Fall, q.h, [x, 0., z], q.a.yaw, burrow::WIDE, &[]);
    for p in g.prey(q.r, q.h, x, z, 9.) {
        let along = (p.x - x) * s + (p.z - z) * c;
        let off = (p.x - x) * c - (p.z - z) * s;
        if along.abs() <= 8. && off.abs() <= burrow::WIDE + p.r {
            let side = if off < 0. { -1. } else { 1. };
            let blow = Blow { shove: 2.4, lift: 1.5, ..Blow::damage(0.8) };
            g.maul(q.r, q.h, &p, Some((c * side, -s * side)), blow);
        }
    }
}
/// What goes on between the blows: the pull of her breath, and the furrow of her way below.
pub fn during(g: &mut Sim, q: &mut Turn) {
    match q.act {
        Stunt::Siphon => {
            if q.passed(0.7) {
                g.portend(Sign::Draught, q.h, [q.x(), 0., q.z()], q.a.yaw, siphon::REACH, &[]).bound = true
            }
            if (0.8..=2.86).contains(&q.t) {
                let [x, _, z] = q.spot([7.6, 0., 0.]);
                for p in breath(g, q) {
                    g.drag(q.h, &p, x, z, siphon::PULL)
                }
            }
        }
        Stunt::Dive => {
            if q.t < burrow::LOCK {
                // She goes for the thick of them.
                g.pivot_by(q.f, q.a, 0.8);
                let (x, z) = q.aim();
                let (x, z) = g.thick(q.r, q.h, x, z);
                q.a.target = P(x * q.h.k, z * q.h.k)
            }
            if q.passed(burrow::LOCK) {
                let gate = q.m.gate;
                let (x, z) = q.aim();
                let far = q.f.clips[q.a.clip].seconds - burrow::LOCK + burrow::UNDER + 0.34;
                g.portend(Sign::Ridge, q.h, [gate.0, 0., gate.1], q.a.yaw, far, &[x, z]);
            }
        }
        _ => {}
    }
}
