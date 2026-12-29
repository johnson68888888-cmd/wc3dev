//! The blade and its wake follow the hand through the change of form.
use super::*;

impl Body<'_> {
    /// Awake he is greater than the metres he was modelled in.
    fn grown(&self) -> f32 {
        if self.of.form == crate::war::GOD { GROWN } else { 1. }
    }
    fn posed(&self, t: f32) -> f32 {
        let c = &self.of.clip;
        c[1] + sat(t / c[0]) * (c[2] - 1.)
    }
    /// The bone `name` at pose `at`, on a smooth way through the baked poses `within` a clip.
    pub fn frame(&self, name: &str, at: f32, within: [f32; 2]) -> Option<Frame> {
        let n = self.rig.names.len();
        let i = self.rig.names.iter().position(|n| n == name)?;
        let low = at.floor().min(within[1] - 1.).max(within[0]);
        let u = sat(at - low);
        let row = |k: f32, i: usize| {
            let f = (low + k).clamp(within[0], within[1]) as usize;
            self.rig.rows.get(f * n + i).copied()
        };
        let curve = |i: usize| -> Option<P3> {
            let [a, b, c, d] = [row(-1., i)?, row(0., i)?, row(1., i)?, row(2., i)?];
            Some(std::array::from_fn(|j| {
                let (p, q) = ((c[j] - a[j]) * 0.5, (d[j] - b[j]) * 0.5);
                let (u2, u3) = (u * u, u * u * u);
                b[j] * (2. * u3 - 3. * u2 + 1.) + p * (u3 - 2. * u2 + u) + c[j] * (3. * u2 - 2. * u3) + q * (u3 - u2)
            }))
        };
        let (s, c) = self.yaw.sin_cos();
        let g = self.grown();
        let turn = |[f, y, r]: P3| [s * f - c * r, y, c * f + s * r];
        let y = swing(row(0., i + 2)?, row(1., i + 2)?, u);
        let x = curve(i + 1)?;
        let x = storm::unit(less(x, mul(y, dot(x, y))));
        Some(Frame { p: add(self.p, turn(mul(curve(i)?, g))), axes: [turn(x), turn(y), turn(cross(x, y))] })
    }
    pub fn whole(&self) -> [f32; 2] {
        let c = &self.of.clip;
        [c[1], c[1] + c[2] - 1.]
    }
    fn long(&self) -> f32 {
        self.grown() * if self.of.form == crate::war::GOD { BRANDED[1] } else { 1. }
    }
}
/// Between two directions along the arc: a fast blade turns more than a quarter circle from one pose to the next.
fn swing(a: P3, b: P3, u: f32) -> P3 {
    let (a, b) = (storm::unit(a), storm::unit(b));
    let angle = dot(a, b).clamp(-1., 1.).acos();
    let whole = angle.sin();
    if whole < 1e-3 {
        return if u < 0.5 { a } else { b };
    }
    add(mul(a, ((1. - u) * angle).sin() / whole), mul(b, (u * angle).sin() / whole))
}
/// Too fast to be seen: between which seconds of a clip.
fn unseen(act: Stunt, t: f32) -> bool {
    act == Stunt::Flash && t > 0.56 && t < 1.3 || act == Stunt::Seven && t > 0.55 && t < 1.48
}
/// Whether his blade cuts the air at second `t` of a clip.
fn cuts(act: Stunt, t: f32) -> bool {
    use Stunt::*;
    matches!(act, Cleave | Rift | Starfall | Sunder | Reap | Flash | Pyre | Blades | Arise | Seven)
        && !unseen(act, t)
        && !(act == Arise && t < 1.62)
        && !(act == Seven && t > 2.4)
}
/// The sheet behind the blade: night with one thin cold line, or awake a sheet of fire.
fn wake(s: &mut Storm, b: &Body) {
    let sun = b.of.form == crate::war::GOD;
    let lasts = if sun { 0.34 } else { 0.2 };
    const STEPS: i32 = 80;
    let floor = s.floor(b.p[0], b.p[2]);
    let gap = lasts / STEPS as f32;
    let speed = mul(less([b.of.p.0, 0., b.of.p.1], [b.of.prev.0, 0., b.of.prev.1]), 1. / (DT * b.of.k));
    let blade = |t: f32| -> Option<(P3, P3)> {
        let f = b.frame("Blade", b.posed(t), b.whole())?;
        let p = add(add(f.p, [0., floor, 0.]), mul(speed, t - b.t));
        Some((add(p, mul(f.axes[1], ROOT * b.long())), add(p, mul(f.axes[1], TIP * b.long()))))
    };
    let mut last: Option<(P3, P3, f32)> = None;
    for i in 0..=STEPS {
        let t = b.t - gap * i as f32;
        if t < 0.02 || !cuts(b.of.act, t) {
            break;
        }
        let (Some((root, tip)), Some((_, was))) = (blade(t), blade(t - 0.02)) else { return };
        let d = less(tip, was);
        let power = sat((dot(d, d).sqrt() / 0.02 - 45.) / 70.);
        if let Some((r0, t0, p0)) = last
            && p0.max(power) > 0.02
        {
            let left = |k: i32| 1. - k as f32 / STEPS as f32;
            // Only the fire is told from the night by the sign of what is left.
            let hue = if sun { 1. } else { -1. };
            let mut row = [0.; 16];
            for (i, p) in [r0, t0, root, tip].iter().enumerate() {
                row[i * 3..i * 3 + 3].copy_from_slice(p)
            }
            row[12..].copy_from_slice(&[hue * (left(i - 1) + 1e-3), left(i), p0, power]);
            s.works.night.add(Thing::Cut, row)
        }
        last = Some((root, tip, power))
    }
}
fn within(t: f32, a: f32, b: f32) -> f32 {
    sat((t - a) / (b - a))
}
/// How much fire is in his sword: the fire of six shadows comes back into it, and goes out of it with the cut.
fn drunk(act: Stunt, t: f32) -> f32 {
    match act {
        Stunt::Death => 0.,
        Stunt::Arise => within(t, 1.6, 1.7),
        Stunt::Seven if t < 2. => 1. + 2.2 * within(t, 1.6, 1.95),
        Stunt::Seven => 1. + 2.2 * (-(t - 2.) * 5.).exp(),
        _ => 1.,
    }
}
/// The sheet of his blade, the light in his chest; awake the fire on his sword and the soul between his ribs.
pub fn breathe(s: &mut Storm, b: &Body, before: Option<&Rig>) {
    let (act, t) = (b.of.act, b.t);
    wake(s, b);
    if act == Stunt::Arise {
        torn(s, b, before)
    }
    if unseen(act, t) {
        return;
    }
    if b.of.form != crate::war::GOD {
        if act == Stunt::Death {
            return;
        }
        let Some(f) = b.frame("Chest", b.pose, b.whole()) else { return };
        let (dx, dz) = turned(b.yaw, 1.6);
        let n = b.of.count as f32;
        let full = if n >= 3. { 0.35 } else { 0. };
        let floor = s.floor(b.p[0], b.p[2]);
        let p = [f.p[0] + dx, f.p[1] + 0.6 + floor, f.p[2] + dz];
        s.glow(p, 1.3 + 0.3 * n, DARK, 0.12 + 0.12 * n + full);
        return;
    }
    awakened(s, b, act, t)
}
fn awakened(s: &mut Storm, b: &Body, act: Stunt, t: f32) {
    let floor = s.floor(b.p[0], b.p[2]);
    let up = |mut f: Frame| {
        f.p[1] += floor;
        f
    };
    let g = b.grown();
    // Its far end comes after the swing: where it was a moment ago, in the metres of the thing itself.
    let sway = |name: &str, end: P3, size: P3, lags: f32, most: f32| -> Option<(Frame, P3)> {
        let now = b.frame(name, b.pose, b.whole())?;
        let was = b.frame(name, b.posed(t - lags), b.whole())?;
        let on = |f: &Frame| (0..3).fold(f.p, |p, i| add(p, mul(f.axes[i], end[i] * size[i])));
        let d = if b.of.loops { [0.; 3] } else { less(on(&was), on(&now)) };
        let own: P3 = std::array::from_fn(|i| dot(d, now.axes[i]) / size[i]);
        let k = (most / dot(own, own).sqrt().max(1e-3)).min(1.);
        Some((up(now), mul(own, k)))
    };
    let burn = drunk(act, t);
    let size = [g * BRANDED[0], g * BRANDED[1], g * BRANDED[0]];
    if burn > 0.01
        && let Some((f, d)) = sway("Blade", [0., FIRE, 0.], size, 1. / 13., 6.5)
    {
        s.works.night.add(Thing::Sheath, f.row(size, [burn, d[0], d[1], d[2]]))
    }
    let lives = match act {
        Stunt::Death => (-t * 1.6).exp(),
        Stunt::Arise => within(t, 0.75, 1.25),
        _ => 1.,
    };
    let lit = 0.95 + 0.22 * b.of.count as f32;
    let soul = (0.62 + lit * 0.4).min(1.5) * lives;
    if soul < 0.02 {
        return;
    }
    if let Some((f, d)) = sway("Chest", [0.; 3], [g; 3], 1. / 9., 1.5) {
        s.works.night.add(Thing::Heart, f.row([g; 3], [soul, d[0], d[1], d[2]]));
        let p = add(f.p, add(mul(f.axes[0], 1.355 * g), mul(f.axes[1], 0.05 * g)));
        s.glow(p, 2.1, DARK, 0.42 * soul);
        if let Some(h) = b.frame("Head", b.pose, b.whole()) {
            for side in [1., -1.] {
                let mut row = up(h);
                row.axes[2] = mul(row.axes[2], side);
                s.works.night.add(Thing::Eye, row.row([g; 3], [soul, d[0], d[1], d[2]]))
            }
        }
    }
}
/// Until he tears it out the sword is in the body he left: from there it goes over into his hand.
fn torn(s: &mut Storm, b: &Body, before: Option<&Rig>) {
    let u = within(b.t, 1.44, 1.6);
    let Some(rig) = before.filter(|_| u > 0. && u < 1.) else { return };
    let knelt = Body { of: b.of, rig, pose: 0., t: b.t, p: b.p, yaw: b.yaw };
    let last = rig.rows.len() as f32 / rig.names.len().max(1) as f32 - 1.;
    let Some(mut from) = knelt.frame("Blade", last, [last - 1., last]) else { return };
    let Some(to) = b.frame("Blade", b.pose, b.whole()) else { return };
    // The body he left has its first size.
    from.p = add(b.p, mul(less(from.p, b.p), 1. / GROWN));
    let w = u * u * (3. - 2. * u);
    let mut f = from.towards(&to, w);
    f.p[1] += s.floor(b.p[0], b.p[2]);
    let (thick, long) = (1. + (GROWN * BRANDED[0] - 1.) * w, 1. + (GROWN * BRANDED[1] - 1.) * w);
    s.works.night.add(Thing::Sword, f.row([thick, long, thick], [w, 0., 0., 0.]))
}
/// The sword in the hand of a shadow at `p`: `rig` keeps the poses of the shadows after those of the god.
pub fn armed(s: &mut Storm, rig: Option<&Rig>, p: P3, yaw: f32, pose: f32) {
    let Some(rig) = rig else { return };
    let of = Stance {
        id: 0,
        form: crate::war::SUNDER,
        act: Stunt::Idle,
        clip: [1., 0., 1.],
        loops: false,
        t: 0.,
        p: crate::model::P(0., 0.),
        prev: crate::model::P(0., 0.),
        yaw,
        turn: yaw,
        k: 1.,
        count: 0,
        raging: 0.,
        aim: P(0., 0.),
        gate: P(0., 0.),
        held: vec![],
        picks: vec![],
    };
    let b = Body { of: &of, rig, pose, t: 0., p: [0.; 3], yaw };
    if let Some(mut f) = b.frame("Blade", pose, [pose.floor(), pose.floor() + 1.]) {
        f.p = add(p, mul(f.p, SHADE));
        s.held(&f, SHADE)
    }
}
