//! Plain attacks by claw, jaw or heavy weapon.
mod shots;
use super::{
    body::{Body, Claws},
    kit::*,
};
use crate::deeds::show::storm::{P3, TAU, add, less, mul, unit};
pub(super) use shots::shot;
use std::f32::consts::PI;

pub fn draw(b: &Body, k: &mut Kit) {
    match b.kin.id.as_str() {
        "U02" | "U05" | "U06" | "E06" | "F04" => shot(b, k),
        "U01" | "E02" | "F02" | "F08" => heavy(b, k),
        _ => claws(b, k),
    }
}
fn claws(b: &Body, k: &mut Kit) {
    let (worm, claw, bat) = (b.is("U04"), b.is("S02"), b.is("U03"));
    let dragon = b.is("F06");
    let bite = b.is("E04") || b.is("S04") || dragon;
    let hit = match (worm, dragon) {
        (true, _) => 0.45,
        (_, true) => 0.448,
        _ => 0.46,
    };
    let r =
        b.h * if bite {
            0.354
        } else if worm {
            0.435
        } else {
            0.322
        } * b.force();
    let age = (b.t - hit) * b.duration;
    let long = if claw {
        0.075
    } else if bite {
        0.04
    } else {
        0.062
    };
    let wide = b.h * if bite { 0.03 } else { 0.07 };
    b.edge(k, "Focus", hit, long, wide, b.tone.hue);
    if worm {
        b.edge(k, "Second", hit, long, wide, b.tone.hue)
    }
    let kind = match (worm, bat) {
        (true, _) => Spray::Hot,
        (_, true) => Spray::Feather,
        _ => Spray::Blood,
    };
    b.impact(k, "Focus", hit, r, worm, kind);
    let p = b.tip_at("Focus", hit);
    if age >= 0. && (bite || claw || bat) {
        b.claws(k, p, age, r, Claws::Swipe { bite, hit })
    }
    if bite {
        k.debris(b.floor(add(p, mul(b.forward, -r * 0.67))), r * 0.883, age, 48, 0.43, false)
    }
}
fn heavy(b: &Body, k: &mut Kit) {
    let (axe, mace) = (b.is("E02"), b.is("F02"));
    let (tag, hit) = if axe {
        ("Edge", 0.455)
    } else if mace {
        ("Edge", 0.471)
    } else {
        ("Focus", 0.468)
    };
    let r = b.h * 0.203;
    if !b.is("U01") {
        let p = b.tip(tag);
        let prime = bell(b.t, 0.061, hit - 0.158, hit - 0.111, hit + 0.025);
        b.prime(k, tag, prime * b.force(), r * 0.58);
        b.shine(k, p, prime * 1.961, r * 0.66)
    }
    let (long, hold, after) =
        if axe { (0.085, Some("Grip"), 0.04) } else { (0.062, mace.then_some("MaceGrip"), 0.012) };
    b.edge_of(k, tag, hit, [long, b.h * 0.066], b.tone.hue, (hold, after));
    let rot = b.is("F08");
    let kind = if rot {
        Spray::Venom
    } else if axe || mace {
        Spray::Hot
    } else {
        Spray::Blood
    };
    b.impact(k, tag, hit, if mace { r * 1.35 } else { r }, mace, kind);
    let struck = (b.t - hit) * b.duration;
    if struck < 0. {
        return;
    }
    if !axe {
        let wet = if rot { 0.3 } else { 0.05 };
        k.debris(b.floor(b.local(b.h * 0.24, 0., b.h * 0.07)), b.h * 0.17, struck, 71, wet, k.solo);
        if rot {
            burst(b, k, b.tip_at(tag, hit), struck)
        }
        return;
    }
    // The level cut never meets the ground: blood is flung on along the path of the blade.
    let p = b.tip_at(tag, hit);
    let path = unit(less(b.tip_at(tag, hit + 0.008), b.tip_at(tag, hit - 0.008)));
    let on = unit(add(path, mul(b.forward, 0.5)));
    k.spray(p, struck / 0.4, on, b.h * 0.4, b.tone.hue, Spray::Blood.scatter(29, 40));
    k.spray(p, struck / 0.3, path, b.h * 0.3, b.tone.hue, Spray::Blood.scatter(53, 22))
}

/// Rot bursts through on the far side of the fist.
fn burst(b: &Body, k: &mut Kit, p: P3, struck: f32) {
    let (u, h) = (struck / 0.3, b.h);
    if u >= 1. {
        return;
    }
    let long = h * (0.16 + 0.26 * ease(u * 1.6));
    let line = |f: f32| add(add(p, mul(b.forward, long * f)), [0., -long * 0.16 * f * f, 0.]);
    let n = k.many(12, 5);
    k.plume(Sheet::Breath, paint(5.7, 0.1 + 0.85 * u, ink(b.tone.hue, 0.95)), n, &line, &|f| h * (0.035 + 0.17 * f));
    for i in 0..k.many(9, 3) {
        let i = i as f32;
        let f = noise(i + 3.);
        let q = add(line(f * (0.6 + 0.5 * u)), mul(b.side, (noise(i + 9.) - 0.5) * h * 0.13 * f));
        k.vapour(q, h * (0.035 + 0.07 * u) * (1. - u * 0.5), i + 5., 0.15 + 0.8 * u, [0.15, 0.235, 0.03])
    }
}
