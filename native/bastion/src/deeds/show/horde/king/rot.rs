//! Rage intensifies the light, flies and bile around the plague king.
use super::*;

pub fn idle(k: &mut Kit, fig: &Figure, h: f32, m: &Mood, stage: u32) {
    let alive = if m.clip == 4 { 1. - ease((m.t - 0.12) / 0.5) } else { 1. };
    if alive <= 0.01 || !fig.has("Belly") {
        return;
    }
    let on = |name: &str| fig.on(name).unwrap_or(fig.p);
    let rage = 1. + 0.38 * (stage.max(1) - 1) as f32;
    let t = k.time;
    let (belly, crown, head) = (on("Belly"), on("Crown"), on("Head"));
    let beat = 0.72 + 0.28 * (t * 2.6 * rage).sin().max(0.).powi(2);
    k.light(add(belly, [0., 0.2, 0.]), LAMP, 5.5 * beat * rage * alive, 5.5);
    k.halo(belly, h * 0.1, ROT, 0.3 * beat * rage * alive);
    k.halo(head, h * 0.035, ROT, 0.3 * beat * alive);
    for i in 0..k.many(3, 2) {
        let n = i as f32;
        let u = (t * (0.9 + 0.3 * noise(n)) + noise(n + 4.)).fract();
        let q = add(crown, [(n * 2.4).sin() * h * 0.045, -h * 0.015, (n * 2.4).cos() * h * 0.045]);
        k.tongue(
            q,
            [h * (0.035 + 0.03 * noise(n + 7.)) * rage, h * 0.02],
            u,
            n + (t * 0.9).floor(),
            ink(ROT, 0.45 * alive),
            [0.; 3],
        )
    }
    for (j, name) in ["HandR", "HandL", "Belly", "ArmR", "ArmL"].into_iter().enumerate() {
        let life = 1.15 + 0.23 * j as f32;
        let run = t / life + 0.37 * j as f32;
        drip(k, on(name), run.fract(), life, h * 0.013 * alive, j as f32 + run.floor())
    }
    for i in 0..k.many(4, 2) {
        // Breath and the steam of the carcass.
        let n = i as f32;
        let u = (t * (0.32 + 0.16 * noise(n)) + noise(n + 2.)).fract();
        let p = if i % 3 == 0 { head } else { mix(on("Hip"), on("Chest"), noise(n + 5.)) };
        let a = n * 2.4 + t * 0.3;
        let q = add(p, [a.sin() * h * (0.09 + 0.1 * u), h * 0.24 * u, a.cos() * h * (0.09 + 0.1 * u)]);
        gas(k, q, h * (0.05 + 0.1 * u) * alive, n, 0.35 + 0.65 * u, 0.6)
    }
    flies(k, fig.p, h, alive);
    blisters(k, fig.p, h, alive, rage)
}
fn flies(k: &mut Kit, p: P3, h: f32, alive: f32) {
    let t = k.time;
    for i in 0..k.many(9, 4) {
        let n = i as f32;
        let w = t * (2.1 + 1.9 * noise(n)) + n * 2.4;
        let r = h * (0.16 + 0.17 * noise(n + 3.) + 0.05 * (w * 1.7).sin());
        let y = h * (0.45 + 0.42 * noise(n + 6.)) + h * 0.05 * (w * 2.3 + n).sin();
        let q = [p[0] + w.sin() * r, p[1] + y, p[2] + w.cos() * r];
        k.drop(q, h * 0.0052 * alive, 0.1, [0.012, 0.014, 0.008])
    }
}
fn blisters(k: &mut Kit, p: P3, h: f32, alive: f32, rage: f32) {
    let t = k.time;
    let foot = [p[0], k.floor(p[0], p[2]) + 0.05, p[2]];
    for i in 0..k.many(7, 4) {
        // Low reek creeps out from under him, thicker on one side than on the other.
        let n = i as f32;
        let u = (t * (0.2 + 0.1 * noise(n)) + noise(n + 8.)).fract();
        let a = n * 2.399 + 0.5 * u;
        let q = k.around(foot, a, h * (0.1 + 0.42 * u * (0.7 + 0.6 * noise(n + 1.))), 0.22 + 0.25 * u);
        gas(k, q, h * (0.06 + 0.08 * u) * alive, n + 30., 0.35 + 0.65 * u, 0.6)
    }
    for i in 0..k.many(3, 2) {
        // Blisters of bile swell in the soil and break.
        let n = i as f32;
        let run = t * (0.42 + 0.2 * noise(n)) * rage + noise(n + 3.);
        let (u, own) = (run.fract(), n * 7. + run.floor());
        let q = k.around(foot, own * 2.4, h * (0.12 + 0.24 * noise(own)), 0.02);
        if u < 0.6 {
            k.drop(q, h * 0.03 * ease(u / 0.6) * alive, 0.05, [0.3, 0.46, 0.03])
        } else {
            gush(k, q, (u - 0.6) * 1.1, h * 0.13 * alive, own as i32 % 89)
        }
        k.spark(q, h * 0.03, 0.3 * alive * ease(u / 0.6) * ease((1. - u) / 0.3), ROT, 1.)
    }
}
fn drip(k: &mut Kit, p: P3, u: f32, life: f32, size: f32, seed: f32) {
    const HANG: f32 = 0.42;
    let c = [0.3, 0.46, 0.03];
    if u < HANG {
        let s = ease(u / HANG);
        return k.fling([p[0], p[1] - size * 2. * s, p[2]], [0., -1., 0.], size * (0.4 + 0.6 * s), 1. + 1.6 * s, c);
    }
    let secs = (u - HANG) * life;
    let floor = k.floor(p[0], p[2]);
    let y = p[1] - 4.9 * secs * secs;
    if y > floor + 0.05 {
        return k.fling([p[0], y, p[2]], [0., -1., 0.], size * 0.85, 3., c);
    }
    let since = secs - ((p[1] - floor).max(0.) / 4.9).sqrt();
    k.spill([p[0], floor, p[2]], size * 9., seed, [since, 1. - ease(since / 0.4)], BILE, 3)
}
