//! Light and smoke anchored to the four leaders.
use super::{
    aura::{Aura, EMBER, GORE, SOUL},
    kit::*,
    lords::{GOLD, SLIME, SOOT},
};
use crate::deeds::show::storm::{P3, TAU, add, mul};
use std::f32::consts::PI;

const BLOOD: Hue = [1., 0.05, 0.07];

impl Aura<'_> {
    /// Soot and embers stream off the spikes of a broken sun, its rim still carries heat, the stitches leak it.
    pub fn crown(&self, k: &mut Kit) {
        let (h, alive, fury) = (self.h, self.alive, self.fury);
        let heat = 0.55 + 1.35 * fury;
        self.sun(k, heat);
        for i in 0..4 {
            let to = self.on("Sun", [0, 1, 0, 2][i as usize]);
            let w = 0.5 + 0.5 * (TAU * (self.m.t * (self.m.duration * 0.8).round() + i as f32 * 0.31)).sin();
            let c = ink(EMBER, (0.42 + 0.6 * w) * heat * alive);
            k.ribbon(self.on("Rim", i), to, h * 0.012, c, 0.55, 0.05)
        }
        let throb = 0.35 + 0.65 * self.beat(0.62);
        for i in 0..4 {
            let p = self.on("Seam", i);
            k.spark(p, h * 0.052, 0.17 * alive * (throb + 2.2 * fury), EMBER, 1.);
            if i < 3 {
                let c = ink(EMBER, (0.55 * throb + 1.25 * fury) * alive);
                k.ribbon(p, self.on("Seam", i + 1), h * 0.0085, c, 0.2, 0.2)
            }
            for (q, u, s, _) in self.rise::<2>(k, p, h * 0.1, h * 0.0034, 1.4, i as f32 * 11. + 61.) {
                k.spark(q, s, 2. * heat * alive * (1. - u), EMBER, 1.4)
            }
        }
        k.spark(self.at("Visor"), h * 0.034, (0.42 + 0.9 * fury) * alive * self.flick(9., 3.), EMBER, 1.);
        for i in 0..k.many(6, 2) {
            let (p, n) = (self.on("Head", i), i as f32);
            let gain = if i > 0 { 0.7 } else { 1. } * heat;
            self.flame(k, p, h * 0.019, gain, [EMBER, [1., 0.76, 0.36]], n + 20.);
            let c = ink(EMBER, 0.55 + 0.75 * fury);
            self.lick::<2>(k, p, [h * (0.085 + 0.075 * fury), h * 0.05], [0.7, n * 5. + 50.], c, self.wind);
            for (q, u, s, _) in self.rise::<4>(k, p, h * 0.15, h * 0.0045 * (1. + 0.8 * fury), 1.05, n * 19. + 80.) {
                k.spark(q, s, 2.7 * heat * alive * (1. - u * u), if u < 0.35 { GOLD } else { EMBER }, 1.6)
            }
            if i % 2 == 0 {
                for (q, u, s, e) in self.rise::<2>(k, p, h * 0.2, h * 0.046, 1.7, n * 23. + 90.) {
                    k.dust(q, s * (0.8 + 2.2 * u) * alive, n * 7. + e + 3., 0.18 + 0.82 * u, SOOT)
                }
            }
        }
        if k.alone {
            let power = (2.6 + 9. * fury) * alive * self.flick(1., 5.);
            k.light(self.on("Rim", 0), [1., 0.26, 0.007], power, h * 1.05)
        }
    }
    fn sun(&self, k: &mut Kit, heat: f32) {
        let (h, alive, fury) = (self.h, self.alive, self.fury);
        for i in 0..5 {
            let (p, n) = (self.on("Sun", i), i as f32);
            let front = i < 3;
            self.flame(k, p, h * if front { 0.024 } else { 0.0192 }, heat * 1.05, [EMBER, [1., 0.8, 0.42]], n);
            let long = h * if front { 0.105 } else { 0.075 } * (1. + 0.45 * fury);
            let c = ink(EMBER, 0.62 + 0.7 * fury);
            self.lick::<2>(k, p, [long, h * 0.05], [0.85, n * 7. + 3.], c, self.wind);
            for (q, u, s, _) in self.rise::<5>(k, p, h * 0.155, h * 0.0042 * (1. + fury), 1.25, n * 13. + 2.) {
                let gain = 2.6 * heat * alive * (PI * (u * 1.25).min(1.)).sin();
                k.spark(q, s * (1.3 - u * 0.6), gain, if u < 0.3 { GOLD } else { EMBER }, 1.5)
            }
            for (q, u, s, e) in self.rise::<2>(k, p, h * 0.17, h * 0.04, 1.9, n * 17. + 5.) {
                k.dust(q, s * (1.1 + 2.7 * u) * alive, n * 5. + e, 0.16 + 0.84 * u, SOOT)
            }
        }
    }
    /// The cocoon has a heartbeat. Blood climbs its stitches, drips from the blades and strings them together.
    pub fn weaver(&self, k: &mut Kit) {
        let (h, alive, fury) = (self.h, self.alive, self.fury);
        let pulse = self.beat(0.85);
        let core = self.at("Core");
        let gain = 0.36 + 0.95 * pulse + 0.85 * fury;
        self.flame(k, core, h * 0.03, gain, [[1., 0.045, 0.075], [1., 0.55, 0.46]], 3.);
        let turn = (self.m.t * (self.m.duration * 0.85).round().max(1.)).fract();
        for i in 0..3 {
            let n = i as f32;
            let run = (-((turn - 0.14 - n * 0.09) / 0.1).powi(2)).exp();
            let c = ink(BLOOD, (0.4 + 1.7 * run + 0.55 * fury) * alive);
            k.ribbon(self.on("Seam", i), self.on("Seam", i + 1), h * 0.0095, c, 0.2, 0.2);
            let crown = self.on("Crown", i);
            self.flame(k, crown, h * 0.0125, 0.5 + 0.9 * fury, [[1., 0.07, 0.09], [1., 0.6, 0.5]], n + 5.)
        }
        for i in 0..2 {
            self.blade(k, i)
        }
        let sac = self.at("Sac");
        self.drip(k, sac, 21., 1.15, h * 0.0165, GORE);
        self.drip(k, self.on("Seam", 3), 24., 1.6, h * 0.012, GORE);
        self.drip(k, add(sac, mul(self.side, h * 0.05)), 27., 0.95, h * 0.011, GORE);
        for (q, u, s, e) in self.rise::<8>(k, sac, h * 0.13, h * 0.085, 2.2, 31.) {
            let q = add(q, mul(self.side, (noise(e + 4.) - 0.5) * h * 0.52));
            let q = add(q, mul(self.forward, (noise(e + 14.) - 0.5) * h * 0.4));
            let q = [q[0], q[1] - h * 0.12, q[2]];
            k.dust(q, s * (1.2 + 1.6 * u) * alive, e + 40., 0.22 + 0.78 * u, [0.15, 0.012, 0.02])
        }
        for (q, u, s, _) in self.rise::<6>(k, core, h * 0.12, h * 0.004, 1.6, 51.) {
            k.spark(q, s, (1.2 + 2.2 * fury) * alive * (1. - u), [1., 0.07, 0.08], 1.5)
        }
        if k.alone {
            k.light(core, [0.91, 0.013, 0.041], (1. + 1.7 * pulse + 0.8 * fury) * alive, h * 0.55)
        }
    }
    fn blade(&self, k: &mut Kit, i: i32) {
        let (h, n) = (self.h, i as f32);
        let (blade, tip, rag) = (self.on("Blade", i), self.on("Tip", i), self.on("Rag", i));
        self.drip(k, tip, n + 1., 1.45, h * 0.0135, GORE);
        self.drip(k, tip, n + 7., 1.05, h * 0.0095, GORE);
        self.drip(k, rag, n + 3., 1.7, h * 0.009, GORE);
        self.drip(k, rag, n + 13., 1.25, h * 0.007, GORE);
        for j in 0..k.many(3, 1) {
            let to = if j == 1 { rag } else { self.on("Crown", i + 1) };
            let e = j as f32;
            let sag = h * (0.028 + 0.022 * e) * (1. - 0.7 * self.fury);
            let turns = self.m.t * (self.m.duration * 0.6).round();
            let sway = h * 0.012 * (TAU * (turns + e * 0.37 + n * 0.5)).sin();
            let path = |u: f32| {
                let w = (PI * u).sin();
                let q = add(mix(blade, to, u), mul(self.forward, (sway - e * h * 0.01) * w));
                [q[0], q[1] - sag * w, q[2]]
            };
            let c = ink([1., 0.16, 0.15], (0.34 + 0.55 * self.fury) * self.alive);
            k.trail(&path, k.many(8, 3), h * 0.0026, c, 0.35)
        }
    }
    /// Three throats smoke out of step round a crystal that drinks light; cold smoke pools round the claws.
    pub fn dragon(&self, k: &mut Kit) {
        let (h, alive, fury, t) = (self.h, self.alive, self.fury, self.m.t);
        let back = mul(self.forward, -1.);
        let charge = 0.62 + 1.5 * fury;
        let breathe = 0.5 + 0.5 * (TAU * t * (self.m.duration * 0.42).round()).sin();
        for i in 0..6 {
            let (p, n) = (self.on("Eye", i), i as f32);
            let r = h * if i < 2 { 0.0125 } else { 0.0105 };
            self.flame(k, p, r * 1.5, charge * 1.15, [SOUL, [0.93, 0.77, 1.]], n + 2.);
            self.trail(k, p, r, SOUL, charge, n * 1.9)
        }
        self.throats(k, charge, breathe);
        for i in 0..2 {
            k.spark(self.on("Neck", i), h * 0.052, (0.26 + 0.14 * breathe + 0.6 * fury) * alive, SOUL, 1.)
        }
        let heart = self.at("Core");
        self.flame(k, heart, h * 0.032, 0.55 + 0.45 * breathe + 1.6 * fury, [SOUL, [0.9, 0.72, 1.]], 11.);
        for i in 0..k.many(9, 4) {
            let i = i as f32;
            let u = self.phase(1.3, i + 71.);
            let w = i * 2.399 + u * 2.;
            let r = h * 0.15 * (1. - u) * (0.6 + 0.6 * noise(i));
            let q = add(heart, add(mul(self.side, w.cos() * r), mul(self.forward, h * 0.03 + r * 0.35)));
            k.spark(add(q, [0., w.sin() * r, 0.]), h * 0.004, 2.4 * charge * alive * (PI * u).sin(), SOUL, 1.6)
        }
        for (i, name) in ["Back0", "Back1", "Neck0", "Neck1"].into_iter().enumerate() {
            let c = ink([0.33, 0.075, 0.86], 0.62 + 0.7 * fury);
            let long = h * (0.13 + 0.05 * fury);
            self.lick::<3>(k, self.at(name), [long, h * 0.07], [1.05, i as f32 * 9. + 70.], c, mul(back, 1.1))
        }
        for (i, name) in ["Back0", "Back1", "Tail"].into_iter().enumerate() {
            let n = i as f32;
            for (q, u, s, e) in self.rise::<3>(k, self.at(name), h * 0.17, h * 0.055, 2.4, n * 29. + 7.) {
                let q = add(q, mul(back, h * 0.12 * u));
                k.vapour(q, s * (0.8 + 1.6 * u) * alive, n * 7. + e + 20., 0.28 + 0.72 * u, [0.06, 0.028, 0.105])
            }
        }
        for i in 0..k.many(8, 4) {
            let i = i as f32;
            let u = self.phase(2.4, i * 3. + 9.);
            let q = k.around(self.fig.p, i * 2.399, h * (0.18 + 0.22 * u), h * 0.03);
            k.dust(q, h * (0.13 + 0.12 * u) * alive, i + 60., 0.2 + 0.8 * u, [0.05, 0.024, 0.088])
        }
        if k.alone {
            let p = add(heart, mul(self.forward, h * 0.1));
            k.light(p, [0.33, 0.089, 1.], (2.2 + 1.3 * breathe + 9. * fury) * alive, h * 0.95)
        }
    }
    fn throats(&self, k: &mut Kit, charge: f32, breathe: f32) {
        let (h, alive, fury, t) = (self.h, self.alive, self.fury, self.m.t);
        for i in 0..3 {
            let (p, n) = (self.on("Maw", i), i as f32);
            let late = 0.092 * n;
            let hot = if self.m.clip == 3 { bell(t, 0.12 + late, 0.35 + late, 0.42 + late, 0.56 + late) } else { fury };
            k.spark(p, h * 0.06, (0.17 + 0.12 * breathe + 0.55 * hot) * alive, SOUL, 1.);
            for (q, u, s, e) in self.rise::<4>(k, p, h * 0.15, h * 0.042, 1.7, n * 19. + 6.) {
                let q = add(q, mul(self.forward, h * 0.05 * u));
                k.vapour(q, s * (0.7 + 1.7 * u) * alive, n * 9. + e, 0.2 + 0.8 * u, [0.105, 0.036, 0.18])
            }
            for (q, u, s, _) in self.rise::<3>(k, p, h * 0.13, h * 0.004, 1.2, n * 23. + 41.) {
                k.spark(q, s, 2.3 * charge * alive * (1. - u), SOUL, 1.6)
            }
        }
    }
    /// Boils swell, split and run. The crate on his back never stops fuming, and the flies know it.
    pub fn jailer(&self, k: &mut Kit) {
        let (h, alive, fury) = (self.h, self.alive, self.fury);
        let c = [0.53, 1., 0.047];
        for i in 0..6 {
            let (p, n) = (self.on("Boil", i), i as f32);
            let u = self.phase(2.1, n * 5. + 1.);
            let swell = ease(u / 0.62) * (1. - ease((u - 0.66) / 0.07));
            let s = h * (0.021 + 0.012 * noise(n + 3.)) * (0.35 + 0.65 * swell) * alive;
            k.put(Stone::Gob, p, [s, s * 0.92, s], [n * 1.3, n * 0.7, 0.304], 0.89);
            k.spark(p, h * 0.03, (0.1 + 0.22 * swell + 0.2 * fury) * alive, c, 1.);
            self.split(k, p, n, (u - 0.66) / 0.32)
        }
        let (belly, chin, maw) = (self.on("Drip", 0), self.on("Drip", 1), self.at("Maw"));
        let beads = [
            (belly, 2., 1.15, 0.0165),
            (add(belly, mul(self.side, h * 0.03)), 12., 1.6, 0.0115),
            (chin, 5., 1.35, 0.015),
            (chin, 16., 0.95, 0.008),
            (maw, 8., 1.7, 0.007),
        ];
        for (p, seed, life, size) in beads {
            self.drip(k, p, seed, life, h * size, SLIME)
        }
        for i in 0..3 {
            let n = i as f32;
            for (q, u, s, e) in self.rise::<4>(k, self.on("Crate", i), h * 0.19, h * 0.06, 2.3, n * 31. + 3.) {
                k.dust(q, s * (1. + 2.4 * u) * alive, n * 11. + e, 0.2 + 0.8 * u, [0.115, 0.15, 0.03])
            }
        }
        let nest = self.on("Crate", 1);
        for n in 0..k.many(13, 4) {
            let i = n as f32;
            let turns = (self.m.duration * (0.35 + 0.3 * noise(i + 5.))).round().max(1.);
            let w = TAU * (self.m.t * turns + noise(i));
            let r = h * (0.07 + 0.13 * noise(i + 9.));
            let ahead = (w * if n % 2 == 1 { 1. } else { 2. } + i).cos() * r;
            let up = h * (0.02 + 0.12 * noise(i + 21.)) + r * 0.35 * (w * 2. + i).sin();
            let q = add(add(nest, mul(self.side, w.sin() * r * 1.25)), mul(self.forward, ahead));
            k.leaf(add(q, [0., up, 0.]), h * 0.0105 * alive, i * 3. + 1., w * 3. + i, 0.05, [0.012, 0.013, 0.01])
        }
        k.spark(maw, h * 0.05, (0.1 + 0.8 * fury) * alive, c, 1.);
        if k.alone {
            let p = add(self.on("Boil", 0), mul(self.side, h * 0.06));
            k.light(p, [0.49, 0.9, 0.02], (0.9 + 1.6 * fury) * alive, h * 0.6)
        }
    }
    /// A boil that has burst: drops thrown out of it and a breath of rot.
    fn split(&self, k: &mut Kit, p: P3, n: f32, v: f32) {
        if v <= 0. || v >= 1. {
            return;
        }
        let h = self.h;
        for j in 0..k.many(5, 2) {
            let j = j as f32;
            let off = add(
                mul(self.side, (j * 2.399 + n).sin() * h * 0.055 * v),
                mul(self.forward, h * (0.02 + 0.05 * noise(j + n)) * v),
            );
            let up = h * (0.075 * v - 0.17 * v * v) * (0.7 + 0.6 * noise(j));
            k.drop(add(add(p, off), [0., up, 0.]), h * 0.0062 * (1. - v), v, SLIME)
        }
        let q = add(p, [0., h * 0.05 * v, 0.]);
        k.vapour(q, h * 0.075 * (1. + v) * self.alive, n + 9., 0.2 + 0.8 * v, [0.2, 0.29, 0.05])
    }
    fn at(&self, name: &str) -> P3 {
        self.fig.on(name).unwrap_or(self.fig.p)
    }
}
