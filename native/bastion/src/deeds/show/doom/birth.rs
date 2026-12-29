//! Lair openings and the masonry thrown by a breach.
use crate::deeds::show::forms::{Life, Stamp};
mod citadel;
mod crystal;
mod palace;
use super::blood::{HAZE, Petal, Storms};
use super::engine::{HOT, Shower};
use super::night::{Stone, Wreck};
use super::*;

/// `chest`: where the middle of her is, for the widow, who is bats at first.
pub fn born(s: &mut Storm, o: &Mark, a: f32, chest: Option<P3>) {
    match o.path.first().map(|&f| f as usize) {
        Some(crate::war::SLAB) => citadel::citadel(s, o, a),
        Some(crate::war::SUNDER) => crystal::crystal(s, o, a),
        Some(crate::war::VIGIL) => palace::court(s, o, a, chest),
        Some(crate::war::JAWS) => hatch(s, o, a),
        Some(crate::war::CANNON) => furnace(s, o, a),
        _ => {}
    }
}
/// Lumps of a wall `middle` metres out, `half` to each side and round `high`, thrown over the forecourt, where they lie
/// until they sink.
fn masonry(s: &mut Storm, o: &Mark, b: f32, [middle, high, half]: [f32; 3], n: i32, seed: i32) {
    const G: f32 = 21.;
    for i in 0..n {
        let j = seed + i * 11;
        let (across, up) = ((dice(j, 1) - 0.5) * 2. * half, high * (0.2 + 1.5 * dice(j, 2)));
        let late = b - 0.09 * (across.powi(2) + (up - high).powi(2)).sqrt() / 9.;
        if late <= 0. {
            continue;
        }
        let (ahead, lift) = (6. + 11. * dice(j, 7), 2.5 + 6. * dice(j, 8));
        let down = (lift + (lift * lift + 2. * G * up).sqrt()) / G;
        let t = late.min(down) + 0.22 * spent((late - down).max(0.) * 6.);
        let aside = across + across.signum() * (3. + 5. * dice(j, 6)) * t;
        let (x, z) = o.from(middle + ahead * t, aside, 0.);
        let flies = late.min(down);
        let sunk = 3. * sat((late - 3.6) / 1.8).powi(2);
        if sunk >= 3. {
            continue;
        }
        let size = 1. + 1.5 * dice(j, 9).powi(2);
        let y = s.floor(x, z) + (up + lift * flies - 0.5 * G * flies * flies).max(size * 0.25) - sunk;
        let u = flies / down;
        let own = [size * 1.25, size * 0.8, size];
        s.rubble(Relic::Block, [x, y, z], own, [i as f32 + u, PI * u * (1. + dice(j, 10)), dice(j, 11) * u], 0.);
        if late < down && i % 2 > 0 {
            s.clod([x, y, z], 1.1 + late, j, 0.25 + 0.6 * u, CLOD)
        }
    }
}
/// The turf over her is flung open in five flaps, lies about her while she rises, and sinks back.
fn hatch(s: &mut Storm, o: &Mark, a: f32) {
    let (x, z) = o.from(26., 0., 0.);
    s.thud(x, z, a, 0.06, 0.1);
    s.thud(x, z, a, 0.8, 0.07);
    for k in 0..5 {
        let turn = o.yaw + k as f32 * TAU / 5. + TAU / 10.;
        for i in 0..5 {
            let j = 700 + k * 20 + i;
            let off = (i as f32 - 2.) * 0.21;
            let (dx, dz) = turned(turn + off, 6.6 + 1.5 * dice(j, 1));
            let size = 3.2 + 1.4 * dice(j, 2);
            s.crust_cold(
                Stamp([x + dx, z + dz], size, TAU * 0.25 - turn - off),
                Life(a - 0.06 - 0.02 * (off.abs() * 5.), 4.6),
                j,
            )
        }
    }
    let y = s.floor(x, z);
    if a > 0.25 && a < 2.6 {
        // Earth she still carries falls off her as she rises.
        let high = 13. * sat((a - 0.2) / 1.6);
        for i in 0..40 {
            let u = (a * (1.1 + 0.6 * dice(i, 1)) + dice(i, 2)).fract();
            let (dx, dz) = turned(i as f32 * 2.4, 1.8 + 1.4 * u + dice(i, 3));
            let p = [x + dx, y + high * dice(i, 4) * (1. - u * u), z + dz];
            s.clod(p, 1. + 1.3 * u, i, 0.15 + 0.7 * u, CLOD)
        }
    }
    if a > 0.2 && a < 5.6 {
        // Slime hangs from the rim in strings and drips.
        for i in 0..40 {
            let u = (a * (0.7 + 0.4 * dice(i, 1)) + dice(i, 2)).fract();
            let (dx, dz) = turned(dice(i, 3) * TAU, 4.5 + 3.5 * dice(i, 4));
            let p = [x + dx, y + 3.4 + 1.5 * dice(i, 5) - 6. * u * u, z + dz];
            if p[1] > y {
                s.drop(Wet::Gore, p, [0., -12. * u, 0.], 0.14 + 0.24 * dice(i, 6).powi(2), 0.9 - 0.5 * u)
            }
        }
    }
    let shut = a - 6.5;
    if shut > 0. {
        s.dust_wall([x, z], [4., 5.], shut, 26, 1.5, 811)
    }
}
/// A fist through the door, the frame goes, and he bursts out in the melt.
fn furnace(s: &mut Storm, o: &Mark, a: f32) {
    const FIST: f32 = 0.5;
    const FRAME: f32 = 1.12;
    const BURST: f32 = 1.72;
    let (x, z) = o.from(19., 0., 0.);
    let y = s.floor(x, z);
    let door = [x, y + 9., z];
    s.thud(x, z, a, FIST, 0.08);
    s.thud(x, z, a, FRAME, 0.06);
    s.thud(x, z, a, BURST, 0.13);
    let ahead = |n: i32, speed: f32, up: f32| Shower { n, speed, size: 0.4, hot: 0.75, yaw: Some(o.yaw), up };
    s.sparkle(door, a - FIST, ahead(34, 26., 0.5), 11);
    let (fx, fz) = o.from(19., -5.5, 0.);
    s.sparkle([fx, y + 11., fz], a - FRAME, Shower { yaw: None, ..ahead(26, 19., 0.8) }, 57);
    s.steam(door, a - FRAME, 16, 6., 1.6, 3);
    if a < BURST {
        // Breath and sparks out of the cracks, harder with every blow.
        for i in 0..18 {
            let u = (a * 1.9 + dice(i, 1)).fract();
            let (px, pz) = o.from(19. + u * 6., (dice(i, 2) - 0.5) * (6. + u * 4.), 0.);
            let p = [px, s.floor(px, pz) + 5.8 + u * 5., pz];
            s.clod(p, 1. + u * 1.8, i, 0.25 + u * 0.7, CLOD)
        }
        return;
    }
    let b = a - BURST;
    masonry(s, o, b, [17.5, 11., 6.6], 26, 53);
    s.sparkle(door, b, ahead(60, 34., 0.9), 101);
    s.steam(door, b, 34, 12., 2.2, 9);
    molten_ground(s, o, b);
    circling(s, o, a, b);
    if b < 0.3 {
        s.glow(door, 7., HOT, 0.5 * (1. - b / 0.3))
    }
}
fn molten_ground(s: &mut Storm, o: &Mark, b: f32) {
    for i in 0..3 {
        let f = i as f32;
        let (px, pz) = o.from(21. + f * 4.5, 0., 0.);
        let w = Curtain { x: px, z: pz, rx: 3., rz: 3., high: 9. - f * 2., out: 2.2, ..Curtain::default() };
        s.blaze(w, b - f * 0.07, 60 + i * 9);
        if b > f * 0.07 && b < 5. {
            s.sear(px, pz, 4.4, 1., (-(b - f * 0.07) * 0.8).exp(), 1.)
        }
    }
    let (hx, hz) = o.from(24., 0., 0.);
    s.hurl([hx, hz], 2., b, Fragments { n: 18, speed: 18., size: 1.8 }, 77);
    for i in 0..40 {
        // Melt that came out with him.
        let j = 300 + i * 7;
        let (v, lift) = (7. + 15. * dice(j, 1), 5. + 11. * dice(j, 2));
        let turn = (dice(j, 3) - 0.5) * 1.5;
        let (px, pz) = o.from(19. + v * b, v * b * turn, 0.);
        let up = 7. + lift * b - 11. * b * b;
        if up > 0. {
            let (dx, dz) = turned(o.yaw - turn, v);
            let p = [px, s.floor(px, pz) + up, pz];
            s.gob(p, [dx, lift - 22. * b, dz], 0.25 + 0.6 * dice(j, 4).powi(2), 1. - b * 0.4)
        }
    }
}
/// His plates go round the place where he hangs in the air, and come home.
fn circling(s: &mut Storm, o: &Mark, a: f32, b: f32) {
    const HOME: f32 = 3.42;
    if a > HOME {
        return;
    }
    let u = sat(b / 0.65);
    let (x, z) = o.from(10. + 15.5 * u, 0., 0.);
    let mid = [x, s.floor(x, z) + 8. + 13.5 * (1. - (1. - u).powi(2)), z];
    let home = sat((a - HOME + 0.35) / 0.35).powf(2.2);
    for i in 0..34 {
        let f = i as f32;
        let turn = f * 0.618 * TAU + b * (3.4 + 1.2 * dice(i, 1));
        let r = (1.6 + (5. + 6. * dice(i, 3)) * spent(b * 7.)) * (1. - home * 0.85);
        let (dx, dz) = turned(turn, r);
        let p = add(mid, [dx, (dice(i, 2) - 0.5) * 13. * (1. - home * 0.5) + 0.4 * (a * 5. + f).sin(), dz]);
        let size = (1.3 + 1.2 * dice(i, 6)) * sat(b * 8.);
        let [ax, ay, az] = spun([size; 3], turn, 1.35, (-b * 3.).exp() * 9. + f);
        let heat = 0.3 + 0.5 * (-b).exp() + 0.3 * home;
        s.iron(Iron::Plate, super::super::ink::place(p, ax, ay, az, [heat, 0., 0., 0.]));
        if i % 2 > 0 {
            let (wx, wz) = turned(turn - 0.45, r);
            s.streak(add(mid, [wx, p[1] - mid[1], wz]), p, 0.5, mul(HOT, 0.45))
        }
    }
}
