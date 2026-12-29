//! What flies: rockets and the great missile cut from the towers' own models, and brass.
use super::super::super::super::sky::{Climb, Flight, Shot};
use super::*;

const ROCKET: usize = 0;
const MISSILE: usize = 1;
pub const BRASS: usize = 2;
const ROOM: [usize; 3] = [48, 3, 110];
const FLAME: Hue = [1.7, 0.55, 0.12];
const MOTOR: Hue = [0.2, 0.7, 2.];
const SMOKE: Hue = [0.3, 0.29, 0.28];

/// One of the fleet, nose along `way`, `long` and `wide` times its size, rolled by `spin`.
pub fn put(s: &mut Storm, k: usize, p: P3, way: P3, [long, wide]: [f32; 2], spin: f32) {
    if s.yard.fleet[k].len() >= ROOM[k] || long <= 0.01 {
        return;
    }
    let side = unit(cross(way, if way[1].abs() > 0.95 { [1., 0., 0.] } else { [0., 1., 0.] }));
    let up = cross(side, way);
    let (d, c) = spin.sin_cos();
    let y = add(mul(up, c), mul(side, d));
    let z = cross(way, y);
    s.yard.fleet[k].push(super::super::super::ink::place(
        p,
        mul(way, long),
        mul(y, wide),
        mul(z, wide),
        [1.4, 0., 0., 0.],
    ))
}
pub fn fly(s: &mut Storm, q: &Shot, climb: &Climb, lag: f32) {
    if q.kind == Flight::Sting {
        return blows::round(s, q, lag);
    }
    // Where it was a moment before its step.
    let v = q.v;
    let p = less(q.p, mul(less(q.p, q.was), lag / DT));
    let p = [p[0], p[1] + s.floor(p[0], p[2]), p[2]];
    let back = |d: f32| less(p, mul(v, d));
    let seed = q.seed;
    match q.kind {
        Flight::Rocket | Flight::Rain => {
            let big = if q.kind == Flight::Rocket { 1.25 } else { 0.85 };
            put(s, ROCKET, p, v, [big * 1.9, big], q.t * 9.);
            s.jet(back(0.4 * big), mul(v, -1.), [2. * big, 0.62 * big], FLAME, seed, 0.);
            s.glow(back(0.5), 2. * big, FLAME, 0.5);
            // Smoke hangs where the motor passed.
            for k in 1..=9 {
                let a = k as f32 * 0.045;
                if a > q.t - lag {
                    break;
                }
                s.puff(back(a * 17.), big * (0.45 + a * 1.9), seed + k * 3, 0.2 + a * 1.5, SMOKE)
            }
        }
        Flight::Shell => {
            put(s, BRASS, p, v, [0.95, 1.8], 0.);
            s.beam(back(2.6), p, 0.42, FLAME, seed as f32, 0.25)
        }
        Flight::Sabot => {
            put(s, BRASS, p, v, [2.1, 1.5], 0.);
            s.beam(back(6.), p, 0.7, MOTOR, seed as f32, 0.1);
            s.scorch([p[0], p[2]], 0.9, [0.7, 1., 0.35], 1.)
        }
        _ => missile(s, q, climb, lag, p),
    }
}
fn missile(s: &mut Storm, q: &Shot, climb: &Climb, lag: f32, p: P3) {
    let v = q.v;
    let back = |d: f32| less(p, mul(v, d));
    let seed = q.seed;
    put(s, MISSILE, p, v, [1., 1.], q.t * 0.7);
    let tail = back(2.4);
    let dive = q.t > climb.lift + climb.over;
    // The motor cuts back as it goes over the top and burns full for the dive.
    let push = if q.t < climb.lift {
        1.
    } else if dive {
        1.35
    } else {
        0.55
    };
    s.jet(tail, mul(v, -1.), [7.5 * push, 2.1], FLAME, seed, 0.);
    s.jet(tail, mul(v, -1.), [4.2 * push, 1.1], MOTOR, seed + 5, 0.);
    s.glow(tail, 7. * push, FLAME, 0.8);
    if dive {
        s.glow(back(-2.), 4.4, MOTOR, 0.7)
    }
    for k in 1..=((q.t - lag) / 0.045).clamp(0., 16.) as i32 {
        let a = k as f32 * 0.06;
        s.smoke(back(2.4 + a * 26.), 1.7 + a * 3.4, seed + k * 5, 0.12 + a * 0.8)
    }
}
