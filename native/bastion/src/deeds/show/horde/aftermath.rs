//! Lingering hazards, scars and cries left by the horde.
use super::*;
pub(super) fn draw(k: &mut Kit, stage: &Stage, step: u32, l: &Legion, lag: f32) {
    for a in &stage.after {
        let age = (step - a.from) as f32 * DT - lag;
        let left = a.at as f32 * DT - k.time;
        match a.kind {
            Left::Wisp => wisp(k, a.p, left),
            Left::Pool if a.last && age >= 0. => pool(k, a, age, 1. - ease(-left / 0.45)),
            Left::Fire if a.last && age >= 0. => prelate::embers(k, a, age, 1. - ease(-left / 0.45)),
            Left::Crown => {
                let t = tone("F02");
                lords::blast(k, [a.p.0, k.floor(a.p.0, a.p.1) + 0.054, a.p.1], -left, a.r, t.hue, t.lamp)
            }
            Left::Cocoon => {
                let t = tone("F04");
                let p = [a.p.0, k.floor(a.p.0, a.p.1) + 0.054, a.p.1];
                weaver::cocoon(k, p, age, t.hue, t.lamp)
            }
            Left::Venom => {
                let p = [a.p.0, k.floor(a.p.0, a.p.1) + 0.054, a.p.1];
                jailer::dose(k, p, age.max(0.), tone("F08").hue)
            }
            _ => {}
        }
    }
    for v in &stage.verses {
        let since = (step - v.at) as f32 * DT - lag;
        let age = since.max(0.);
        if v.king {
            king::scar(k, v, age)
        } else if let Some(kin) = l.kin.iter().find(|k| k.id == "father") {
            father::verse(k, v, &kin.moves[v.n], if v.n == 4 { since } else { age })
        }
    }
    for s in &stage.scars {
        crowd::draw(k, s, ((step - s.at) as f32 * DT - lag).max(0.))
    }
    for c in &stage.cries {
        let at = [c.p.0, k.floor(c.p.0, c.p.1), c.p.1];
        let s = (step - c.at) as f32 * DT - lag;
        elites::cry(k, at, s.max(0.), l.passive.cry.r, tone("E06").hue)
    }
}
/// A shallow slick that spreads, breathes and spits. It is flat on the ground, so men stand in it.
fn pool(k: &mut Kit, a: &After, age: f32, left: f32) {
    let P(x, z) = a.p;
    let open = ease(age / 0.35) * left;
    let r = a.r * open;
    let y = k.floor(x, z);
    k.strike(x, z, a.r * 0.85, 0.4, left);
    let seed = x * 7. + z;
    k.spill([x, y, z], a.r * 0.84, seed, [age, left], BILE, 7);
    for i in 0..4 {
        let i = i as f32;
        let u = (age * 0.55 + i / 4.).fract();
        let at = [x + (noise(i + seed) - 0.5) * r, y + 0.4 + u, z + (noise(i + 4. + seed) - 0.5) * r];
        k.puff(at, 1.3 + 1.2 * u, i + seed, 0.25 + 0.75 * u, [0.2, 0.28, 0.05])
    }
    for n in 0..k.many(14, 6) {
        let i = n as f32;
        let v = (noise(i + 3.) + age * (0.8 + 0.5 * noise(i))).fract();
        let turn = i * 2.399;
        let rho = r * (0.2 + 0.7 * noise(i + 5.));
        let q = [x + turn.cos() * rho, y + 0.1 + v * 0.8, z + turn.sin() * rho];
        k.vapour(q, (0.35 + 0.7 * v) * open, i + 4., 0.1 + 0.85 * v, [0.2, 0.3, 0.045]);
        if n % 2 == 1 {
            k.drop([q[0], y + 0.12 + 1.6 * v * (1. - v), q[2]], 0.09 * open, v, [0.285, 0.42, 0.02])
        }
    }
    k.light([x, y + 0.5, z], tone("U02").lamp, 2.2 * left, 4.)
}
/// A ghost fire that finds its victim: it hangs, then falls.
fn wisp(k: &mut Kit, p: P, left: f32) {
    const FALL: f32 = 0.5;
    let own = tone("U06");
    let c = own.hue;
    if left > FALL + 0.45 {
        return;
    }
    let land = [p.0, k.floor(p.0, p.1) + 0.1, p.1];
    if left <= 0. {
        k.halo(land, 1.1, c, 1.8 * (left * 9.).exp());
        return k.spray(land, -left / 0.5, [0., 1., 0.], 1.5, c, Spray::Spark.scatter(7, 26));
    }
    let seed = (p.0 * 7. + p.1 * 3.) % TAU;
    let path = |t: f32| {
        let up = (t / FALL).min(1.);
        let a = seed + t * 7.;
        let high = 3.1 * if t < FALL { up * up } else { 1. };
        add(land, [a.sin() * 0.6 * up, high, a.cos() * 0.6 * up])
    };
    let show = ease((FALL + 0.45 - left) / 0.25);
    k.halo(path(left), 0.42 * show, c, 1.5);
    k.trail(&|f| path(left + 0.3 * f), 8, 0.2 * show, ink(c, 1.5), 0.95);
    k.light(path(left), own.lamp, 3. * show, 4.)
}
