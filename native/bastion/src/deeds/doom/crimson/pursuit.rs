//! Bats, puppets and the waltz during a cast and after it.
use super::*;
pub fn during(g: &mut Sim, q: &mut Turn) {
    match q.act {
        Stunt::Rip if q.t > 0.14 && q.t < 0.34 => {
            let (x, z) = q.aim();
            let gap = math::hypot(x - q.x(), z - q.z()) - rip::LEAVES;
            let (x, z) = q.ahead_by(gap.clamp(0., rip::RUNS / 0.2 * DT));
            if g.field.free(P(x * q.h.k, z * q.h.k)) {
                q.go_to(x, z)
            }
        }
        Stunt::Lance => g.go_for(q, 0.82),
        Stunt::Swarm => {
            g.go_for(q, 0.28);
            flow(g, q)
        }
        Stunt::Puppets => {
            g.go_for(q, 0.3);
            sip(g, q)
        }
        Stunt::Banquet => still(g, q),
        _ => {}
    }
}
/// Where the swarm is, and who is under it: each of them once.
fn flow(g: &mut Sim, q: &mut Turn) {
    use swarm::*;
    if q.t < FROM || q.m.picks.is_empty() {
        return;
    }
    let to = (q.m.picks[0], q.m.picks[1]);
    let (gx, gz) = (q.m.gate.0 / q.h.k, q.m.gate.1 / q.h.k);
    let long = math::hypot(to.0 - gx, to.1 - gz);
    let along = |t: f32| ((t - FROM) / (TO - FROM - 0.1)).clamp(0., 1.);
    let (a, b) = (along(q.was), along(q.t));
    if b <= a {
        return;
    }
    eclipse::cross(q, to, b);
    let yaw = q.a.yaw;
    let mut list = g.prey(q.r, q.h, q.x(), q.z(), HALF + 3.);
    let (s, c) = math::sin_cos(yaw);
    list.retain(|p| {
        let (dx, dz) = (p.x - gx, p.z - gz);
        let far = dx * s + dz * c;
        far > a * long && far <= b * long && (dx * c - dz * s).abs() <= HALF + p.r
    });
    for p in list {
        let lost = g.bleed(q.r, q.h, &p, None, Blow { hold: 0.35, ..Blow::damage(SHARE) });
        if p.kind != Breed::Wall {
            q.u.heal(lost * HEALS)
        }
    }
}
/// She drinks of those on her threads and draws them together.
fn sip(g: &mut Sim, q: &mut Turn) {
    use puppets::*;
    let bites = q.f.clips[q.a.clip].hits[0];
    if q.t < bites || q.m.picks.is_empty() {
        return;
    }
    let hangs = DRAWS[1] - bites;
    for i in 0..SIPS {
        if !q.passed(bites + 0.1 + i as f32 * hangs / SIPS as f32) {
            continue;
        }
        for p in g.held(q.r, q) {
            // A hero shakes it off after the first.
            let hold = if p.kind != Breed::Hero || i == 0 { 0.35 } else { 0. };
            let lost = g.maul(q.r, q.h, &p, None, Blow { hold, ..Blow::damage(SHARE) });
            q.u.heal(lost * HEALS)
        }
    }
    if q.t > DRAWS[0] && q.t < DRAWS[1] {
        let (x, z) = q.ahead_by(HEAP);
        for p in g.held(q.r, q) {
            g.drag(q.h, &p, x, z, 22. * (q.t - DRAWS[0]))
        }
    }
}
/// Time stands from `STOPS` to `RUNS`: whom it holds, her dance and her cuts.
fn still(g: &mut Sim, q: &mut Turn) {
    use waltz::*;
    g.go_for(q, 0.38);
    if q.t < DANCES && q.t >= 0.38 {
        Sim::lean(q.f, q.a, 1.)
    }
    if q.t >= STOPS && q.t < RUNS {
        let begins = q.was < STOPS;
        if begins {
            let (x, z) = q.aim();
            q.m.picks = names(&g.prey(q.r, q.h, x, z, R))
        }
        // Held from step to step: if she falls, so does this.
        let list = g.held(q.r, q);
        for p in &list {
            if begins || p.kind != Breed::Hero {
                g.maul(q.r, q.h, p, None, Blow { hold: if begins { 0.35 } else { 0.12 }, ..Blow::default() });
            }
        }
        for at in STRIKES {
            if q.passed(SNAP + at) {
                for p in g.held(q.r, q) {
                    g.slit(q.r, q.h, &p)
                }
            }
        }
    }
    if q.t >= DANCES && q.was < ENDS {
        let (x, z, yaw) = q.hall().dance(q.t);
        q.go_to(x, z);
        q.a.yaw = yaw;
        if q.t >= ENDS && !g.field.free(q.u.pos) {
            // The last step ends on open ground, on the line she left by.
            let (gx, gz) = q.aim();
            let at = |u: f32| P((gx + (x - gx) * u) * q.h.k, (gz + (z - gz) * u) * q.h.k);
            if let Some(u) = (0..=20).map(|i| 1. - i as f32 / 20.).find(|u| g.field.free(at(*u))) {
                q.u.pos = at(u)
            } else {
                q.u.pos = q.m.gate
            }
        }
    }
}
pub fn befall(g: &mut Sim, r: &Rules, d: &Due) {
    let (x, z) = (d.a[0], d.a[1]);
    match d.deed {
        Fate::Erupts => {
            for p in g.ahead(r, d.h, [x, z, d.a[2]], [0., rip::LONG], rip::HALF) {
                g.bleed(r, d.h, &p, None, Blow { lift: 2., ..Blow::damage(rip::ERUPTS) });
            }
        }
        Fate::Pierces => {
            for p in g.ahead(r, d.h, [x, z, d.a[2]], [3., d.a[3] + 3.], lance::HALF) {
                let (dx, dz, _) = p.from(x, z);
                g.bleed(r, d.h, &p, Some((dx, dz)), Blow { shove: 2.5, ..Blow::damage(lance::SHARE) });
            }
        }
        _ => {
            for p in g.prey(r, d.h, x, z, lance::R) {
                g.bleed(r, d.h, &p, None, Blow { lift: 2.5, hold: 0.6, ..Blow::damage(lance::FOREST) });
            }
        }
    }
}
