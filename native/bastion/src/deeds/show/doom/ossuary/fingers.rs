//! Fire trailing from the fingertips.
use super::*;

const TIPS: [&str; 10] = ["FR03", "FR13", "FR23", "FR33", "FR43", "FL03", "FL13", "FL23", "FL33", "FL43"];
/// Fire torn off his fingertips as they strike, the light in his skull, the air his arms draw in.
pub fn breathe(s: &mut Storm, b: &Body) {
    let act = b.of.act;
    if act == Stunt::Death {
        return;
    }
    if let Some([x, y, z]) = b.on("Head") {
        let p = [x, y + s.floor(x, z), z];
        s.glow(p, 1.5, SOUL, 0.25)
    }
    if matches!(act, Stunt::Decree | Stunt::Rake | Stunt::Cage | Stunt::Knell | Stunt::Uproot) {
        TIPS.iter().for_each(|name| streak(s, b, name))
    }
    let t = b.t - 0.55;
    if act == Stunt::Knell && t > 0. && t < 0.57 {
        for i in 0..36 {
            let u = (t * 2.4 + dice(i, 1)).fract();
            if t < u / 2.4 {
                continue;
            }
            let side = if i % 2 > 0 { 1. } else { -1. } * (1. - u) * (3. + 4. * dice(i, 2));
            let far = 10.8 - 4. * dice(i, 3) * u;
            let (sn, cs) = b.yaw.sin_cos();
            let (x, z) = (b.p[0] + sn * far + cs * side, b.p[2] + cs * far - sn * side);
            let p = [x, s.floor(x, z) + 0.4 + 4.6 * u * u, z];
            s.clod(p, 1. - 0.4 * u, i, 0.2 + 0.5 * u, if i % 3 > 0 { CLOD } else { BONE })
        }
    }
}
/// One unbroken streak along the way a fingertip has come in the last moments, where it ran fast.
fn streak(s: &mut Storm, b: &Body, name: &str) {
    const LASTS: f32 = 0.17;
    const N: usize = 9;
    let dt = LASTS / N as f32;
    let past: Vec<P3> = (0..=N).filter_map(|i| b.at(name, b.t - i as f32 * dt)).collect();
    let up = s.floor(b.p[0], b.p[2]);
    let speed = |w: &[P3]| {
        let d = less(w[0], w[1]);
        sat((dot(d, d).sqrt() / dt - 13.) / 21.)
    };
    let quick: Vec<f32> = past.windows(2).map(speed).collect();
    let mut begun = false;
    for (i, w) in past.windows(2).enumerate() {
        // It runs out thin where the claw set off.
        let hot = quick[i].min(quick.get(i + 1).copied().unwrap_or(0.)) * (1. - i as f32 / N as f32);
        let p = [w[0][0], w[0][1] + up, w[0][2]];
        let across = unit(cross(less(w[0], w[1]), less(s.eye, p)));
        let wide = 0.34 * hot * if begun { 1. } else { 0.3 };
        if hot > 0.02 || begun {
            s.point(!begun, p, mul(across, wide), [0.12, 1.5, 0.72], 0.6 * hot);
            begun = hot > 0.02
        }
    }
}
