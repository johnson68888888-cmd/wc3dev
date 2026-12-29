//! Ambient light and wounds anchored to the horde bodies.
mod emissions;
use super::{
    super::storm::Figure,
    body::facing,
    brood::{AMBER, SILK},
    kit::*,
    prelate::{DEEP, FIRE, GOLD},
};
use crate::{
    deeds::show::{
        dread::{self, Dread},
        storm::{P3, TAU, add, mul},
    },
    model::DT,
};
pub(super) const EMBER: Hue = [1., 0.31, 0.045];
pub(super) const SOUL: Hue = [0.56, 0.17, 1.];
pub(super) const GORE: Hue = [0.3, 0.01, 0.014];

/// Where the body is in its clip.
pub struct Mood {
    pub t: f32,
    /// Seconds since he fell.
    pub age: f32,
    pub duration: f32,
    /// Clip as the web counts them: idle, walk, swing, cast; from 4 on the great moves of those who have more, or his
    /// death when `dead`.
    pub clip: usize,
    pub dead: bool,
    pub wound: f32,
    pub stage: u32,
}
pub struct Aura<'a> {
    pub fig: &'a Figure<'a>,
    pub m: &'a Mood,
    pub h: f32,
    pub forward: P3,
    pub side: P3,
    pub wind: P3,
    pub alive: f32,
    pub fury: f32,
}
/// Of what each is, how far and how high it goes to his height, and how strong it is while he stands.
const STANDS: [(&str, Dread, [f32; 2], f32); 10] = [
    ("F02", Dread::Ember, [0.62, 0.36], 1.),
    ("F04", Dread::Blood, [0.72, 0.3], 1.),
    ("F06", Dread::Soul, [0.78, 0.4], 1.),
    ("F08", Dread::Plague, [0.66, 0.28], 1.),
    ("father", Dread::Grief, [0.62, 0.36], 1.),
    ("E02", Dread::Ember, [0.5, 0.26], 0.7),
    ("E04", Dread::Blood, [0.55, 0.22], 0.7),
    ("E06", Dread::Soul, [0.52, 0.32], 0.75),
    ("C01", Dread::Ember, [0.52, 0.3], 0.8),
    ("C02", Dread::Amber, [0.54, 0.24], 0.75),
];
fn stand(k: &mut Kit, id: &str, fig: &Figure, h: f32, m: &Mood) {
    if let Some(&(_, of, [reach, high], power)) = STANDS.iter().find(|s| s.0 == id) {
        let alive = if m.dead { 1. - ease((m.t - 0.12) / 0.5) } else { 1. };
        let lit = 1. + if m.clip > 1 && !m.dead { 0.35 * bell(m.t, 0.05, 0.3, 0.6, 0.95) } else { 0. };
        let row = fig.frame();
        let p = [fig.p[0], k.floor(fig.p[0], fig.p[2]), fig.p[2]];
        dread::stand(&mut k.dreads, of, p, [reach * h, high * h], power * alive * lit, [row[13] / DT, row[14] / DT])
    }
}
pub fn draw(k: &mut Kit, id: &str, fig: &Figure, h: f32, yaw: f32, m: &Mood) {
    stand(k, id, fig, h, m);
    if id == "father" {
        if m.dead {
            return super::passing::draw(k, fig, h, yaw, m.age);
        }
        return super::father::regalia(k, fig, h, m, 1.);
    }
    if id == "king" {
        return super::king::idle(k, fig, h, m, m.stage);
    }
    if !matches!(id, "E02" | "E04" | "E06" | "C01" | "C02" | "F02" | "F04" | "F06" | "F08")
        || !["Eye0", "Rivet0", "Dome", "Sun0", "Core", "Boil0"].iter().any(|name| fig.has(name))
    {
        return;
    }
    let alive = if m.dead { 1. - ease((m.t - 0.12) / 0.5) } else { 1. };
    if alive <= 0.01 {
        return;
    }
    let (forward, side) = facing(yaw);
    let hit = match (id, m.clip) {
        ("E06", _) => 0.383,
        ("F04", 3) => 0.465,
        ("F04", _) => 0.38,
        ("F06", 3) => 0.4,
        _ => 0.46,
    };
    let fury = match m.clip {
        2 | 3 => bell(m.t, 0.05, hit - 0.1, hit + 0.02, hit + 0.34) * if m.clip == 3 { 1. } else { 0.62 },
        _ => 0.,
    };
    let wind = mul(forward, if m.clip == 1 { -1. } else { -0.22 });
    let a = Aura { fig, m, h, forward, side, wind, alive, fury };
    match id {
        "E02" => a.guard(k),
        "E04" => a.hunter(k),
        "C01" => a.prelate(k),
        "C02" => a.brood(k),
        "F02" => a.crown(k),
        "F04" => a.weaver(k),
        "F06" => a.dragon(k),
        "F08" => a.jailer(k),
        _ => a.siren(k),
    }
}
impl Aura<'_> {
    /// The rivets driven through the bone are still hot, the hotter the less life is left. Blood runs off the heads.
    fn guard(&self, k: &mut Kit) {
        let (h, alive, fury, wound) = (self.h, self.alive, self.fury, self.m.wound);
        for i in 0..4 {
            let (p, n) = (self.on("Rivet", i), i as f32);
            let g = 0.42 + 0.9 * fury + 1.2 * wound;
            self.flame(k, p, h * 0.0125, g, [EMBER, [1., 0.74, 0.4]], n + 4.);
            for (q, u, s, _) in self.rise::<2>(k, p, h * 0.13, h * 0.0042, 1.3, n * 7. + 4.) {
                k.spark(q, s, 1.9 * g * alive * (1. - u), EMBER, 1.5)
            }
            let long = h * 0.055 * (1. + fury + 0.8 * wound);
            let c = ink(EMBER, 0.45 + 0.6 * fury + 0.6 * wound);
            self.lick::<1>(k, p, [long, h * 0.028], [0.8, n * 5. + 2.], c, self.wind)
        }
        for i in 0..k.many(3, 1) {
            let n = i as f32;
            self.drip(k, self.on("Head", i), n * 3. + 1., 1.1 + 0.27 * n, h * 0.0125, GORE)
        }
        k.spark(self.on("Head", 0), h * 0.05, 0.75 * fury * alive, EMBER, 1.);
        let chest = self.fig.on("Chest").unwrap_or(self.fig.p);
        for (q, u, s, n) in self.rise::<2>(k, chest, h * 0.12, h * 0.05, 1.8, 71.) {
            let q = add(q, mul(self.forward, h * 0.05));
            k.vapour(q, s * (0.7 + 1.6 * u) * alive, n + 4., 0.35 + 0.65 * u, [0.15, 0.075, 0.055])
        }
    }
    /// Two throats breathe out of step: hot fog, then strings of bloody spit.
    fn hunter(&self, k: &mut Kit) {
        let (h, alive, fury) = (self.h, self.alive, self.fury);
        for i in 0..4 {
            let (p, n) = (self.on("Eye", i), i as f32);
            self.flame(k, p, h * 0.0135, 0.75 + 1.1 * fury, [[1., 0.045, 0.03], [1., 0.62, 0.45]], n);
            self.trail(k, p, h * 0.0078, [1., 0.05, 0.035], 0.45 + 0.7 * fury, n * 2.)
        }
        for i in 0..2 {
            let (p, n) = (self.on("Maw", i), i as f32);
            let u = (self.m.t * (self.m.duration / 1.25).round().max(1.) + n * 0.46).fract();
            for j in 0..k.many(4, 2) {
                let e = j as f32;
                let v = u - e * 0.07;
                if !(0. ..=0.72).contains(&v) {
                    continue;
                }
                let off = h * 0.035 * (noise(e + n * 4.) - 0.5);
                let q = add(add(p, mul(self.forward, h * (0.075 + 0.23 * v))), mul(self.side, off));
                let q = [q[0], q[1] + h * (-0.03 + 0.12 * v * v), q[2]];
                k.dust(q, h * (0.022 + 0.105 * v) * alive, n * 5. + e, 0.4 + 0.85 * v, [0.105, 0.07, 0.066])
            }
            self.drip(k, p, n * 4. + 2., 1.25 + 0.3 * n, h * 0.0095, GORE);
            let q = add(p, mul(self.side, h * 0.022));
            self.drip(k, q, n * 4. + 9., 0.95 + 0.2 * n, h * 0.0068, [0.24, 0.055, 0.05]);
            k.spark(p, h * 0.06, 0.55 * fury * alive, [1., 0.05, 0.035], 1.)
        }
    }
    /// The seam down his chest breathes, embers rise from the train and the ruby never quite goes out.
    fn prelate(&self, k: &mut Kit) {
        let (h, alive, fury, wound) = (self.h, self.alive, self.fury, self.m.wound);
        for i in 0..3 {
            let (p, n) = (self.on("Seam", i), i as f32);
            let glow = (0.3 + 0.7 * fury + 0.5 * wound) * alive * self.flick(n, 7.);
            k.spark(p, h * 0.045, glow, FIRE, 1.7);
            let c = ink(FIRE, 0.4 + 0.6 * fury + 0.5 * wound);
            self.lick::<1>(k, p, [h * 0.05 * (1. + fury), h * 0.03], [0.9, n * 5. + 3.], c, self.wind);
            let hem = add(self.on("Hem", i), mul(self.side, 0.02));
            let c = ink(DEEP, 0.55 + 0.5 * fury);
            self.lick::<2>(k, hem, [h * 0.075 * (1. + 0.6 * fury), h * 0.05], [1., n * 7. + 60.], c, self.wind);
            for (q, u, s, _) in self.rise::<2>(k, hem, h * 0.2, h * 0.0045, 1.7, n * 13. + 5.) {
                k.spark(q, s, 1.6 * alive * (1. - u), FIRE, 1.4)
            }
        }
        for i in 0..2 {
            let n = i as f32;
            self.flame(k, self.on("Eye", i), h * 0.008, 0.9 + fury, [FIRE, [1., 0.72, 0.4]], n);
            let c = ink(DEEP, 0.4 + 0.7 * fury);
            self.lick::<1>(k, self.on("Arm", i), [h * 0.06 * (0.6 + fury), h * 0.03], [0.8, n * 9. + 11.], c, self.wind)
        }
        let gem = self.fig.on("Gem").unwrap_or(self.fig.p);
        let c = ink(FIRE, 0.55 + 0.6 * fury);
        self.lick::<3>(k, gem, [h * 0.12 * (0.8 + fury), h * 0.07], [0.85, 40.], c, self.wind);
        for (q, u, s, _) in self.rise::<3>(k, gem, h * 0.26, h * 0.005, 1.4, 21.) {
            k.spark(q, s, 1.8 * alive * (1. - u), GOLD, 1.5)
        }
    }
    /// Two strokes to a beat, `n` beats a second.
    pub fn beat(&self, n: f32) -> f32 {
        let u = (self.m.t * (self.m.duration * n).round().max(1.)).fract();
        (-((u - 0.12) / 0.07).powi(2)).exp() + 0.62 * (-((u - 0.34) / 0.09).powi(2)).exp()
    }
    /// Venom gathers on the points and falls, the sigils pulse like a second heart, threads trail from the rags.
    fn brood(&self, k: &mut Kit) {
        let (h, alive, fury) = (self.h, self.alive, self.fury);
        let pulse = self.beat(0.8);
        let turns = (self.m.duration * 0.5).round().max(1.);
        for i in 0..2 {
            let n = i as f32;
            k.spark(self.on("Sigil", i), h * 0.05, (0.22 + 0.5 * pulse + 0.6 * fury) * alive, AMBER, 1.6);
            let tip = self.on("Tip", i);
            self.drip(k, tip, n * 5. + 1., 1.3 + 0.3 * n, h * 0.011, [0.46, 0.22, 0.02]);
            k.spark(tip, h * 0.028, (0.35 + 1.1 * fury) * alive * self.flick(n, 7.), AMBER, 1.);
            if fury > 0.05 {
                self.trail(k, tip, h * 0.008, AMBER, 0.9 * fury, n * 3.)
            }
            for (q, u, s, e) in self.rise::<2>(k, self.on("Wrist", i), h * 0.1, h * 0.03, 1.9, n * 11. + 3.) {
                k.vapour(q, s * (0.7 + 1.5 * u) * alive, e + n * 4., 0.3 + 0.7 * u, [0.13, 0.085, 0.035])
            }
            let from = self.on("Rag", i);
            for j in [0., 1.] {
                let path = |f: f32| {
                    let w = TAU * (self.m.t * turns + f * 0.5) + j * 2. + n;
                    let q = add(from, mul(self.wind, h * 0.16 * f));
                    add(q, [w.sin() * 0.07 * f, -h * 0.09 * f + w.cos() * 0.05 * f, w.cos() * 0.07 * f])
                };
                k.trail(&path, 6, 0.016, ink(SILK, 0.5 * alive), 0.7)
            }
        }
        let dome = self.fig.on("Dome").unwrap_or(self.fig.p);
        k.spark(dome, h * 0.085, (0.16 + 0.4 * fury) * alive * self.flick(7., 3.), AMBER, 1.)
    }
    /// The voice is held in the gem. It leaks from the eyes, the collar and the hem of the cloak.
    fn siren(&self, k: &mut Kit) {
        let (h, alive, fury) = (self.h, self.alive, self.fury);
        let hum = 0.5 + 0.5 * (TAU * self.m.t * (self.m.duration * 0.55).round()).sin();
        let gem = self.fig.on("Gem").unwrap_or(self.fig.p);
        self.flame(k, gem, h * 0.019, 0.65 + 0.4 * hum + 1.7 * fury, [SOUL, [0.95, 0.74, 1.]], 3.);
        for i in 0..2 {
            let (p, n) = (self.on("Eye", i), i as f32);
            self.flame(k, p, h * 0.0085, 0.8 + 1.2 * fury, [SOUL, [0.95, 0.8, 1.]], n + 7.);
            self.trail(k, p, h * 0.0062, SOUL, 0.6 + 0.9 * fury, n * 2.3);
            let glow = (0.35 + 0.9 * fury) * alive * self.flick(n, 4.);
            k.spark(self.on("Collar", i), h * 0.022, glow, SOUL, 1.);
            let palm = self.on("Palm", i);
            k.spark(palm, h * 0.034, (0.22 + 0.9 * fury) * alive, SOUL, 1.);
            for (q, u, s, _) in self.rise::<3>(k, palm, h * 0.12, h * 0.004, 1.2, n * 13. + 3.) {
                k.spark(q, s, (1.5 + 1.8 * fury) * alive * (1. - u), SOUL, 1.5)
            }
        }
        for i in 0..4 {
            let (p, n) = (self.on("Hem", i), i as f32);
            let c = ink([0.42, 0.11, 0.95], 0.5 + 0.6 * fury);
            self.lick::<2>(k, p, [h * 0.085 * (1. + 0.6 * fury), h * 0.045], [1.1, n * 7. + 30.], c, self.wind);
            for (q, u, s, e) in self.rise::<3>(k, p, h * 0.17, h * 0.052, 2.1, n * 17. + 4.) {
                k.vapour(q, s * (0.8 + 1.7 * u) * alive, n * 6. + e, 0.3 + 0.7 * u, [0.09, 0.036, 0.15])
            }
        }
        for j in 0..k.many(3, 1) {
            // Loose threads of sound circle the throat, always broken.
            let n = j as f32;
            let w0 = TAU * (self.m.t * (self.m.duration * 0.5).round().max(1.) + n * 0.37);
            let r = h * (0.105 + 0.032 * n + 0.05 * fury);
            let path = |u: f32| {
                let w = w0 + u * 1.7;
                let q = add(gem, add(mul(self.side, w.cos() * r), mul(self.forward, w.sin() * r * 0.8)));
                [q[0], q[1] + h * (0.02 * n - 0.01 + 0.016 * (w * 3. + n).sin()), q[2]]
            };
            let c = ink(SOUL, (0.75 - 0.16 * n + 1.2 * fury) * alive);
            k.trail(&path, k.many(10, 4), h * 0.004, c, 0.95)
        }
    }
}
