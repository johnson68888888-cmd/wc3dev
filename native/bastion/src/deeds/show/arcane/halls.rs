//! The halls at work: a city that hangs in the air, stars over the observatory, six elements running to one bowl, light
//! in the crystals, leaves out of the open book, travellers' motes drawn into the arch.
use super::{kit::streamer, *};
use crate::deeds::show::forms::Glow;
use std::f32::consts::PI;

/// One of the court's houses in view.
pub struct House {
    /// 0 city, 1 college, 2 altar, 3 mine, 4 library, 5 portal.
    pub kind: u8,
    pub p: P3,
    pub yaw: f32,
    pub size: f32,
    /// How hard it works, 0..1.
    pub work: f32,
}
impl House {
    /// Rows as the client sends them: kind, place, way, size, work.
    pub fn read(rows: &[f32]) -> Vec<Self> {
        rows.as_chunks::<7>()
            .0
            .iter()
            .map(|r| Self { kind: r[0] as u8, p: [r[1], r[2], r[3]], yaw: r[4], size: r[5], work: r[6] })
            .collect()
    }
    /// The point `right`, `up` and `front` metres from its foot, as it was modelled.
    fn at(&self, right: f32, up: f32, front: f32) -> P3 {
        let (s, c) = self.yaw.sin_cos();
        let k = self.size;
        [self.p[0] + (right * c + front * s) * k, self.p[1] + up * k, self.p[2] + (front * c - right * s) * k]
    }
}
pub fn draw(s: &mut Storm, houses: &[House]) {
    for h in houses {
        match h.kind {
            0 => city(s, h),
            1 => college(s, h),
            2 => altar(s, h),
            3 => mine(s, h),
            4 => library(s, h),
            _ => arch(s, h),
        }
    }
}
fn city(s: &mut Storm, h: &House) {
    let t = s.time;
    // Four tethers of light hold the rock over its place.
    for k in 0..4 {
        let (z, x) = (k as f32 * 1.571 + 0.5).sin_cos();
        let foot = h.at(x * 4.2, -2.6, z * 4.2);
        s.arc(foot, h.at(0., 2., 0.6), 740 + k, 0.35 + 0.5 * h.work, Glow(VIOLET_BOLT, 0.55 + 0.4 * h.work), 1.);
        s.glint(foot, 1.1, ARCANE, 0.9)
    }
    for k in 0..16 {
        let turn = dice(k, 701) * TAU + t * (0.12 + 0.1 * dice(k, 702));
        let r = 5.5 + 4. * dice(k, 703);
        let size = 0.4 + 0.7 * dice(k, 704);
        let up = 1.5 + 7. * dice(k, 705) + 0.4 * (t + k as f32).sin();
        let p = h.at(turn.cos() * r, up, turn.sin() * r);
        s.from(k as f32, 0., k + 7);
        s.rubble(Relic::Rock, p, [size, size * 0.8, size], [turn, t * 0.3 + k as f32, 0.], 0.)
    }
    for k in 0..26 {
        let u = (t * 0.14 + dice(k, 706)).fract();
        let turn = dice(k, 707) * TAU + u * 3.;
        let r = 1. + 5. * u;
        let p = h.at(turn.cos() * r, -3. + 9. * u, turn.sin() * r);
        s.glint(p, 0.6, ARCANE, 1.3 * (PI * u).sin())
    }
}
/// The night sky it studies turns over the open dome.
fn college(s: &mut Storm, h: &House) {
    let t = s.time;
    for k in 0..34 {
        let (d1, d2) = (dice(k, 711), dice(k, 712));
        let turn = d1 * TAU + t * (0.1 + 0.35 * h.work);
        let r = 2.5 + 5. * d2;
        let up = 18.5 + 1.3 * (turn * 2. + k as f32).sin() + 2. * d2;
        let p = h.at(turn.cos() * r, up, -4.5 + turn.sin() * r);
        let tint = if k % 3 > 0 { STAR } else { ARCANE };
        s.glint(p, 0.6 + 0.9 * dice(k, 713), tint, 0.9 + 0.5 * (t * 3. + k as f32).sin())
    }
}
const STONES: [Hue; 6] = [FROST, [1.1, 0.4, 1.8], [1.8, 1.2, 0.3], [2., 0.25, 0.12], [0.2, 0.55, 2.], [0.3, 1.5, 0.5]];
fn altar(s: &mut Storm, h: &House) {
    let t = s.time;
    let heart = h.at(0., 6.2, 0.);
    let first = (t / 1.6) as usize % 6;
    for (k, tint) in STONES.into_iter().enumerate() {
        let (sn, cs) = (k as f32 / 6. * TAU).sin_cos();
        let top = h.at(sn * 5.6, 11., cs * 5.6);
        let on = if k == first { (PI * (t / 1.6).fract()).sin() } else { 0. };
        s.glint(top, 1.7 + 1.6 * on + h.work, tint, 0.9 + on);
        let at = |u: f32| add(part(top, heart, u), [0., (PI * u).sin() * 1.5, 0.]);
        streamer(s, at, 12, 0.16, tint, 0.28 + 0.8 * on.max(h.work), true);
        s.glint(at((t * 0.4 + k as f32 * 0.37).fract()), 0.8, tint, 1.2)
    }
    s.glow(heart, 3. + 2. * h.work, STONES[first], 0.7);
    for k in 0..12 {
        let u = (t * 0.5 + k as f32 / 12.).fract();
        let (z, x) = (k as f32 * 2.4 + t).sin_cos();
        s.glint(add(heart, [x * u, u * 3., z * u]), 0.6, STONES[k % 6], 1.3 * (1. - u))
    }
}
/// Tops of its five crystals: right, up, front.
const VEINS: [P3; 5] = [[-9., 8.6, 1.], [-5.8, 12.8, -0.5], [-0.4, 15.8, -2.5], [5.4, 12., -1.], [9., 8.6, 0.8]];
fn mine(s: &mut Storm, h: &House) {
    let t = s.time;
    for (k, [x, y, z]) in VEINS.into_iter().enumerate() {
        let beat = 0.5 + 0.5 * (t * 1.7 - k as f32 * 1.1).sin();
        let p = h.at(x, y * 0.82, z);
        s.glow(p, 3. + beat, ARCANE, 0.25 + 0.25 * beat + 0.4 * h.work);
        s.glint(h.at(x, y, z), 1.6, ARCANE, 0.6 + 0.8 * beat);
        for n in 0..4 {
            let u = (t * 0.25 + dice(k as i32 * 4 + n, 721)).fract();
            let q = h.at(x + (u * 6. + n as f32).sin() * 0.9, y * 0.6 + u * 6., z);
            s.glint(q, 0.45, ARCANE, 1.3 * (PI * u).sin())
        }
        if k < 4 && (t * 0.7 + k as f32 * 0.29).fract() < 0.16 {
            let [nx, ny, nz] = VEINS[k + 1];
            s.arc(p, h.at(nx, ny * 0.82, nz), k as i32, 0.6, Glow(VIOLET_BOLT, 0.9), 1.)
        }
    }
}
fn library(s: &mut Storm, h: &House) {
    let t = s.time;
    for k in 0..22 + (26. * h.work).round() as i32 {
        let (d1, d2) = (dice(k, 731), dice(k, 732));
        let u = (t * (0.07 + 0.12 * h.work) + d1).fract();
        let turn = d2 * TAU + u * 5.;
        let r = 0.8 + 5. * u;
        let size = 0.8 * 1f32.min(u * 8.).min((1. - u) * 5.);
        let p = h.at(turn.cos() * r, 13. + 7. * u, turn.sin() * r);
        s.page(p, [-turn, 0.4 * (t * 2. + k as f32).sin(), 0.6 * d1], [size; 3], 0.8 + h.work * 2.)
    }
    s.glow(h.at(0., 13.5, 0.), 4., DAWN, 0.35 + 0.5 * h.work);
    // The seal on its door.
    s.glint(h.at(0., 4.9, 7.4), 1.6, [2., 0.3, 0.2], 0.8 + 0.4 * (t * 2.).sin())
}
fn arch(s: &mut Storm, h: &House) {
    let t = s.time;
    s.glow(h.at(0., 6.2, 0.4), 6., ARCANE, 0.22 + 0.4 * h.work);
    s.glint(h.at(0., 12.4, 0.5), 2.2, ARCANE, 1.2);
    for k in 0..30 {
        let (d1, d2) = (dice(k, 741), dice(k, 742));
        let u = (t * (0.22 + 0.3 * h.work) + d1).fract();
        let out = (1. - u).powf(1.4);
        let p = h.at((d2 - 0.5) * 9. * out, 5.8 + (dice(k, 743) - 0.5) * 7. * out, 5. * out + 0.1);
        s.glint(p, 0.5, if k % 4 > 0 { ARCANE } else { DAWN }, 1.4 * (PI * u).sin())
    }
}
