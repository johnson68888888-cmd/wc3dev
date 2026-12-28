//! The mother of the blood cocoon: needles, tethers that drink, and the prison of threads she closes over a place.
//! The web game's boss-magic, boss-weight, silk-prison, silk-rupture and silk-surface.
use super::{body::Body, kit::*, lords::*};
use crate::deeds::{
    horde::{Contact, Prey},
    show::storm::{P3, TAU, add, less, mul, unit},
};
use std::f32::consts::PI;
const SILK: Hue = [1., 0.272, 0.29];
const ICHOR: Hue = [0.88, 0.008, 0.045];
const SPUN: Hue = [0.55, 0.146, 0.094];
const VEIN: Hue = [0.28, 0.009, 0.02];
/// Seconds of the great move: threads leave, the net closes, tightens, is torn apart, and its victims have fallen.
const RELEASE: f32 = 1.2;
const CATCH: f32 = 2.5;
const TIGHTEN: f32 = 3.38;
const SNAP: f32 = 4.45;
const FALL: f32 = 0.45;
const NET: f32 = 2.52;

/// Threads and tethers stay fixed to the hand that threw them.
pub fn threads(b: &Body, k: &mut Kit, prey: &[Prey]) {
    for e in &b.act.events {
        throw(b, k, e, prey)
    }
}
fn throw(b: &Body, k: &mut Kit, e: &Contact, prey: &[Prey]) {
    let reel = e.kind == "tether";
    let p = b.spot(e);
    let age = b.s - e.time;
    let u = (b.s - e.release) / (e.time - e.release);
    if u < -0.93 || age > if reel { 1.1 } else { 0.95 } {
        return;
    }
    let seed = if e.z > 0. { 7. } else { 2. };
    let left = if reel { e.z > 0. } else { e.origin[2] > 0. };
    let hand = if left { "FocusL" } else { "FocusR" };
    if u < 0. {
        if reel || e.z.abs() > 1. {
            let q = b.tip(hand);
            k.halo(q, if reel { 1.27 } else { 0.89 }, SILK, ease(1. + u) * 1.13);
            k.light(q, b.tone.lamp, 5.8 * ease(1. + u), 2.46)
        }
        return;
    }
    let src = if reel { b.tip(hand) } else { b.origin(e) };
    let mut aim = add(p, [0., 1.22, 0.]);
    if reel && age >= 0. {
        // The line stays in whoever it caught while he is drawn in.
        let near = |q: &&Prey| far(b.low([q.p.0, 0., q.p.1], 0.), p) < 4.5;
        let off = |q: &Prey| far(b.low([q.p.0, 0., q.p.1], 0.), p);
        if let Some(q) = prey.iter().filter(near).min_by(|x, y| off(x).total_cmp(&off(y))) {
            aim = b.low([q.p.0, 0., q.p.1], 1.15)
        }
    }
    let g = 1. - ease(if reel { (age - 0.76) / 0.3 } else { age / 0.12 });
    let head = sat(u);
    let side = b.side;
    let (time, z) = (b.s, e.z);
    let line = |f: f32, j: f32| {
        let w = (f * PI).sin();
        let a = 18. * f - 13. * time + seed + j * 2.094;
        let (up, off) =
            if reel { (-0.22 * (1. - ease(u)) + 0.121 * a.sin(), 0.151 * a.cos()) } else { (0.32, 0.06 * z) };
        let q = add(mix(src, aim, f), mul(side, w * off));
        [q[0], q[1] + w * up, q[2]]
    };
    if g > 0.001 {
        if reel {
            rope(b, k, &line, head, g)
        } else {
            needle(b, k, &line, head, u, g, seed)
        }
        k.halo(line(head, 0.), if reel { 0.51 } else { 0.42 }, SILK, g * 1.45)
    }
    if reel {
        runs(b, k, &line, g * ease((age + 0.02) / 0.1))
    } else {
        stands(b, k, e, src, p, age)
    }
    if age < 0. {
        return;
    }
    let long = if reel { 0.47 } else { 0.27 };
    k.spray(aim, age / long, b.forward, 1.29, b.tone.hue, seed as i32, Spray::Blood, if reel { 23 } else { 10 });
    if reel {
        let coil = |f: f32| add(aim, [0.47 * (f * 14.).sin(), f * 0.91 - 0.45, 0.47 * (f * 14.).cos()]);
        k.curve(&coil, 0., 1., 24, 0.05, ink(SILK, ease(age / 0.092) * g), 0., 0.14)
    }
    k.halo(aim, 0.67, b.tone.hue, (-age * 13.).exp())
}
fn rope(b: &Body, k: &mut Kit, line: &dyn Fn(f32, f32) -> P3, head: f32, g: f32) {
    let c = b.tone.hue;
    for j in 0..3 {
        let (wide, tint) = if j == 0 { (0.093, c) } else { (0.049, SILK) };
        k.curve(&|f| line(f, j as f32), 0., head, 23, wide, ink(tint, 1.14 * g), 0., 0.19)
    }
    for j in 0..12 {
        let j = j as f32;
        let f = (noise(j + 2.) + 7. - (b.s * 1.34).fract()).fract();
        if f < head {
            k.spark(line(f, j), 0.156, g, c, 1.2)
        }
    }
}
fn needle(b: &Body, k: &mut Kit, line: &dyn Fn(f32, f32) -> P3, head: f32, u: f32, g: f32, seed: f32) {
    let c = b.tone.hue;
    let lo = (u - 0.38).max(0.);
    if head > lo {
        let streak = |f: f32| line(lo + (head - lo) * f, 0.);
        k.plume(Sheet::Slash, seed, 0.095, ink(c, 1.51 * g), 9, &streak, &|f| 0.057 + 0.239 * f);
        let v = line(head, 0.);
        let way = unit(less(v, line(head - 0.034, 0.)));
        k.streak(v, way, 0.47, 0.049, 0.01, ink([1., 0.67, 0.53], 1.37 * g), seed)
    }
    k.curve(&|f| line(f, 0.), lo, head, 9, 0.088, ink(c, 1.51 * g), 0., 0.87);
    let hot = ink([1., 0.76, 0.52], g * 1.81);
    k.curve(&|f| line(f, 0.), (u - 0.124).max(0.), head, 4, 0.041, hot, 0., 0.87)
}
/// A needle stands where it struck, its thread still humming, until it dissolves into blood.
fn stands(b: &Body, k: &mut Kit, e: &Contact, src: P3, p: P3, age: f32) {
    if !(0. ..=0.95).contains(&age) {
        return;
    }
    let live = 1. - ease((age - 0.55) / 0.4);
    let top = add(p, mul(unit(less(src, p)), 1.75));
    k.curve(&|f| mix(p, top, f), 0., 1., 3, 0.13 * live, ink([1., 0.5, 0.45], 1.8 * live), 0., 0.5);
    let hum = |f: f32| {
        let q = mix(top, src, f * 0.55);
        let y = 0.08 * (age * 70. + f * 9.).sin() * live - 0.5 * (PI * f).sin() * (1. - live);
        [q[0], q[1] + y, q[2]]
    };
    k.curve(&hum, 0., 1., 7, 0.04, ink(b.tone.hue, 1.1 * live), 0., 0.95);
    k.strike(p[0], p[2], e.r * 0.7, 0.5, live);
    k.spill(p, e.r * 0.75, e.order * 13. + e.z, age, live, GORE, 3);
    let seed = 15 + e.order as i32 * 7;
    k.spray(p, age / 0.5, [0., 1., 0.], e.r * 1.4, b.tone.hue, seed, Spray::Blood, 26);
    for i in 0..4 {
        let i = i as f32;
        let q = add(p, [noise(i) - 0.5, 0.2 + 0.9 * age, noise(i + 5.) - 0.5]);
        k.vapour(q, 0.9, i + e.order, 0.12 + 0.85 * sat(age), [0.3, 0.02, 0.03])
    }
}
/// Blood drawn home along a line: thick pulses that run from the victim to the hand.
fn runs(b: &Body, k: &mut Kit, line: &dyn Fn(f32, f32) -> P3, gain: f32) {
    if gain <= 0.01 {
        return;
    }
    let c = ink(b.tone.hue, 0.85 * gain);
    k.plume(Sheet::Breath, 3.7, 0.24, c, 18, &|f| line(1. - f, 0.), &|_| 0.46);
    for i in 0..4 {
        let f = 1. - (b.s * 1.9 + i as f32 * 0.25).fract();
        let run = |v: f32| line(sat(f + 0.13 * (1. - v)), 0.);
        k.curve(&run, 0., 1., 4, 0.3, ink([1., 0.1, 0.08], 1.6 * gain), 0., 0.95);
        k.drop(add(line(f, 0.), [0., -0.15, 0.]), 0.16 * gain, 0.2, [0.4, 0.012, 0.015])
    }
}
/// The third thread closes: a cocoon spins itself round the victim, holds, and bursts.
pub fn cocoon(k: &mut Kit, p: P3, age: f32, c: Hue, lamp: Hue) {
    if !(0. ..=1.96).contains(&age) {
        return;
    }
    let g = 1. - ease((age - 1.5) / 0.21);
    let u = ease(age / 0.27);
    let core = add(p, [0., 1.03, 0.]);
    for n in 0..if g > 0.01 { 6 } else { 0 } {
        let j = n as f32;
        let thread = |f: f32| {
            let a = f * if n % 2 == 1 { -1. } else { 1. } * PI * 4.5 + j * 1.32;
            let d = 0.29 + 0.35 * (PI * f).sin() + 0.037 * (a * 1.8 + age * 7.).cos();
            add(core, [a.sin() * d, (f - 0.5) * 1.93, d * a.cos()])
        };
        let tint = if n % 2 == 1 { SILK } else { c };
        let light = ink(tint, (0.57 + 0.17 * (age * 11.).cos()) * g);
        k.curve(&thread, 0., u, 26, 0.053 + j * 0.007, light, 0., 0.15);
        if n < 3 {
            let tint = ink(if n > 0 { SILK } else { c }, 0.47 * g);
            k.plume(Sheet::Wave, j + 2., 0.07, tint, 25, &|f| thread(u * f), &|f| 0.36 * (PI * f).sin())
        }
    }
    k.halo(core, 0.81, c, 0.45 * g);
    if age < 0.5 {
        pulse(k, core, c, lamp, 1.5 * (-age * 8.).exp(), 1.2);
        k.spray(core, age / 0.6, [0., 1., 0.], 1.47, c, 32, Spray::Blood, 23)
    }
    if age > 1.6 {
        k.spray(core, (age - 1.6) / 0.38, [0., 1., 0.], 1.28, c, 59, Spray::Blood, 17)
    }
}

/// A single wet thread.
fn thread(k: &mut Kit, path: &dyn Fn(f32) -> P3, wide: f32, c: Hue, life: f32, seed: f32, n: i32) {
    if life >= 0.006 {
        k.plume(Sheet::Thread, seed, 1. - sat(life), c, n, path, &|f| wide * (0.67 + 0.33 * (f * PI).sin()))
    }
}
/// The prison at one moment: where it stands, how far its arms have met and how hard it is drawn together.
struct Cage<'a, 'b> {
    b: &'a Body<'b>,
    p: P3,
    crown: P3,
    hands: [P3; 2],
    n: i32,
    t: f32,
    age: f32,
    arch: f32,
    squeeze: f32,
}
pub fn prison(b: &Body, k: &mut Kit, prey: &[Prey]) {
    let t = b.s;
    if t > b.act.seconds {
        return;
    }
    let age = t - SNAP;
    let p = b.low(b.local(b.reach, 0., 0.), 0.068);
    let pull = bell(age, -0.24, -0.047, 0.015, 0.24);
    let beat = bell(t, TIGHTEN - 0.24, TIGHTEN, TIGHTEN + 0.08, TIGHTEN + 0.36);
    let squeeze = 0.38 * beat + pull;
    let arch = ease((t - RELEASE - 0.33) / (CATCH - RELEASE - 0.33));
    let tension = bell(t, CATCH - 0.21, CATCH + 0.6, SNAP, SNAP + 0.31);
    let high = 0.13 + arch * (5.38 + 0.69 * tension + 0.38 * squeeze + 0.084 * (7. * t).sin());
    let c = Cage {
        b,
        p,
        crown: add(add(p, mul(b.forward, -0.59 * squeeze)), [0., high, 0.]),
        hands: ["FocusR", "FocusL"].map(|n| b.anchor(n)),
        n: k.many(17, 11),
        t,
        age,
        arch,
        squeeze,
    };
    let dim = 0.93 * bell(t, 0.06, 1.35, 4.78, 5.93) * (1. - 0.65 * bell(age, -0.018, 0.027, 0.05, 0.22));
    k.veil(Veil::Blood, b.root, p, 6.26 + ease(t / 1.5) * 1.88, t * 0.77, dim);
    k.vision(Vision::Stain, [p[0], p[2], t, age, 0., 0., 0., 0.]);
    c.charge(k);
    c.weave(k);
    c.hold(k, prey);
    if age >= -0.15 {
        c.cut(k)
    }
    if age >= 0. {
        c.tear(k)
    }
}
impl Cage<'_, '_> {
    /// Both hands drink from the sac on her back while the threads are under load.
    fn charge(&self, k: &mut Kit) {
        let (b, t) = (self.b, self.t);
        let load = bell(t, 0.07, 0.96, SNAP, SNAP + 0.34);
        if load < 0.01 {
            return;
        }
        let g = load * (0.71 + 0.28 * (t * 12.).sin() + 0.85 * self.squeeze);
        k.light(b.anchor("Core"), [1., 0.006, 0.033], 11. * g, 5.31);
        k.halo(b.anchor("Sac"), 1.28, ICHOR, g * 1.6);
        for (j, hand) in self.hands.into_iter().enumerate() {
            k.halo(b.anchor(["Crown1", "Crown2"][j]), 0.46, ICHOR, 2.38 * g);
            k.halo(hand, 0.86, ICHOR, 1.33 * load);
            let src = b.anchor(["Seam1", "Seam2"][j]);
            for n in 0..3 {
                let i = n as f32;
                let path = |f: f32| {
                    let u = (PI * f).sin();
                    let out = u * if j > 0 { 1. } else { -1. } * (0.56 + 0.23 * (5. * f + i + 4. * t).sin());
                    let q = add(mix(src, hand, f), mul(b.side, out));
                    [q[0], q[1] - u * (0.48 + 0.105 * i) * (1. - 0.81 * self.squeeze), q[2]]
                };
                thread(k, &path, 0.046, if n > 0 { VEIN } else { ICHOR }, load * 0.77, i, 14);
                k.spark(path((t * 1.64 + 0.33 * i).fract()), 0.138, g * 1.45, SILK, 1.)
            }
        }
    }
    fn turn(&self, i: i32) -> f32 {
        (i as f32 + 0.63 * noise(i as f32 + 91.)) * TAU / self.n as f32
    }
    fn way(&self, i: i32) -> P3 {
        let a = self.turn(i);
        add(mul(self.b.forward, a.cos()), mul(self.b.side, a.sin()))
    }
    fn anchor(&self, i: i32) -> P3 {
        let q = add(self.p, mul(self.way(i), NET * (0.99 + 0.028 * noise(i as f32 + 18.))));
        self.b.low(q, 0.056)
    }
    /// The bow of arm `i` from its anchor in the ground to the crown.
    fn arm(&self, i: i32, f: f32) -> P3 {
        let (n, a, u) = (i as f32, self.turn(i), (PI * f).sin());
        let q = mix(self.anchor(i), self.crown, f);
        let sway = 0.42 * (a * 3. + f * 5.).sin() + 0.061 * (self.t * 13. + f * 11.).sin();
        let q = add(q, mul(self.b.side, self.arch * u * (1. - self.squeeze) * sway));
        let out = u * self.arch * (0.81 + 0.55 * noise(n + 10.) - 1.31 * self.squeeze);
        let q = add(q, mul(self.way(i), out));
        [q[0], q[1] + self.arch * u * (0.32 + 0.88 * noise(n)), q[2]]
    }
    /// When the thread of arm `i` leaves her hand and when it bites into the ground.
    fn flight(&self, i: i32) -> (f32, f32) {
        let cast = RELEASE + 0.41 * noise(i as f32 + 48.);
        (cast, cast + 0.32 + 0.13 * noise(i as f32 + 23.))
    }
    fn grown(&self, i: i32) -> f32 {
        let land = self.flight(i).1;
        ease((self.t - land) / (CATCH - land))
    }
    fn weave(&self, k: &mut Kit) {
        if self.t < RELEASE || self.age > 0.92 {
            return;
        }
        for i in 0..self.n {
            if self.t > self.flight(i).0 {
                self.launch(k, i)
            }
            let reach = self.grown(i);
            if reach > 0.01 {
                let c = if i % 3 > 0 { VEIN } else { ICHOR };
                let wide = 0.071 + 0.058 * self.squeeze;
                self.sever(k, &|f| self.arm(i, f * reach), wide, c, i as f32, 17, 1.)
            }
        }
        if self.arch < 0.15 || self.age > 0.54 {
            return;
        }
        self.strands(k);
        if self.age < 0. {
            k.halo(self.crown, 1.11, ICHOR, 0.83 + 1.34 * self.squeeze)
        }
    }
    fn strands(&self, k: &mut Kit) {
        let press = self.squeeze;
        for j in 1..=6 {
            for i in 0..self.n {
                let (n, e) = (i as f32, j as f32);
                let next = (i + 1) % self.n;
                let h = e / 7. + 0.082 * (n * 4. + 2. * e).sin();
                let v = e / 7. + 0.082 * (next as f32 * 4. + 2. * e).sin();
                let met = (self.grown(i) - h).min(self.grown(next) - v);
                let u = ease((self.arch - h * 0.73) / 0.22) * ease(met / 0.056);
                if u < 0.01 {
                    continue;
                }
                let (a, b) = (self.arm(i, h), self.arm(next, v));
                let line = |f: f32| {
                    let q = mix(a, b, f * u);
                    let sag = (PI * f * u).sin() * (0.07 + 0.27 * noise(n + e)) * (1. - press);
                    [q[0], q[1] - sag, q[2]]
                };
                let c = if j % 3 > 0 { VEIN } else { SPUN };
                self.sever(k, &line, 0.046 + 0.027 * press, c, e * 17. + n, 5, 1.);
                if (i + j) % 3 == 0 && j > 1 {
                    let far = (i + 2) % self.n;
                    let other = self.arm(far, self.grown(far).min(v - 0.17));
                    self.sever(k, &|f| mix(a, other, f * u), 0.038, VEIN, 202. + n * 7. + e, 5, 1.)
                }
                if i % 2 == 1 && self.age < 0. && j == 5 {
                    let fall = (self.t * 1.3 + noise(n + 22.)).fract();
                    let tip = add(a, [0., -(0.34 + 0.91 * noise(n)) * fall * fall, 0.]);
                    thread(k, &|f| mix(a, tip, f), 0.043, VEIN, 1. - fall.powi(4), e, 3);
                    k.spark(tip, 0.103, 1.04, ICHOR, 1.)
                }
                if j == 3 && self.age < 0. {
                    k.spark(a, 0.088 + 0.11 * press, 0.91 + press, ICHOR, 1.)
                }
            }
        }
    }
    fn launch(&self, k: &mut Kit, i: i32) {
        let (t, press, n) = (self.t, self.squeeze, i as f32);
        let (cast, land) = self.flight(i);
        let hand = self.hands[usize::from(self.turn(i).sin() > 0.)];
        let fly = sat((t - cast) / (land - cast));
        let since = t - land;
        let master = i % 4 == 0;
        let reel = if master { ease(since / 0.94) } else { 0. };
        let end = self.arm(i, 0.89 * reel.min(ease(since / (CATCH - land))));
        let path = |f: f32| {
            let u = f * fly;
            let h = (PI * u).sin();
            let q = add(mix(hand, end, u), mul(self.b.side, h * (9. * u + 13. * t + n).sin() * 0.071 * (1. - press)));
            [q[0], q[1] + h * ((1. - fly) * 1.37 - (0.39 + 0.37 * noise(n)) * (1. - press)), q[2]]
        };
        let life = if master { 1. } else { 1. - ease((since - 0.07) / 0.44) };
        if life > 0. {
            let (wide, c) = if master { (0.118, ICHOR) } else { (0.073, SPUN) };
            self.sever(k, &path, wide, c, 71. + n, 17, life);
            if self.age < 0. {
                let at = path(if fly < 1. { 1. } else { (t * 1.85 + noise(n)).fract() });
                k.spark(at, if master { 0.22 } else { 0.14 }, 1.42 * life, SILK, 1.)
            }
        }
        if (0. ..0.68).contains(&since) {
            let q = self.anchor(i);
            k.toss(Stone::Clod, q, i, 21, since, 1.04, 0.94, 0.135, 0.31);
            k.spray(q, since / 0.45, self.b.forward, 1.46, ICHOR, 66 + i, Spray::Blood, 7);
            k.halo(q, 0.84, ICHOR, 2.12 * (-since * 10.).exp())
        }
    }
    /// A thread of the cage. Once it is torn its two loose ends snap away from the same break.
    #[allow(clippy::too_many_arguments)]
    fn sever(&self, k: &mut Kit, path: &dyn Fn(f32) -> P3, wide: f32, c: Hue, j: f32, n: i32, life: f32) {
        let age = self.age - noise(j + 182.) * 0.053;
        if age <= 0. {
            return thread(k, path, wide, c, life, j, n);
        }
        let u = sat(age / (0.33 + 0.24 * noise(j + 46.)));
        if u >= 1. {
            return;
        }
        let split = 0.29 + 0.42 * noise(j + 51.);
        let left = (1. - u).powi(3);
        for (a, sign) in [(0., -1.), (1., 1.)] {
            let end = |f: f32| {
                let q = path(a + (split - a) * f * left);
                let q = add(q, mul(self.b.side, sign * (u * 5.).sin() * f * 0.39));
                [q[0], q[1] + f * ((u * 5.).sin() * 0.47 - 0.77 * u * u), q[2]]
            };
            thread(k, &end, wide, c, life * (1. - u), j, (n + 1) / 2)
        }
    }
    /// Whoever was caught hangs wrapped in the middle of it, is crushed and falls.
    fn hold(&self, k: &mut Kit, prey: &[Prey]) {
        let (t, age, b) = (self.t, self.age, self.b);
        if t < CATCH {
            return;
        }
        let wrap = ease((t - CATCH) / 0.49);
        for (n, v) in prey.iter().filter(|v| v.hung).enumerate() {
            let i = n as f32;
            let ground = b.low([v.p.0, 0., v.p.1], 0.068);
            let a = add(ground, [0., 1.01 + v.lift, 0.]);
            if age < 0.17 {
                let shell = wrap * (1. - ease(age / 0.093));
                if shell > 0.01 {
                    self.wrap(k, a, i, shell)
                }
                let off = less(ground, self.p);
                let along = |w: P3| off[0] * w[0] + off[2] * w[2];
                let base = ((along(b.side).atan2(along(b.forward)) / TAU + 1.) * self.n as f32).round() as i32;
                for j in 0..3 {
                    let e = j as f32;
                    let knot = self.arm((base + j - 1).rem_euclid(self.n), 0.78 + 0.073 * e);
                    let path = |f: f32| {
                        let w = (PI * f).sin();
                        let q = add(mix(a, knot, f), mul(b.side, (e - 1.) * 0.17 * w));
                        [q[0], q[1] - 0.21 * w * (1. - self.squeeze), q[2]]
                    };
                    self.sever(k, &path, 0.076, SPUN, i * 14. + e, 9, wrap)
                }
            }
            if (0. ..0.48).contains(&age) {
                k.spray(a, age / 0.42, b.forward, 3.55, ICHOR, 43 + n as i32, Spray::Blood, 26);
                k.vapour(a, 1.6 + age * 3., i, age / 0.52, [0.32, 0.004, 0.031]);
                k.halo(a, 1.27, SILK, 2.35 * (-age * 13.).exp())
            }
            if age > FALL {
                self.fallen(k, ground, n, age - FALL)
            }
        }
    }
    fn fallen(&self, k: &mut Kit, ground: P3, n: usize, u: f32) {
        k.spray(ground, u / 0.37, self.b.forward, 1.68, ICHOR, 12 + n as i32, Spray::Blood, 15);
        for j in 0..3 {
            let j = j as f32;
            let a = j * 2.399 + n as f32;
            let path = |f: f32| {
                let y = 0.056 + 0.22 * (1. - f) + 0.057 * (f * 18. + j).sin();
                add(ground, [a.sin() * f, y, a.cos() * f])
            };
            thread(k, &path, 0.05, SPUN, 1. - ease((u - 0.45) / 0.6), j, 9)
        }
    }
    fn wrap(&self, k: &mut Kit, p: P3, i: f32, strength: f32) {
        let (seed, press) = (i * 4.7, self.squeeze);
        let beat = (self.t * 12. + seed).sin();
        let point = |a: f32, v: f32| {
            let s = (PI * v).sin().max(0.);
            let r = (0.056 + 0.54 * s.powf(0.65))
                * (1. + 0.072 * (a * 3. + v * 11. + seed).sin())
                * (1. + 0.043 * beat - 0.13 * press);
            add(p, [a.cos() * r, (v - 0.5) * (2.38 + 0.21 * press), a.sin() * r])
        };
        for n in 0..12 {
            let v = n as f32 / 12.;
            k.strip(Sheet::Net(n), seed, 1. - strength, ICHOR, 20, &|f| {
                [point(f * TAU, v), point(f * TAU, v + 1. / 12.)]
            })
        }
        for n in 0..3 {
            let j = n as f32;
            let odd = n % 2 == 1;
            let line = |f: f32| point(seed + j * 1.66 + f * if odd { -14. } else { 17. }, f);
            thread(k, &line, 0.036 + 0.047 * press, if odd { SPUN } else { ICHOR }, strength, j, 36)
        }
        k.halo(p, 0.91, ICHOR, (0.34 + 0.28 * beat) * strength)
    }
    /// Two main threads shear past each other as the hands whip apart.
    fn cut(&self, k: &mut Kit) {
        if self.age > 0.52 {
            return;
        }
        for sign in [-1f32, 1.] {
            let u = self.age + sign * 0.015;
            let go = ease((u + 0.135) / 0.198);
            let gain = bell(u, -0.123, 0.013, 0.037, 0.36);
            if gain < 0.002 {
                continue;
            }
            let line = |f: f32| {
                let v = go * f;
                let x = (v - 0.5) * 10.54;
                let off = mul(self.b.side, sign * 0.37 * (v * PI).sin());
                let q = add(add(self.p, mul(self.b.forward, x)), off);
                [q[0], q[1] + 2.83 + sign * (x * 0.49 + 0.29 * (v * 4.).sin()), q[2]]
            };
            for n in 0..4 {
                let j = n as f32;
                let path = |f: f32| {
                    let y = sign * (j - 1.) * (0.05 + 0.26 * (1. - f)) * (f * 3.02).sin();
                    add(line(f), [0., y, 0.])
                };
                thread(k, &path, if n > 0 { 0.065 } else { 0.32 }, if n > 0 { ICHOR } else { SILK }, gain, j, 14);
                if n == 0 {
                    let c = ink(ICHOR, 2.82 * gain);
                    let wide = |f: f32| gain * (0.61 + 1.44 * (f * PI).sin());
                    k.plume(Sheet::Breath, 51. + sign, 0.16, c, 22, &path, &wide);
                    k.spark(path(0.5), 2.1, gain * 2.9, SILK, 1.)
                }
            }
        }
    }
    fn tear(&self, k: &mut Kit) {
        let (age, b, p) = (self.age, self.b, self.p);
        let q = add(p, [0., 2.78, 0.]);
        k.jolt([p[0], p[2], 0.6 * (-age * 6.).exp()]);
        pulse(k, q, [1., 0.058, 0.081], [1., 0.008, 0.034], 4.63 * (-age * 9.).exp(), 3.41);
        k.strike(p[0], p[2], NET, 0.98, 1. - ease((age - 0.41) / 1.09));
        k.spray(q, age / 0.69, b.forward, 6.84, ICHOR, 25, Spray::Blood, 61);
        if age > 0.94 {
            return;
        }
        let radius = NET * 1.66;
        for n in 0..k.many(32, 14) {
            let i = n as f32;
            let turn = i * 2.399 + noise(i) * 0.73;
            let u = age / (0.39 + 0.5 * noise(i + 23.));
            if u >= 1. {
                continue;
            }
            let way = unit([turn.sin(), noise(i + 35.) * 1.52 - 0.44, turn.cos()]);
            let path = |f: f32| {
                let v = (u - 0.32 * f).max(0.);
                let run = radius * (1. - (1. - v).powi(3)) * (0.79 + 0.53 * noise(i + 25.));
                let o = add(q, mul(way, run));
                let o = add(o, mul(b.side, 0.23 * (13. * f + turn + 7. * u).sin() * f));
                [o[0], o[1] + 1.26 * v - 4.16 * v * v, o[2]]
            };
            let head = path(0.);
            let g = (1. - u) * (1. - u);
            thread(k, &path, 0.078 + 0.083 * noise(i + 2.), if n % 3 > 0 { ICHOR } else { SPUN }, g, i, 11);
            if n % 2 == 1 {
                k.streak(head, way, 2.81 * g, 0.075, u, ink(SILK, g * 2.17), i)
            }
            k.spark(head, 0.17, g * 1.87, SILK, 1.);
            let land = b.land.clone();
            let ring = |f: f32| {
                let a = turn + f * 0.64;
                let r = (1. - (1. - u).powi(4)) * radius * (1. + 0.13 * i.cos());
                let o = add(p, [a.cos() * r, 0., a.sin() * r]);
                [o[0], land.floor(o[0], o[2]) + 0.14 + 0.34 * (f * PI).sin(), o[2]]
            };
            if n % 3 == 0 {
                k.plume(Sheet::Wave, i, u, ink(ICHOR, 1.52 * g), 14, &ring, &|f| 0.56 * (f * PI).sin())
            }
            if n % 2 == 0 {
                k.vapour(ring(0.5), 1.93 + 2. * u, i, u, [0.23, 0.003, 0.015])
            }
        }
    }
}
