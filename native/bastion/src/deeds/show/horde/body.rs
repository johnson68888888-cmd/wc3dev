//! One fighter of the horde at the moment that is drawn: where the tips of its limbs and weapons are and were, and
//! what every blow does alike: the smear of the limb, the torn air, the hit and the bile that stays.
use super::{super::storm::Figure, kit::*};
use crate::{
    deeds::{
        horde::{Kin, Technique},
        show::storm::{P3, add, cross, dot, less, mul, unit},
    },
    model::P,
};
use std::{collections::BTreeMap, sync::Arc};

/// Tips of the limbs over one clip, metres, at 101 even moments.
pub type Tips = BTreeMap<String, Vec<P3>>;
/// Light a limb throws while it burns.
pub struct Tone {
    pub hue: Hue,
    pub lamp: Hue,
}
pub struct Body<'a> {
    pub kin: &'a Kin,
    pub act: &'a Technique,
    pub tips: &'a Tips,
    pub fig: Figure<'a>,
    pub land: Arc<super::super::Land>,
    pub tone: Tone,
    pub root: P3,
    pub forward: P3,
    pub side: P3,
    pub h: f32,
    /// Seconds into the move, share of the clip, and the seconds the clip has.
    pub s: f32,
    pub t: f32,
    pub duration: f32,
    pub reach: f32,
    pub leap: P,
}
/// The hue every blow of a fighter is drawn in and its light, as in the web game.
pub fn tone(id: &str) -> Tone {
    let (hue, lamp) = match id {
        "U01" => ([1., 0.42, 0.12], 0xe78d44),
        "U02" => ([0.486, 0.89, 0.046], 0xb8df37),
        "U03" => ([0.53, 0.808, 1.], 0x95ccff),
        "U04" => ([1., 0.516, 0.21], 0xf9a853),
        "U05" => ([1., 0.023, 0.136], 0xff1751),
        "U06" => ([0.047, 0.97, 0.736], 0x22f0b7),
        "S02" => ([1., 0.113, 0.029], 0xfc492b),
        "S04" => ([1., 0.06, 0.023], 0xdf1839),
        "S06" => ([1., 0.274, 0.053], 0xfe7c28),
        "E02" => ([1., 0.33, 0.044], 0xef8d2b),
        "E04" => ([1., 0.072, 0.039], 0xfe2b41),
        "C01" => ([1., 0.3, 0.04], 0xff7a22),
        "F02" => ([1., 0.334, 0.038], 0xff8b14),
        "F04" => ([1., 0.035, 0.083], 0xf51e39),
        "F06" => ([0.51, 0.184, 1.], 0x9b54ff),
        "F08" => ([0.53, 1., 0.047], 0xb9f427),
        "C02" => ([1., 0.5, 0.1], 0xf2a03a),
        "father" => ([1., 0.02, 0.045], 0xf0203a),
        _ => ([0.635, 0.283, 1.], 0xb754fe),
    };
    let part = |k: u32| ((lamp >> k & 255) as f32 / 255.).powf(2.2);
    Tone { hue, lamp: [part(16), part(8), part(0)] }
}
/// Which way a body looks and what lies to its side.
pub fn facing(yaw: f32) -> (P3, P3) {
    let way = [yaw.sin(), 0., yaw.cos()];
    (way, beside(way))
}
impl Body<'_> {
    /// `x` metres ahead, `y` up and `z` to the side of it.
    pub fn local(&self, x: f32, y: f32, z: f32) -> P3 {
        let p = add(self.root, add(mul(self.forward, x), mul(self.side, z)));
        [p[0], p[1] + y, p[2]]
    }
    pub fn low(&self, p: P3, y: f32) -> P3 {
        [p[0], self.land.floor(p[0], p[2]) + y, p[2]]
    }
    pub fn floor(&self, p: P3) -> P3 {
        self.low(p, 0.055)
    }
    pub fn tip(&self, name: &str) -> P3 {
        self.tip_at(name, self.t)
    }
    /// Where a tip is at share `u` of the clip, smoothly through the moments kept.
    pub fn tip_at(&self, name: &str, u: f32) -> P3 {
        let Some(keys) = self.tips.get(name) else { return self.local(0., self.h * 0.5, 0.) };
        let last = keys.len() - 1;
        let i = sat(u) * last as f32;
        let n = (i as usize).min(last - 1);
        let f = i - n as f32;
        let (a, b, c, d) = (keys[n.max(1) - 1], keys[n], keys[n + 1], keys[(n + 2).min(last)]);
        let at = |k: usize| {
            b[k] + 0.5
                * f
                * (c[k] - a[k]
                    + f * (2. * a[k] - 5. * b[k] + 4. * c[k] - d[k] + f * (3. * (b[k] - c[k]) + d[k] - a[k])))
        };
        self.local(at(0), at(1), at(2))
    }
    pub fn anchor(&self, name: &str) -> P3 {
        self.fig.on(name).unwrap_or_else(|| self.local(0., self.h * 0.7, 0.))
    }
    pub fn is(&self, id: &str) -> bool {
        self.kin.id == id
    }
    fn wet(&self) -> bool {
        self.is("U02") || self.is("F08")
    }
    pub fn force(&self) -> f32 {
        if self.act.clip > 0 { 1. } else { 0.62 }
    }
    pub fn shine(&self, k: &mut Kit, p: P3, force: f32, r: f32) {
        if force > 0.005 {
            k.light(add(p, [0., 0.21 * r, 0.]), self.tone.lamp, force * r * r, 2.42 * r)
        }
    }
    /// A limb that gathers itself: light on it, and sparks running in.
    pub fn warm(&self, k: &mut Kit, p: P3, gain: f32, r: f32, c: Hue) {
        if gain <= 0.005 {
            return;
        }
        k.halo(p, r, c, gain);
        for i in 0..k.many(15, 5) {
            let i = i as f32;
            let f = (i * 0.618 + self.t * 3.33).fract();
            let a = i * 2.4 + self.t * 10.;
            let rad = (1. - f) * r * 0.71;
            let q = add(p, add(mul(self.side, rad * a.cos()), mul(self.forward, 0.33 * rad * (a * 1.5).sin())));
            let size = (0.018 + 0.061 * noise(i + 6.)) * r;
            let power = 1.72 * gain * (f * std::f32::consts::PI).sin();
            k.spark([q[0], q[1] + rad * a.sin(), q[2]], size, power, c, 1.6)
        }
    }
    pub fn prime(&self, k: &mut Kit, tag: &str, gain: f32, r: f32) {
        self.warm(k, self.tip(tag), gain, r, self.tone.hue)
    }
    /// The moment a bare limb stops. What settles after it must not bend the head of the smear.
    fn arrival(&self, tag: &str, from: f32, to: f32) -> f32 {
        const STEPS: usize = 12;
        let gap = (to - from) / STEPS as f32;
        let at: Vec<P3> = (0..=STEPS).map(|i| self.tip_at(tag, from + i as f32 * gap)).collect();
        let run: Vec<f32> = at.windows(2).map(|w| far(w[0], w[1])).collect();
        let top = run.iter().fold(0f32, |a, b| a.max(*b)) * 0.22;
        let mut i = STEPS;
        while i > 1 && run[i - 1] < top {
            i -= 1
        }
        from + i as f32 * gap
    }
    pub fn edge(&self, k: &mut Kit, tag: &str, hit: f32, long: f32, wide: f32, c: Hue) {
        self.edge_of(k, tag, hit, long, wide, c, None, 0.012)
    }
    /// The smear behind a tip that strikes at `hit`. An armed blow sweeps the whole weapon from `hold` outwards.
    #[allow(clippy::too_many_arguments)]
    pub fn edge_of(
        &self,
        k: &mut Kit,
        tag: &str,
        hit: f32,
        long: f32,
        wide: f32,
        c: Hue,
        hold: Option<&str>,
        after: f32,
    ) {
        let t = self.t;
        let stop =
            if hold.is_some() || t < hit - 0.115 { hit + after } else { self.arrival(tag, hit - 0.115, hit + after) };
        let to = stop.min(t);
        let from = (hit - 0.115).max(t - long);
        let gone = sat((t - to) / (long * 0.85));
        if from >= to || gone >= 1. {
            return;
        }
        let n = k.many(30, 10);
        let outs = if hold.is_none() { self.outward(k.eye, tag, from, to, n, wide) } else { vec![] };
        let seed = if tag == "Second" { 7.3 } else { 2.1 };
        let light = ink(c, if self.act.clip > 0 { 1.05 } else { 0.8 });
        k.strip(Sheet::Slash, seed, gone, light, n, &|f| {
            let u = to - (to - from) * f;
            let p = self.tip_at(tag, u);
            if let Some(hold) = hold {
                let g = self.tip_at(hold, u);
                return [mix(g, p, 0.38), mix(g, p, 1.045)];
            }
            let out = outs[(f * n as f32).round() as usize];
            let w = wide * (1. - 0.55 * f);
            [add(p, mul(out, -w * 1.2)), add(p, mul(out, w))]
        })
    }
    /// Across the sweep and across the view, always away from the middle of the arc.
    fn outward(&self, eye: P3, tag: &str, from: f32, to: f32, n: i32, wide: f32) -> Vec<P3> {
        let when = |j: i32| to - (to - from) * j as f32 / n as f32;
        let path: Vec<P3> = (0..=n).map(|j| self.tip_at(tag, when(j))).collect();
        let mid = mul(path.iter().fold([0.; 3], |a, p| add(a, *p)), 1. / (n + 1) as f32);
        let mut outs: Vec<P3> = vec![];
        let mut sign = 0.;
        for j in 0..=n {
            let u = when(j);
            let way = less(self.tip_at(tag, (u + 0.004).min(to)), self.tip_at(tag, (u - 0.004).max(0.)));
            let p = path[j as usize];
            let mut out = unit(cross(way, less(eye, p)));
            if let Some(prev) = outs.last()
                && dot(out, *prev) < 0.
            {
                out = mul(out, -1.)
            }
            sign += dot(out, less(p, mid)) + out[1] * wide * 0.15;
            outs.push(out)
        }
        if sign < 0. {
            outs.iter_mut().for_each(|o| *o = mul(*o, -1.))
        }
        outs
    }
    /// A wound torn in the air for a moment: a short curved cut that opens and closes.
    #[allow(clippy::too_many_arguments)]
    pub fn gash(&self, k: &mut Kit, p: P3, age: f32, r: f32, lean: f32, off: f32, seed: f32) {
        let u = age / 0.2;
        if !(0. ..1.).contains(&u) {
            return;
        }
        let up = unit(add([0., 1., 0.], mul(self.side, lean)));
        let flat = unit(add(self.side, mul(up, -dot(self.side, up))));
        let n = k.many(12, 5);
        k.strip(Sheet::Slash, seed, ease(u) * 0.95, ink(self.tone.hue, 1.25), n, &|f| {
            let q = add(p, mul(up, r * (1. - ease(u * 3.) * 2. * (1. - f)) * 0.62));
            let q = add(q, mul(flat, off * r));
            let q = add(q, mul(self.forward, r * 0.3 * (std::f32::consts::PI * f).sin()));
            let w = r * 0.13 * (std::f32::consts::PI * (0.12 + f * 0.88).min(1.)).sin();
            [add(q, mul(flat, -w)), add(q, mul(flat, w))]
        })
    }
    /// Parallel rents torn through the air across the blow, `tilt` radians off level. They open from one end.
    #[allow(clippy::too_many_arguments)]
    pub fn rents(&self, k: &mut Kit, mid: P3, age: f32, tilt: f32, size: f32, count: i32, c: Hue, last: f32) {
        let u = age / last;
        if u <= 0. || u >= 1. {
            return;
        }
        let along = add(mul(self.side, tilt.cos()), [0., tilt.sin(), 0.]);
        let over = add(mul(self.side, -tilt.sin()), [0., tilt.cos(), 0.]);
        let open = 1. - (1. - sat(age / 0.075)).powi(2);
        let n = k.many(18, 8);
        for j in 0..count {
            let row = j as f32 - (count - 1) as f32 / 2.;
            let (off, long) = (row * size * 0.25, size * (1. - 0.13 * row.abs()));
            let gone = ease((u - 0.2) / 0.8) * 0.96;
            k.strip(Sheet::Slash, j as f32 * 3.7 + tilt, gone, ink(c, 1.5), n, &|f| {
                let v = 1. - 2. * f * open;
                let bow = 1. - v * v;
                let p = add(add(mid, mul(along, v * long)), mul(over, off));
                let p = add(p, mul(self.forward, 0.34 * size * bow));
                let w = size * 0.23 * bow;
                [add(p, mul(over, -w)), add(p, mul(over, w * 0.35))]
            })
        }
    }
    /// The hit of a plain blow, by the clock of the clip.
    pub fn impact(&self, k: &mut Kit, tag: &str, hit: f32, r: f32, ground: bool, kind: Spray) {
        self.landed(k, tag, hit, (self.t - hit) * self.duration, r, ground, kind)
    }
    /// The hit of a skill, by the seconds of the cast wherever its beat holds the clip.
    #[allow(clippy::too_many_arguments)]
    pub fn blow(&self, k: &mut Kit, tag: &str, hit: f32, at: f32, r: f32, ground: bool, kind: Spray) {
        self.landed(k, tag, hit, self.s - at, r, ground, kind)
    }
    #[allow(clippy::too_many_arguments)]
    fn landed(&self, k: &mut Kit, tag: &str, hit: f32, age: f32, r: f32, ground: bool, kind: Spray) {
        if age < 0. {
            return;
        }
        let p = self.tip_at(tag, hit);
        let p = if ground { self.floor(p) } else { p };
        let jaws = if self.is("S04") || self.is("E04") { 0.5 } else { 1. };
        let g = (-age * 8.5).exp() * (1. - ease((age - 0.1) / 0.2)) * self.force() * jaws;
        k.halo(p, r, self.tone.hue, g * 2.41);
        self.shine(k, p, g * 11., r);
        if ground {
            self.broken_ground(k, p, r, age, hit + age / self.duration)
        }
        let c = self.tone.hue;
        k.spray(p, age / 0.473, self.forward, r * 1.48, c, 10, kind, if ground { 47 } else { 23 });
        if ground || kind == Spray::Hot {
            k.spray(p, age / 0.337, self.forward, r * 1.62, c, 39, Spray::Spark, 34)
        }
    }
    fn broken_ground(&self, k: &mut Kit, p: P3, r: f32, age: f32, t: f32) {
        let left = ease((1. - t) / 0.165);
        k.strike(p[0], p[2], r * 0.78, 0.55, left);
        k.debris(p, r, age, 15, if self.wet() { 0.51 } else { 0.13 }, true);
        if self.is("E02") {
            self.scars(k, p, r, age)
        }
        if self.is("F02") {
            self.sunburst(k, p, r, age)
        }
        if self.is("U01") {
            let size = r * 0.217 * ease((1. - t) / 0.145);
            for i in 0..9 {
                k.toss(Stone::Bark, p, i, 55, age, r * 1.21, r * 0.87, size, 0.036)
            }
        }
        if self.wet() {
            self.venom(k, p, age, r * 1.09, left)
        }
    }
    /// The axe splits the ground away from its bearer. Splinters and fire follow the split.
    fn scars(&self, k: &mut Kit, p: P3, r: f32, age: f32) {
        let at = |i: i32| {
            let f = i as f32;
            let bend = if i > 0 { r * 0.11 * (f * 2.399).sin() } else { 0. };
            self.floor(add(add(p, mul(self.forward, f * r * 0.2)), mul(self.side, bend)))
        };
        for i in 0..8 {
            let n = i as f32;
            let f = age - n * 0.026;
            if f < 0. {
                break;
            }
            let q = at(i);
            if f < 0.72 {
                let c = ink([1., 0.33 - 0.02 * n, 0.05], 1.7 * (1. - ease(f / 0.72)));
                k.ribbon(at(i - 1), q, r * 0.085 * (1. - n * 0.09), c, 0.02, 0.02)
            }
            if f < 0.44 {
                let tall = r * (0.62 - 0.045 * n) * (0.7 + 0.5 * noise(n + 3.));
                let c = ink(self.tone.hue, 1.05);
                k.tongue(q, tall, r * 0.24, f / 0.44, n * 2.9 + 1., c, mul(self.forward, 0.4))
            }
            if i % 2 == 0 {
                let size = r * 0.17 * (1. - ease((f - 0.7) / 0.5));
                k.toss(Stone::Clod, q, i, 57, f, r * 0.62, r * 0.4, size, 0.)
            }
        }
    }
    fn sunburst(&self, k: &mut Kit, p: P3, r: f32, age: f32) {
        k.fault(p, age, r * 1.42, self.tone.hue, 3.);
        for i in 0..k.many(7, 3) {
            let i = i as f32;
            let b = (age - 0.012 * i) / (0.42 + 0.05 * i);
            let (x, z) = (i * 2.4).sin_cos();
            if b > 0. && b < 1. {
                let q = add(p, [x * r * 0.2, 0., z * r * 0.2]);
                let c = ink(self.tone.hue, 1.25);
                k.tongue(q, r * (1.02 - 0.07 * i), r * 0.42, b, i * 1.9 + 31., c, [x * 0.34, 0., z * 0.34])
            }
        }
    }
    pub fn venom(&self, k: &mut Kit, p: P3, age: f32, r: f32, left: f32) {
        k.strike(p[0], p[2], r * 0.93, 0.36, left);
        self.shine(k, p, left * 1.294, r);
        let u = ease(age / 0.29);
        k.spill(p, r * 0.95, p[0] * 5. + p[2], age, left, BILE, k.many(5, 2));
        for n in 0..k.many(12, 5) {
            let i = n as f32;
            let a = i * 2.399;
            let rho = r * (0.32 + noise(5. + i) * 0.68) * u;
            let v = (noise(i + 3.) + age * 1.46).fract();
            let q = add(p, [a.cos() * rho, r * v * 0.59, a.sin() * rho]);
            k.vapour(q, r * (0.17 + 0.37 * v) * left, i + 4., v, [0.234, 0.357, 0.055]);
            k.spark(q, r * 0.143, (v * std::f32::consts::PI).sin() * left * 1.28, self.tone.hue, 1.);
            if self.is("F08") {
                k.drop(q, r * 0.044, v, [0.285, 0.42, 0.009])
            }
            if n % 2 == 0 {
                k.toss(Stone::Gob, p, n, 91, age, r * 1.07, r * 0.55, r * 0.124 * left, 0.96)
            }
        }
    }
    /// Blood on the ground under a wound. It stays until the move is over.
    pub fn stain(&self, k: &mut Kit, p: P3, age: f32, r: f32, seed: f32) {
        if age >= 0. {
            let left = ease((self.act.seconds - self.s) / 0.35);
            k.spill(self.floor(p), r, seed, age - 0.08, left, GORE, 6)
        }
    }
}
