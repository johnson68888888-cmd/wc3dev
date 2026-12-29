//! Raising the cage and launching its arms around the victims.
use super::*;

mod rupture;
struct Strand {
    seed: f32,
    segments: i32,
    life: f32,
}
/// Seconds of the great move: threads leave, the net closes, tightens, is torn apart, and its victims have fallen.
const RELEASE: f32 = 1.2;
const CATCH: f32 = 2.5;
const TIGHTEN: f32 = 3.38;
const SNAP: f32 = 4.45;
const FALL: f32 = 0.45;
const NET: f32 = 2.52;
/// A single wet thread.
fn thread(k: &mut Kit, path: &dyn Fn(f32) -> P3, wide: f32, c: Hue, life: f32, seed: f32, n: i32) {
    if life >= 0.006 {
        k.plume(Sheet::Thread, paint(seed, 1. - sat(life), c), n, path, &|f| wide * (0.67 + 0.33 * (f * PI).sin()))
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
                self.sever(k, &|f| self.arm(i, f * reach), wide, c, Strand { seed: i as f32, segments: 17, life: 1. })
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
                self.sever(k, &line, 0.046 + 0.027 * press, c, Strand { seed: e * 17. + n, segments: 5, life: 1. });
                if (i + j) % 3 == 0 && j > 1 {
                    let far = (i + 2) % self.n;
                    let other = self.arm(far, self.grown(far).min(v - 0.17));
                    self.sever(
                        k,
                        &|f| mix(a, other, f * u),
                        0.038,
                        VEIN,
                        Strand { seed: 202. + n * 7. + e, segments: 5, life: 1. },
                    )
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
            self.sever(k, &path, wide, c, Strand { seed: 71. + n, segments: 17, life });
            if self.age < 0. {
                let at = path(if fly < 1. { 1. } else { (t * 1.85 + noise(n)).fract() });
                k.spark(at, if master { 0.22 } else { 0.14 }, 1.42 * life, SILK, 1.)
            }
        }
        if (0. ..0.68).contains(&since) {
            let q = self.anchor(i);
            k.toss(Stone::Clod, q, i, 21, since, Toss { reach: 1.04, up: 0.94, size: 0.135, wet: 0.31 });
            k.spray(q, since / 0.45, self.b.forward, 1.46, ICHOR, Spray::Blood.scatter(66 + i, 7));
            k.halo(q, 0.84, ICHOR, 2.12 * (-since * 10.).exp())
        }
    }
}
