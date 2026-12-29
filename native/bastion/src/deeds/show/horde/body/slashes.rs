//! Weapon sweeps, claw marks and parallel cuts across a blow.
use super::*;

pub enum Claws {
    Swipe { bite: bool, hit: f32 },
    Maul(f32),
    Pounce,
}
pub struct Cuts {
    pub size: f32,
    pub count: i32,
    pub tint: Hue,
    pub last: f32,
}
const SEGMENTS: i32 = 30;
impl Body<'_> {
    /// The moment a bare limb stops. What settles after it must not bend the head of the smear.
    fn arrival(&self, tag: &str, from: f32, to: f32) -> f32 {
        const STEPS: usize = 12;
        let gap = (to - from) / STEPS as f32;
        let at: [P3; STEPS + 1] = std::array::from_fn(|i| self.tip_at(tag, from + i as f32 * gap));
        let run: [f32; STEPS] = std::array::from_fn(|i| far(at[i], at[i + 1]));
        let top = run.iter().fold(0f32, |a, b| a.max(*b)) * 0.22;
        let mut i = STEPS;
        while i > 1 && run[i - 1] < top {
            i -= 1
        }
        from + i as f32 * gap
    }
    pub fn edge(&self, k: &mut Kit, tag: &str, hit: f32, long: f32, wide: f32, c: Hue) {
        self.edge_of(k, tag, hit, [long, wide], c, (None, 0.012))
    }
    /// The smear behind a tip that strikes at `hit`. An armed blow sweeps the whole weapon from `hold` outwards.
    pub fn edge_of(
        &self,
        k: &mut Kit,
        tag: &str,
        hit: f32,
        [long, wide]: [f32; 2],
        c: Hue,
        (hold, after): (Option<&str>, f32),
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
        let n = k.many(SEGMENTS, 10);
        let mut outs = [[0.; 3]; SEGMENTS as usize + 1];
        if hold.is_none() {
            self.outward(k.eye, tag, [from, to], wide, &mut outs[..=n as usize]);
        }
        let seed = if tag == "Second" { 7.3 } else { 2.1 };
        let light = ink(c, if self.act.clip > 0 { 1.05 } else { 0.8 });
        k.strip(Sheet::Slash, paint(seed, gone, light), n, &|f| {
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
    fn outward(&self, eye: P3, tag: &str, [from, to]: [f32; 2], wide: f32, outs: &mut [P3]) {
        let n = outs.len() as i32 - 1;
        let when = |j: i32| to - (to - from) * j as f32 / n as f32;
        for (j, p) in outs.iter_mut().enumerate() {
            *p = self.tip_at(tag, when(j as i32));
        }
        let mid = mul(outs.iter().fold([0.; 3], |a, p| add(a, *p)), 1. / (n + 1) as f32);
        let mut prev = None;
        let mut sign = 0.;
        for j in 0..=n {
            let u = when(j);
            let way = less(self.tip_at(tag, (u + 0.004).min(to)), self.tip_at(tag, (u - 0.004).max(0.)));
            let p = outs[j as usize];
            let mut out = unit(cross(way, less(eye, p)));
            if let Some(prev) = prev
                && dot(out, prev) < 0.
            {
                out = mul(out, -1.)
            }
            sign += dot(out, less(p, mid)) + out[1] * wide * 0.15;
            outs[j as usize] = out;
            prev = Some(out)
        }
        if sign < 0. {
            outs.iter_mut().for_each(|o| *o = mul(*o, -1.))
        }
    }

    pub fn claws(&self, k: &mut Kit, p: P3, age: f32, r: f32, shape: Claws) {
        let count = match shape {
            Claws::Swipe { bite: true, .. } => 2,
            Claws::Pounce => 4,
            _ => 3,
        };
        for i in 0..count {
            let n = i as f32;
            match shape {
                Claws::Swipe { bite, hit } => {
                    let (lean, off) = if bite {
                        (if i > 0 { -0.35 } else { 0.35 }, (n - 0.5) * 0.72)
                    } else {
                        (0.55, (n - 1.) * 0.36)
                    };
                    self.gash(k, p, age - n * 0.018, r * 1.15, [lean, off], n * 3.7 + hit * 9.)
                }
                Claws::Maul(at) => {
                    self.gash(k, p, age - n * 0.02, r * 0.42, [0.4 - 0.4 * n, (n - 1.) * 0.4], n * 3.7 + at)
                }
                Claws::Pounce => {
                    let q = add(p, mul(self.side, (n - 1.5) * 0.2));
                    self.gash(k, q, age - n * 0.015, r * 0.5, [0.6, 0.], n * 5.1)
                }
            }
        }
    }
    /// A wound torn in the air for a moment: a short curved cut that opens and closes.
    pub fn gash(&self, k: &mut Kit, p: P3, age: f32, r: f32, [lean, off]: [f32; 2], seed: f32) {
        let u = age / 0.2;
        if !(0. ..1.).contains(&u) {
            return;
        }
        let up = unit(add([0., 1., 0.], mul(self.side, lean)));
        let flat = unit(add(self.side, mul(up, -dot(self.side, up))));
        let n = k.many(12, 5);
        k.strip(Sheet::Slash, paint(seed, ease(u) * 0.95, ink(self.tone.hue, 1.25)), n, &|f| {
            let q = add(p, mul(up, r * (1. - ease(u * 3.) * 2. * (1. - f)) * 0.62));
            let q = add(q, mul(flat, off * r));
            let q = add(q, mul(self.forward, r * 0.3 * (std::f32::consts::PI * f).sin()));
            let w = r * 0.13 * (std::f32::consts::PI * (0.12 + f * 0.88).min(1.)).sin();
            [add(q, mul(flat, -w)), add(q, mul(flat, w))]
        })
    }
    /// Parallel rents torn through the air across the blow, `tilt` radians off level. They open from one end.
    pub fn rents(&self, k: &mut Kit, mid: P3, age: f32, tilt: f32, cuts: Cuts) {
        let Cuts { size, count, tint, last } = cuts;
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
            k.strip(Sheet::Slash, paint(j as f32 * 3.7 + tilt, gone, ink(tint, 1.5)), n, &|f| {
                let v = 1. - 2. * f * open;
                let bow = 1. - v * v;
                let p = add(add(mid, mul(along, v * long)), mul(over, off));
                let p = add(p, mul(self.forward, 0.34 * size * bow));
                let w = size * 0.23 * bow;
                [add(p, mul(over, -w)), add(p, mul(over, w * 0.35))]
            })
        }
    }
}
