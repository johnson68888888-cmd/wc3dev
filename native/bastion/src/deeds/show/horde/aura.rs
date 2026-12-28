//! What the three elites give off by themselves in every action: hot rivets, blood, breath, soul fire. Every source is a
//! point of the body. The horde's elite-aura and oak-aura of the web game.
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
const EMBER: Hue = [1., 0.31, 0.045];
const SOUL: Hue = [0.56, 0.17, 1.];
const GORE: Hue = [0.3, 0.01, 0.014];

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
    pub fn on(&self, name: &str, i: i32) -> P3 {
        self.fig.on(&format!("{name}{i}")).unwrap_or(self.fig.p)
    }
    /// A loop that runs a whole number of times in the clip, so that nothing pops where it closes.
    pub fn phase(&self, life: f32, seed: f32) -> f32 {
        (self.m.t * (self.m.duration / life).round().max(1.) + noise(seed * 7.31 + 3.)).fract()
    }
    pub fn flick(&self, seed: f32, n: f32) -> f32 {
        let (t, d) = (self.m.t * TAU, self.m.duration * n);
        0.72 + 0.28 * (t * (d / TAU).round() + seed * 2.4).sin() * (t * (d / 3.7).round() + seed).cos()
    }
    #[allow(clippy::too_many_arguments)]
    pub fn flame(&self, k: &mut Kit, p: P3, r: f32, gain: f32, c: Hue, hot: Hue, seed: f32) {
        let g = gain * self.alive * self.flick(seed, 7.);
        k.spark(p, r * 1.9, 0.2 * g, c, 1.);
        k.spark(p, r * 0.62, 0.85 * g, c, 1.);
        k.spark(p, r * 0.2, 1.5 * g, hot, 1.)
    }
    /// Embers or wisps that leave a point and lean with the wind of the march: place, age, size and number of each.
    #[allow(clippy::too_many_arguments)]
    pub fn rise(
        &self,
        k: &Kit,
        p: P3,
        n: i32,
        reach: f32,
        size: f32,
        life: f32,
        seed: f32,
    ) -> Vec<(P3, f32, f32, f32)> {
        let count = if k.solo { n } else { (n as f32 * 0.4).ceil() as i32 };
        let one = |i: i32| {
            let i = i as f32;
            let u = self.phase(life * (0.8 + 0.4 * noise(i + seed)), i + seed);
            let g = noise(i * 3. + seed);
            let w = TAU * (g + u * 0.55);
            let off = (w.sin() * (0.06 + 0.22 * u) + 0.1 * (g - 0.5)) * reach;
            let q = add(add(p, mul(self.side, off)), mul(self.wind, u * u * reach * 0.8));
            ([q[0], q[1] + reach * u * (0.75 + 0.5 * g), q[2]], u, size * (0.6 + 0.8 * g), i)
        };
        (0..count).map(one).collect()
    }
    /// A bead swells on the lip, then drops and rings the ground.
    pub fn drip(&self, k: &mut Kit, p: P3, seed: f32, life: f32, size: f32, c: Hue) {
        const HANG: f32 = 0.44;
        let u = self.phase(life, seed);
        if u < HANG {
            let s = ease(u / HANG);
            return k.drop([p[0], p[1] - size * s * 1.3, p[2]], size * (0.35 + 0.65 * s) * self.alive, 0.05, c);
        }
        let secs = (u - HANG) * life;
        let floor = k.floor(p[0], p[2]);
        let y = p[1] - 4.9 * secs * secs - size;
        if y > floor + 0.04 {
            let long = 1.5 + (secs * 9.).min(3.);
            return k.fling([p[0], y, p[2]], [0., -1., 0.], size * 0.8 * self.alive, long, c);
        }
        let v = (secs - ((p[1] - floor).max(0.) / 4.9).sqrt()) / 0.3;
        for i in 0..if v < 1. { k.many(4, 2) } else { 0 } {
            let w = i as f32 * 2.399 + seed;
            let out = size * 7. * v;
            let q = [p[0] + w.sin() * out, floor + 0.05 + size * 9. * v * (1. - v), p[2] + w.cos() * out];
            k.drop(q, size * 0.55 * (1. - v) * self.alive * 0.8, v, c)
        }
    }
    #[allow(clippy::too_many_arguments)]
    pub fn lick(&self, k: &mut Kit, p: P3, n: i32, long: f32, wide: f32, life: f32, seed: f32, c: Hue, lean: P3) {
        let count = if k.solo { n } else { (n as f32 * 0.4).ceil() as i32 };
        for i in 0..count {
            let i = i as f32;
            let u = self.phase(life * (0.8 + 0.4 * noise(i + seed)), i + seed);
            let g = noise(i * 5. + seed);
            let q = add(p, mul(self.side, (g - 0.5) * wide * 0.7));
            k.tongue(q, long * (0.65 + 0.6 * g), wide, u, seed + i * 3.7, ink(c, self.alive), lean)
        }
    }
    /// Fire drawn back from an eye along the skull.
    pub fn trail(&self, k: &mut Kit, p: P3, r: f32, c: Hue, gain: f32, seed: f32) {
        let back = mul(self.forward, -1.);
        self.lick(k, p, 2, r * 7.5, r * 3.6, 0.7, seed * 3. + 40., ink(c, 0.85 * gain), mul(back, 1.5));
        let turns = self.m.t * (self.m.duration * 1.7).round();
        let path = |u: f32| {
            let high = r * (2.6 * u * u + 0.8 * u * (TAU * (turns - u * 0.9) + seed).sin());
            let off = r * 0.8 * u * (TAU * (turns - u * 0.7) + seed * 1.7).sin();
            add(add(p, mul(back, u * r * 6.5)), add(mul(self.side, off), [0., high, 0.]))
        };
        k.curve(&path, 0., 1., k.many(7, 3), r * 0.95, ink(c, 1.35 * gain * self.alive), 0., 0.96)
    }
    /// The rivets driven through the bone are still hot, the hotter the less life is left. Blood runs off the heads.
    fn guard(&self, k: &mut Kit) {
        let (h, alive, fury, wound) = (self.h, self.alive, self.fury, self.m.wound);
        for i in 0..4 {
            let (p, n) = (self.on("Rivet", i), i as f32);
            let g = 0.42 + 0.9 * fury + 1.2 * wound;
            self.flame(k, p, h * 0.0125, g, EMBER, [1., 0.74, 0.4], n + 4.);
            for (q, u, s, _) in self.rise(k, p, 2, h * 0.13, h * 0.0042, 1.3, n * 7. + 4.) {
                k.spark(q, s, 1.9 * g * alive * (1. - u), EMBER, 1.5)
            }
            let long = h * 0.055 * (1. + fury + 0.8 * wound);
            let c = ink(EMBER, 0.45 + 0.6 * fury + 0.6 * wound);
            self.lick(k, p, 1, long, h * 0.028, 0.8, n * 5. + 2., c, self.wind)
        }
        for i in 0..k.many(3, 1) {
            let n = i as f32;
            self.drip(k, self.on("Head", i), n * 3. + 1., 1.1 + 0.27 * n, h * 0.0125, GORE)
        }
        k.spark(self.on("Head", 0), h * 0.05, 0.75 * fury * alive, EMBER, 1.);
        let chest = self.fig.on("Chest").unwrap_or(self.fig.p);
        for (q, u, s, n) in self.rise(k, chest, 2, h * 0.12, h * 0.05, 1.8, 71.) {
            let q = add(q, mul(self.forward, h * 0.05));
            k.vapour(q, s * (0.7 + 1.6 * u) * alive, n + 4., 0.35 + 0.65 * u, [0.15, 0.075, 0.055])
        }
    }
    /// Two throats breathe out of step: hot fog, then strings of bloody spit.
    fn hunter(&self, k: &mut Kit) {
        let (h, alive, fury) = (self.h, self.alive, self.fury);
        for i in 0..4 {
            let (p, n) = (self.on("Eye", i), i as f32);
            self.flame(k, p, h * 0.0135, 0.75 + 1.1 * fury, [1., 0.045, 0.03], [1., 0.62, 0.45], n);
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
            self.lick(k, p, 1, h * 0.05 * (1. + fury), h * 0.03, 0.9, n * 5. + 3., c, self.wind);
            let hem = add(self.on("Hem", i), mul(self.side, 0.02));
            let c = ink(DEEP, 0.55 + 0.5 * fury);
            self.lick(k, hem, 2, h * 0.075 * (1. + 0.6 * fury), h * 0.05, 1., n * 7. + 60., c, self.wind);
            for (q, u, s, _) in self.rise(k, hem, 2, h * 0.2, h * 0.0045, 1.7, n * 13. + 5.) {
                k.spark(q, s, 1.6 * alive * (1. - u), FIRE, 1.4)
            }
        }
        for i in 0..2 {
            let n = i as f32;
            self.flame(k, self.on("Eye", i), h * 0.008, 0.9 + fury, FIRE, [1., 0.72, 0.4], n);
            let c = ink(DEEP, 0.4 + 0.7 * fury);
            self.lick(k, self.on("Arm", i), 1, h * 0.06 * (0.6 + fury), h * 0.03, 0.8, n * 9. + 11., c, self.wind)
        }
        let gem = self.fig.on("Gem").unwrap_or(self.fig.p);
        let c = ink(FIRE, 0.55 + 0.6 * fury);
        self.lick(k, gem, 3, h * 0.12 * (0.8 + fury), h * 0.07, 0.85, 40., c, self.wind);
        for (q, u, s, _) in self.rise(k, gem, 3, h * 0.26, h * 0.005, 1.4, 21.) {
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
            for (q, u, s, e) in self.rise(k, self.on("Wrist", i), 2, h * 0.1, h * 0.03, 1.9, n * 11. + 3.) {
                k.vapour(q, s * (0.7 + 1.5 * u) * alive, e + n * 4., 0.3 + 0.7 * u, [0.13, 0.085, 0.035])
            }
            let from = self.on("Rag", i);
            for j in [0., 1.] {
                let path = |f: f32| {
                    let w = TAU * (self.m.t * turns + f * 0.5) + j * 2. + n;
                    let q = add(from, mul(self.wind, h * 0.16 * f));
                    add(q, [w.sin() * 0.07 * f, -h * 0.09 * f + w.cos() * 0.05 * f, w.cos() * 0.07 * f])
                };
                k.curve(&path, 0., 1., 6, 0.016, ink(SILK, 0.5 * alive), 0., 0.7)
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
        self.flame(k, gem, h * 0.019, 0.65 + 0.4 * hum + 1.7 * fury, SOUL, [0.95, 0.74, 1.], 3.);
        for i in 0..2 {
            let (p, n) = (self.on("Eye", i), i as f32);
            self.flame(k, p, h * 0.0085, 0.8 + 1.2 * fury, SOUL, [0.95, 0.8, 1.], n + 7.);
            self.trail(k, p, h * 0.0062, SOUL, 0.6 + 0.9 * fury, n * 2.3);
            let glow = (0.35 + 0.9 * fury) * alive * self.flick(n, 4.);
            k.spark(self.on("Collar", i), h * 0.022, glow, SOUL, 1.);
            let palm = self.on("Palm", i);
            k.spark(palm, h * 0.034, (0.22 + 0.9 * fury) * alive, SOUL, 1.);
            for (q, u, s, _) in self.rise(k, palm, 3, h * 0.12, h * 0.004, 1.2, n * 13. + 3.) {
                k.spark(q, s, (1.5 + 1.8 * fury) * alive * (1. - u), SOUL, 1.5)
            }
        }
        for i in 0..4 {
            let (p, n) = (self.on("Hem", i), i as f32);
            let c = ink([0.42, 0.11, 0.95], 0.5 + 0.6 * fury);
            self.lick(k, p, 2, h * 0.085 * (1. + 0.6 * fury), h * 0.045, 1.1, n * 7. + 30., c, self.wind);
            for (q, u, s, e) in self.rise(k, p, 3, h * 0.17, h * 0.052, 2.1, n * 17. + 4.) {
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
            k.curve(&path, 0., 1., k.many(10, 4), h * 0.004, c, 0., 0.95)
        }
    }
}
