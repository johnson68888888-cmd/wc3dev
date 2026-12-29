//! Black glass breaks into a fan, flies out and shatters.
use super::*;
use crate::deeds::show::forms::Axis;

/// Seconds after the lair opens: the crystal bursts, the fan snaps shut, its first blade leaves it, his sweep.
const FAN: [f32; 4] = [1.7, 2.35, 4.12, 5.55];
pub(super) fn crystal(s: &mut Storm, o: &Mark, a: f32) {
    let (x, z) = o.from(-2.9, 0., 0.);
    let ground = s.floor(o.p[0], o.p[2]);
    let mid = [x, ground + 15. + 8.1, z];
    s.thud(x, z, a, 0.9, 0.06);
    s.thud(x, z, a, FAN[0], 0.13);
    s.thud(x, z, a, FAN[1], 0.08);
    s.thud(x, z, a, FAN[3], 0.1);
    let burst = a - FAN[0];
    if burst <= 0. {
        let made = glide(a / 0.9);
        let strain = (a / FAN[0]).powi(2);
        // Splinters of the night wind in from all round and set.
        for i in 0..90 {
            let u = (a * (0.75 + 0.4 * dice(i, 2)) + dice(i, 3)).fract();
            let at = |k: f32| {
                let r = 1.2 + (15. + 11. * dice(i, 4)) * (1. - k).powf(1.6);
                let (dx, dz) = turned(dice(i, 5) * TAU + k * (4. + 3. * strain), r);
                [x + dx, mid[1] + (dice(i, 6) - 0.5) * (26. * (1. - k) + 9.), z + dz]
            };
            let (p, q) = (at(u), at(u + 0.02));
            let long = (0.9 + 2.2 * dice(i, 7).powi(2)) * sat(u * 8.) * sat((1. - u) * 9.);
            s.glass(Stone::Shard, p, Axis(less(q, p), i as f32, long * 1.4, long * 0.9), 0.3 + 1.8 * u * u)
        }
        let shiver = 0.05 * strain * (a * 71.).sin();
        for i in 0..9 {
            let f = i as f32;
            let (dx, dz) = turned(f * 2.4, if i == 0 { 0. } else { 1.7 + 0.5 * dice(i, 1) });
            let long = made * if i == 0 { 19.4 } else { 8. + 6. * dice(i, 2) };
            let foot = [x + dx + shiver, mid[1] - long * 0.5 + 2. * (dice(i, 3) - 0.5), z + dz];
            let way = [dx * 0.05, 1., dz * 0.05];
            s.glass(Stone::Crag, foot, Axis(way, f * 1.3, long, long * 0.5), 0.25 + 2.4 * strain)
        }
        let through = a - 0.9;
        if through > 0. {
            let w = Wreck { n: 22, speed: 16., size: 1.7, up: 0.5, yaw: Some(o.yaw), heat: 1.8, ..Wreck::default() };
            s.splinters(add(mid, [o.yaw.sin() * 3., 0., o.yaw.cos() * 3.]), through, w, 61)
        }
        return;
    }
    for i in 0..9 {
        let w =
            Wreck { n: 7, speed: 21., size: 4.2 - 0.35 * (i as f32 - 4.).abs(), up: 0.5, heat: 3., ..Wreck::default() };
        s.splinters([x, mid[1] - 7. + 1.75 * i as f32, z], burst, w, i * 131)
    }
    if a < FAN[3] + 3. {
        (0..52).for_each(|i| blade(s, o, i, a, mid))
    }
}
struct Blade {
    slot: P3,
    way: P3,
    long: f32,
    order: f32,
}
/// Blade `i` of the fan the crystal becomes: flung out, caught, snapped into its place behind him, sent down along his
/// road, and broken at one sweep of his sword.
fn blade(s: &mut Storm, o: &Mark, i: i32, a: f32, from: P3) {
    let [_, _, looses, sweeps] = FAN;
    let (sn, cs) = o.yaw.sin_cos();
    let tier = (i % 2) as f32;
    let side = if i % 4 < 2 { 1. } else { -1. };
    let pair = (i >> 2) as f32;
    let turn = side * (0.1 + (pair + tier * 0.5) / 13. * 2.05);
    let long = 9.5 + 3.5 * tier - 2.6 * pair / 13.;
    let far = 8.5 + 5. * tier + long * 0.3;
    let (out, high) = turn.sin_cos();
    let way = [-cs * out - sn * 0.18, high, sn * out - cs * 0.18];
    let slot = add(from, mul(way, far));
    let order = pair + tier * 0.5;
    let leaves = looses + order * 0.055;
    let blade = Blade { slot, way, long, order };
    if a < leaves {
        return blade.gather(s, i, a, from);
    }
    let (mx, mz) = o.from(24. + order * 2.35, side * (6.6 + 4.6 * tier + 0.8 * dice(i, 1)), 0.);
    let mark = [mx, s.floor(mx, mz), mz];
    let stands = [-cs * side * 0.2 - sn * 0.12, 1., sn * side * 0.2 - cs * 0.12];
    let breaks = a - sweeps - order * 0.02;
    if breaks > 0. {
        for k in 0..2 {
            let p = add(mark, mul(stands, long * (0.2 + 0.35 * k as f32)));
            let w = Wreck { n: 5, speed: 13., size: 3.4, up: 0.6, yaw: Some(o.yaw), heat: 3., ..Wreck::default() };
            s.splinters(p, breaks, w, i * 61 + k * 400)
        }
        return;
    }
    blade.strike(s, i, a, leaves, mark, stands)
}
impl Blade {
    fn strike(self, s: &mut Storm, i: i32, a: f32, leaves: f32, mark: P3, stands: P3) {
        let Self { slot, way, long, .. } = self;
        let f = i as f32;
        let sweeps = FAN[3];
        const FLIGHT: f32 = 0.3;
        let t = a - leaves;
        let end = add(mark, mul(stands, long * 0.3));
        let hit = t - FLIGHT;
        if hit < 0. {
            let u = t / FLIGHT;
            let start = add(slot, mul(way, 2.2 * (1. - u)));
            let down = unit(less(end, start));
            let p = part(start, end, u.powf(1.8));
            return s.glass(
                Stone::Shard,
                p,
                Axis(part(way, down, sat(u * 4.)), f, long * (1. + 0.25 * u), long * 0.45),
                1. + 2. * u,
            );
        }
        let quiver = 0.1 * (-hit * 7.).exp() * (hit * 75.).sin();
        let strain = sat((a - sweeps + 0.2) / 0.2);
        let way = [-stands[0] + quiver, -1., -stands[2] + quiver];
        s.glass(Stone::Shard, end, Axis(way, f, long, long * 0.5), 0.4 + 2.6 * (-hit * 4.).exp() + 2. * strain);
        if hit < 1.2 {
            s.stirred(mark[0], mark[2], hit, 1.9, 4, i * 31)
        }
    }
    fn gather(self, s: &mut Storm, i: i32, a: f32, from: P3) {
        let Self { slot, way, long, order } = self;
        let [bursts, sets, looses, _] = FAN;
        let f = i as f32;
        let t = a - bursts;
        let flung = spent(t * 6.);
        let snap = sat((a - sets + 0.16 - 0.012 * order) / 0.16).powi(3);
        let wild: P3 =
            std::array::from_fn(|k| from[k] + (slot[k] - from[k]) * (0.75 + 0.6 * dice(i, k as i32 + 2)) * flung);
        let spin = f + 5. * flung;
        let tumbled = [spin.sin(), (spin * 1.3).cos(), (spin * 0.7 + 2.).sin()];
        let set = a - sets;
        let draw = 2.2 * sat((a - looses + 0.45) / 0.45).powi(2);
        let sway = if set > 0. {
            0.25 * (a * 2.4 + order * 0.5).sin() - 1.3 * (-set * 9.).exp() * (set * 30.).sin()
        } else {
            0.
        };
        let p = add(part(wild, slot, snap), mul(way, sway + draw));
        let struck = if set > 0. { 2.4 * (-set * 5.).exp() } else { 0. };
        let heat = 0.45 + 2.2 * (-t * 3.).exp() + struck + 0.5 * draw;
        let long = long * (0.45 + 0.55 * snap);
        s.glass(Stone::Shard, p, Axis(part(tumbled, way, snap), f, long, long * 0.5), heat);
    }
}
