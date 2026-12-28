//! The runaway god: a punch, a claw and both fists, three spikes and the sinews between them, three passes across the
//! field, his plates blown off and called home. Steel begins every move and bone takes it over. His ribs close a notch
//! with each, and with a full grip both waves of the next one come at once.
use super::*;
use crate::war::Blow;
use std::f32::consts::PI;

pub mod grip {
    pub const FULL: u32 = 3;
    pub const QUICK: f32 = 3.4;
    pub const RUSH: f32 = 1.45;
}
pub const REACH: f32 = 10.;
pub mod spikes {
    pub const NEAR: f32 = 11.;
    pub const FAR: f32 = 25.;
    pub const R: f32 = 6.6;
    pub const BITE: f32 = 2.6;
    pub const FLIGHT: f32 = 0.13;
}
pub mod ram {
    /// Seconds of the clip each pass lasts, and how far off the straight way it goes.
    pub const PASSES: [[f32; 2]; 3] = [[0.5, 0.84], [1.14, 1.4], [1.62, 1.9]];
    pub const ASKEW: [f32; 3] = [0., 0.16, -0.24];
    pub const PAST: f32 = 9.;
    pub const LEAST: f32 = 14.;
    pub const MOST: f32 = 30.;
    pub const HALF: f32 = 4.;
    pub const SHARES: [f32; 3] = [0.8, 0.7, 1.];
    pub const SWING: f32 = 7.5;
}
pub mod plates {
    pub const R: f32 = 11.5;
    /// They start back this long before the second blow.
    pub const RECALL: f32 = 0.2;
}
/// Which pass of the ram runs at second `t`.
pub fn pass_at(t: f32) -> Option<usize> {
    ram::PASSES.iter().position(|[a, b]| t >= *a && t < *b)
}
pub fn started(act: Stunt, m: &mut Mind) {
    if matches!(act, Stunt::Beats | Stunt::Fury | Stunt::Spikes | Stunt::Ram | Stunt::Overload) {
        let great = act == Stunt::Beats;
        m.both = m.count >= grip::FULL && !great && act != Stunt::Fury;
        m.count = if m.both || great { 0 } else { (m.count + 1).min(grip::FULL) }
    }
}
/// How many times faster the clip runs at second `t`.
pub fn rate(act: Stunt, both: bool, hits: &[f32], t: f32) -> f32 {
    match act {
        _ if !both => 1.,
        Stunt::Ram if t > 0.46 && t < 1.94 => grip::RUSH,
        Stunt::Spikes | Stunt::Overload if t > hits[0] + 0.05 && t < hits[1] - 0.02 => grip::QUICK,
        _ => 1.,
    }
}
/// Seconds from the first wave of the running move to its second.
fn gap(q: &Turn) -> f32 {
    let hits = &q.f.clips[q.a.clip].hits;
    let far = hits[1] - hits[0];
    if q.m.both { 0.07 + (far - 0.07) / grip::QUICK } else { far }
}
pub fn choose(g: &Sim, r: &Rules, q: &Sense) -> Option<Stunt> {
    if q.can(g, Stunt::Overload) && weigh(&g.prey(r, q.h, q.x, q.z, plates::R * 0.8)) >= 4. {
        return Some(Stunt::Overload);
    }
    if q.off > 0.4 {
        return None;
    }
    let crowd = weigh(&g.prey(r, q.h, q.mx, q.mz, 9.));
    if q.can(g, Stunt::Beats) && q.d > 6. && q.d < 35. && crowd >= 5. {
        return Some(Stunt::Beats);
    }
    let worth = crowd >= 3. || q.m.count >= grip::FULL;
    if q.can(g, Stunt::Spikes) && q.d > spikes::NEAR * 0.7 && q.d < spikes::FAR && worth {
        return Some(Stunt::Spikes);
    }
    if q.can(g, Stunt::Ram) && q.d > 9. && q.d < ram::MOST {
        return Some(Stunt::Ram);
    }
    (q.d < REACH).then_some(Stunt::Fury)
}
fn lane(g: &Sim, q: &Turn, from: f32, to: f32, half: f32) -> Vec<Prey> {
    let mut out = g.prey(q.r, q.h, q.x(), q.z(), to + 2.);
    out.retain(|p| p.in_strip(q.x(), q.z(), q.a.yaw, from, to, half));
    out
}
pub fn land(g: &mut Sim, q: &mut Turn, k: usize) {
    match q.act {
        Stunt::Fury => fury(g, q, k),
        Stunt::Spikes => nail(g, q, k),
        Stunt::Overload => shed(g, q, k),
        _ => {}
    }
}
fn fury(g: &mut Sim, q: &mut Turn, k: usize) {
    let [x, y, z] = q.tip(k);
    let yaw = q.a.yaw;
    match k {
        0 => {
            g.portend(Sign::Jab, q.h, [x, y, z], yaw, 1., &[]);
            let blow = Blow { shove: 3.2, lift: 0.8, ..Blow::damage(0.7) };
            for p in lane(g, q, 2.5, 15., 2.7) {
                g.maul(q.r, q.h, &p, Some(math::sin_cos(yaw)), blow);
            }
        }
        1 => {
            g.portend(Sign::Upheave, q.h, [q.x(), 0., q.z()], yaw, 1., &[]);
            for p in lane(g, q, 2., 13., 2.6) {
                g.maul(q.r, q.h, &p, None, Blow { lift: 3., ..Blow::damage(0.8) });
            }
        }
        _ => {
            g.portend(Sign::Hammer, q.h, [x, 0., z], yaw, 1., &[]);
            for p in g.prey(q.r, q.h, x, z, 6.) {
                let (dx, dz, _) = p.from(x, z);
                let blow = Blow { shove: 1.6, lift: 2., ..Blow::damage(1.1) };
                g.maul(q.r, q.h, &p, Some((dx, dz)), blow);
            }
        }
    }
}
/// Where the spikes stand round (x, z).
pub fn spots(x: f32, z: f32, yaw: f32) -> [(f32, f32); 3] {
    std::array::from_fn(|i| {
        let (s, c) = math::sin_cos(yaw + PI + i as f32 * PI * 2. / 3.);
        (x + s * spikes::R, z + c * spikes::R)
    })
}
fn nail(g: &mut Sim, q: &mut Turn, k: usize) {
    let (x, z) = q.aim();
    let yaw = q.a.yaw;
    if k > 0 {
        g.portend(Sign::Noose, q.h, [x, 0., z], yaw, 1., &[]);
        for p in g.prey(q.r, q.h, x, z, spikes::R * 0.94) {
            g.drag(q.h, &p, x, z, 2.5 / DT);
            g.maul(q.r, q.h, &p, None, Blow { lift: 3.4, ..Blow::damage(1.5) });
        }
        return;
    }
    let [fx, fy, fz] = q.tip(0);
    g.portend(Sign::Spikes, q.h, [x, 0., z], yaw, 1., &[fx, fy, fz, gap(q)]).bound = true;
    for (i, (px, pz)) in spots(x, z, yaw).into_iter().enumerate() {
        let last = if i == 2 { 1. } else { 0. };
        g.owe(q.h, spikes::FLIGHT + i as f32 * 0.035, Fate::Nail, &[px, pz, last, x, z], true)
    }
}
fn shed(g: &mut Sim, q: &mut Turn, k: usize) {
    let (x, z) = (q.x(), q.z());
    if k == 0 {
        g.portend(Sign::Blowoff, q.h, [x, 0., z], q.a.yaw, plates::R, &[gap(q)]).bound = true
    } else {
        g.portend(Sign::Homing, q.h, [x, 0., z], q.a.yaw, 1., &[]);
    }
    for p in g.prey(q.r, q.h, x, z, plates::R) {
        let (dx, dz, _) = p.from(x, z);
        if k > 0 {
            g.drag(q.h, &p, x, z, 2. / DT);
            g.maul(q.r, q.h, &p, None, Blow { lift: 1., ..Blow::damage(1.) });
        } else {
            let blow = Blow { shove: 3., lift: 1.6, ..Blow::damage(0.8) };
            g.maul(q.r, q.h, &p, Some((dx, dz)), blow);
        }
    }
}
/// A spike lands. With the last of them the sinews shut in whoever stands between them.
pub fn befall(g: &mut Sim, r: &Rules, d: &Due) {
    for p in g.prey(r, d.h, d.a[0], d.a[1], spikes::BITE) {
        g.maul(r, d.h, &p, None, Blow::damage(0.5));
    }
    if d.a[2] > 0. {
        for p in g.prey(r, d.h, d.a[3], d.a[4], spikes::R) {
            g.maul(r, d.h, &p, None, Blow { hold: 0.9, ..Blow::damage(0.) });
        }
    }
}
pub fn during(g: &mut Sim, q: &mut Turn) {
    let first = match q.act {
        Stunt::Spikes => q.f.clips[q.a.clip].hits[0],
        Stunt::Ram => ram::PASSES[0][0],
        _ => return,
    };
    if q.t < first - 0.04 {
        // They go for the thick of the crowd.
        let (x, z) = q.aim();
        let (x, z) = g.thick(q.r, q.h, x, z);
        q.a.target = P(x * q.h.k, z * q.h.k);
        Sim::lean(q.f, q.a, 1.2)
    }
    match q.act {
        Stunt::Spikes if q.was < first && q.t >= first => {
            let (x, z) = q.aim();
            let d = math::hypot(x - q.x(), z - q.z()).clamp(spikes::NEAR, spikes::FAR);
            let [x, _, z] = q.spot([d, 0., 0.]);
            q.a.target = P(x * q.h.k, z * q.h.k)
        }
        Stunt::Ram => charge(g, q),
        _ => {}
    }
}
/// Between two passes he comes round his claw, and past the way he came.
fn charge(g: &mut Sim, q: &mut Turn) {
    for (k, [a, b]) in ram::PASSES.into_iter().enumerate() {
        if q.passed(a) {
            dash(g, q, k)
        }
        let spans = q.t.min(b) - q.was.max(a);
        if spans > 0. {
            on(g, q, k, q.m.picks[0] * spans / (b - a))
        }
        if q.passed(b) {
            swing(g, q)
        }
        if let Some([next, _]) = ram::PASSES.get(k + 1)
            && q.t > b
            && q.t < *next
        {
            q.a.yaw += PI * 0.94 * (q.t - q.was.max(b)) / (next - b)
        }
    }
}
/// Turns him for pass `k` and measures how far it goes.
fn dash(g: &mut Sim, q: &mut Turn, k: usize) {
    let (x, z) = q.aim();
    let (x, z) = g.thick(q.r, q.h, x, z);
    q.a.target = P(x * q.h.k, z * q.h.k);
    let (dx, dz) = (x - q.x(), z - q.z());
    q.a.yaw = math::atan2(dx, dz) + ram::ASKEW[k];
    let run = (math::hypot(dx, dz) + ram::PAST).clamp(ram::LEAST, ram::MOST);
    q.m.picks = vec![run];
    let [a, b] = ram::PASSES[k];
    let over = (b - a) / if q.m.both { grip::RUSH } else { 1. };
    g.portend(Sign::Dash, q.h, [q.x(), 0., q.z()], q.a.yaw, k as f32 + 1., &[run, over]).bound = true
}
/// `step` metres of pass `k`. Each body is met once.
fn on(g: &mut Sim, q: &mut Turn, k: usize, step: f32) {
    let (s, c) = math::sin_cos(q.a.yaw);
    q.go_to(q.x() + s * step, q.z() + c * step);
    let (x, z) = (q.x(), q.z());
    for p in g.prey(q.r, q.h, x, z, step + ram::HALF + 3.) {
        let met = q.m.picks[1..].contains(&(p.id as f32));
        if met || !p.in_strip(x, z, q.a.yaw, -step - 1.5, 2.5, ram::HALF) {
            continue;
        }
        q.m.picks.push(p.id as f32);
        let side = if (p.x - x) * c - (p.z - z) * s > 0. { 1. } else { -1. };
        let way = (s * 0.5 + c * side, c * 0.5 - s * side);
        let blow = Blow { shove: 3., lift: 2.6, ..Blow::damage(ram::SHARES[k]) };
        g.maul(q.r, q.h, &p, Some(way), blow);
    }
}
fn swing(g: &mut Sim, q: &mut Turn) {
    let [x, _, z] = q.spot([1., 0., -4.4]);
    g.portend(Sign::Dig, q.h, [x, 0., z], q.a.yaw, 1., &[]);
    let (x, z) = (q.x(), q.z());
    for p in g.prey(q.r, q.h, x, z, ram::SWING) {
        let (dx, dz, _) = p.from(x, z);
        g.maul(q.r, q.h, &p, Some((dx, dz)), Blow { shove: 1.6, ..Blow::damage(0.35) });
    }
}
