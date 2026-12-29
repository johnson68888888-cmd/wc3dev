//! Pose history drives ribbons, drifting motes and footprints.
use super::*;

fn sample(list: &[[f32; 4]], t: f32) -> P3 {
    let k = list.iter().rposition(|q| q[3] <= t).unwrap_or(0);
    let (a, b) = (list[k], list[(k + 1).min(list.len() - 1)]);
    let u = if b[3] > a[3] { sat((t - a[3]) / (b[3] - a[3])) } else { 0. };
    part([a[0], a[1], a[2]], [b[0], b[1], b[2]], u)
}
/// Adds `p` to the end. A leap or a clock set back begins anew.
pub(super) fn remember(list: &mut Vec<[f32; 4]>, p: P3, now: f32) {
    if let Some(l) = list.last() {
        if now < l[3] || (p[0] - l[0]).hypot(p[2] - l[2]) > 2.5 {
            list.clear()
        } else if now - l[3] < 0.015 {
            return;
        }
    }
    list.push([p[0], p[1], p[2], now]);
    while list.len() > 2 && now - list[1][3] > 2. {
        list.remove(0);
    }
}
/// How far from here it stood `age` seconds ago.
pub fn lag_of(w: &Worn, past: &Past, age: f32) -> P3 {
    if past.roots.is_empty() { [0.; 3] } else { less(sample(&past.roots, w.now - age), w.p) }
}
/// The way loose fire leans on it: up and back, more so the faster it goes.
pub(super) fn lean(w: &Worn, past: &Past, up: f32, back: f32) -> P3 {
    let l = lag_of(w, past, 0.25);
    let (sn, cs) = w.st.yaw.sin_cos();
    unit([l[0] * 1.6 - sn * back, up, l[2] * 1.6 - cs * back])
}
/// `n` motes that leave `from` one after another and live `life` seconds in the air behind it.
pub fn motes(w: &Worn, past: &Past, from: &[P3], n: i32, life: f32, seed: i32, mut draw: impl FnMut(P3, f32, f32)) {
    if from.is_empty() {
        return;
    }
    for k in 0..n {
        let c = w.now / life + dice(k + seed, 641);
        let u = c.fract();
        let own = c.floor() as i32 * 13 + k + seed;
        let p = from[((dice(own, 642) * from.len() as f32) as usize).min(from.len() - 1)];
        let (dx, dz) = (dice(own, 643) - 0.5, dice(own, 644) - 0.5);
        let q = add(add(p, lag_of(w, past, u * life)), [dx * (0.2 + u), 0., dz * (0.2 + u)]);
        draw(q, u, dice(own, 645))
    }
}
/// Marks left every `gap` metres it has gone, each up to `lasts` seconds.
pub(super) fn steps(w: &Worn, past: &mut Past, gap: f32, lasts: f32) -> Vec<(P3, i32, f32)> {
    let own = &mut past.steps;
    if own.last().is_some_and(|l| w.now < l.0[3]) {
        own.clear()
    }
    match own.last_mut() {
        Some(l) if (w.p[0] - l.0[0]).hypot(w.p[2] - l.0[2]) <= gap => l.0[3] = l.0[3].max(w.now - lasts * 0.45),
        last => {
            let seed = last.map_or(w.who(), |l| l.1) + 1;
            own.push(([w.p[0], w.p[1], w.p[2], w.now], seed))
        }
    }
    while own.len() > 1 && w.now - own[0].0[3] > lasts {
        own.remove(0);
    }
    own.iter().map(|(q, seed)| ([q[0], q[1], q[2]], *seed, w.now - q[3])).collect()
}
/// Tongues of fire `h` tall off `from`, leaning `back` as it goes.
pub fn tongues(s: &mut Storm, w: &Worn, past: &Past, from: &[P3], h: f32, back: f32) {
    let to = Some(lean(w, past, 1., back));
    for (k, p) in from.iter().enumerate() {
        let k = k as i32;
        let tall = h * (0.65 + 0.7 * dice(k, 651)) * w.flicker(k) * w.on * w.surge;
        s.flame(*p, tall, tall * 0.55, k as f32 * 3.7 + w.st.id as f32, 0.9, to)
    }
}
/// Embers that rise off it and are left behind.
pub fn cinders(s: &mut Storm, w: &Worn, past: &Past, from: &[P3], n: i32, rise: f32) {
    motes(w, past, from, n, 1.5, 31, |p, u, d| {
        s.spark(add(p, [0., u * rise * (0.6 + d), 0.]), 0.07 + 0.05 * d, 2.8 * (1. - u) * w.on, 0.62, 1.6)
    })
}
/// A ribbon tied to `p` that streams even from one who stands still: `long` seconds of it, swaying, carried off by
/// `blow` metres a second. `look`: joints, width, tint, alpha.
#[allow(clippy::too_many_arguments)]
pub fn tail(
    s: &mut Storm,
    w: &Worn,
    past: &mut Past,
    key: i32,
    p: P3,
    [long, sway]: [f32; 2],
    blow: P3,
    (n, wide, tint, alpha): (i32, f32, Hue, f32),
) {
    let list = past.tails.entry(key).or_default();
    remember(list, p, w.now);
    let born = list[0][3];
    let line = |u: f32| {
        let age = (1. - u) * long;
        let q = sample(list, born.max(w.now - age));
        let wave = (w.now * 3.1 - age * 5.5 + key as f32).sin() * sway * age;
        add(q, [blow[0] * age + blow[2] * wave, blow[1] * age + wave * 0.6, blow[2] * age - blow[0] * wave])
    };
    streamer(s, line, n, wide, tint, alpha, false)
}
