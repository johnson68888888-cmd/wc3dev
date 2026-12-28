//! What the fallen emperor and the eclipsed god are drawn with: crags of black glass that shoot out of the ground and
//! come apart, the torn fire of the corona, crescents and leaping arcs of it, burning swords, the sheet his blade leaves
//! in the air, black shadows, and a cut in the air itself.
use super::super::super::doom::Stunt;
use super::blood::Red;
use super::*;

/// The lists in the order of the client's layers.
#[derive(Clone, Copy)]
enum Thing {
    Fire,
    Gob,
    Shard,
    Spire,
    Crag,
    Crescent,
    Arc,
    Sword,
    Sheath,
    Cut,
    Shade,
    Lens,
    Maw,
    Heart,
    Eye,
}
const THINGS: usize = 15;
const ROOM: [usize; THINGS] = [34, 420, 900, 190, 64, 24, 16, 12, 14, 160, 6, 1, 1, 2, 4];
#[derive(Default)]
pub struct Night {
    pub lists: [Vec<[f32; 16]>; THINGS],
}
impl Night {
    pub(super) fn rows(&mut self) -> impl Iterator<Item = (Row, &mut Vec<[f32; 16]>)> {
        self.lists.iter_mut().enumerate().map(|(i, l)| (if i == 0 { Row::Wall } else { Row::Solid }, l))
    }
    fn add(&mut self, of: Thing, row: [f32; 16]) {
        let list = &mut self.lists[of as usize];
        if list.len() < ROOM[of as usize] {
            list.push(row)
        }
    }
}
pub const COLD: Hue = [0.62, 0.6, 1.];
pub const DARK: Hue = [0.34, 0.1, 0.85];
pub const CORONA: Hue = [1., 0.46, 0.1];
type Hue = super::super::storm::Hue;

/// The sword's own measures along its blade: where the edge begins, its point, and how far its fire reaches.
const ROOT: f32 = 2.9;
const TIP: f32 = 10.5;
const FIRE: f32 = 13.5;
/// Awake he is as many times his size, and his sword as many times as thick and as long.
const GROWN: f32 = 1.32;
const BRANDED: [f32; 2] = [1.18, 1.32];
const SHADE: f32 = 1.15;

#[derive(Clone, Copy)]
pub enum Stone {
    Shard,
    Spire,
    Crag,
    /// Of blood set hard: a splinter, a thorn and a tall spire.
    Chip,
    Thorn,
    Pike,
}
/// One crag: `long` metres high, leaning `lean` towards `turn`, whole for `stands` seconds; `slim`: its width to its
/// height.
#[derive(Clone, Copy)]
pub struct Crag {
    pub kind: Stone,
    pub turn: f32,
    pub lean: f32,
    pub long: f32,
    pub slim: f32,
    pub stands: f32,
    pub pieces: i32,
    pub fling: f32,
}
impl Default for Crag {
    fn default() -> Self {
        Self { kind: Stone::Spire, turn: 0., lean: 0., long: 1., slim: 1., stands: 1., pieces: 7, fling: 7. }
    }
}
/// `n` splinters up to `size` metres thrown from a point at up to `speed`; `up`: how steeply. With a `yaw` most of them
/// go that way.
#[derive(Clone, Copy)]
pub struct Wreck {
    pub n: i32,
    pub speed: f32,
    pub size: f32,
    pub up: f32,
    pub yaw: Option<f32>,
    pub heat: f32,
    /// Of blood set hard, not of glass.
    pub blood: bool,
}
impl Default for Wreck {
    fn default() -> Self {
        Self { n: 1, speed: 1., size: 1., up: 0.7, yaw: None, heat: 1., blood: false }
    }
}
/// A ring of fire torn up `r` metres round, `high`, stretched to `long` along `yaw`, its lip thrown `out`.
#[derive(Clone, Copy)]
pub struct Ring {
    pub r: f32,
    pub high: f32,
    pub long: f32,
    pub yaw: f32,
    pub out: f32,
}
pub fn round(r: f32, high: f32, out: f32) -> Ring {
    Ring { r, high, long: r, yaw: 0., out }
}
/// How the cut in the air is: how much of its length is drawn, metres its halves have slipped and it draws the picture
/// in, half its height, heat of the hair and of the lips.
#[derive(Clone, Copy, Default)]
pub struct Rift {
    pub drawn: f32,
    pub slip: f32,
    pub sucks: f32,
    pub gape: f32,
    pub line: f32,
    pub heat: f32,
}
/// Out of the ground with a jerk, a little past its height and back.
pub fn jut(t: f32) -> f32 {
    if t <= 0. { 0. } else { 1. - (-t * 22.).exp() * (t * 26.).cos() }
}
impl Mark {
    /// Place `ahead` and `right` of where the sign was made, `turn` off its yaw.
    pub fn from(&self, ahead: f32, right: f32, turn: f32) -> (f32, f32) {
        let (s, c) = (self.yaw + turn).sin_cos();
        (self.p[0] + s * ahead - c * right, self.p[2] + c * ahead + s * right)
    }
    /// Seconds since its maker was broken off, at the age `a`.
    pub fn broke(&self, a: f32) -> Option<f32> {
        self.cut.map(|c| a - c)
    }
}
/// Place and axes of something that is held.
#[derive(Clone, Copy)]
pub struct Frame {
    pub p: P3,
    pub axes: [P3; 3],
}
impl Frame {
    fn row(&self, size: P3, own: [f32; 4]) -> [f32; 16] {
        let [x, y, z] = self.axes;
        ink::place(self.p, mul(x, size[0]), mul(y, size[1]), mul(z, size[2]), own)
    }
    /// The same thing `u` 0..1 of the way to where `to` is.
    fn towards(&self, to: &Self, u: f32) -> Self {
        let y = super::super::storm::unit(part(self.axes[1], to.axes[1], u));
        let x = part(self.axes[0], to.axes[0], u);
        let x = super::super::storm::unit(less(x, mul(y, dot(x, y))));
        Self { p: part(self.p, to.p, u), axes: [x, y, cross(x, y)] }
    }
}
impl Storm {
    /// One jolt of the ground `at` seconds after a sign that is `a` old.
    pub fn thud(&mut self, x: f32, z: f32, a: f32, at: f32, power: f32) {
        if a >= at && a <= at + self.dt && power > self.jolt[2] {
            self.jolt = [x * self.lens, z * self.lens, power]
        }
    }
    /// A piece of black glass along `way`. A shard has its middle at `p`, the others their foot.
    #[allow(clippy::too_many_arguments)]
    pub fn glass(&mut self, kind: Stone, p: P3, way: P3, spin: f32, long: f32, wide: f32, heat: f32) {
        if long < 0.04 || wide < 0.02 {
            return;
        }
        let foot = if matches!(kind, Stone::Shard | Stone::Chip) { 0. } else { long * 0.5 };
        let mid = add(p, mul(super::super::storm::unit(way), foot));
        let row = aligned(mid, way, spin, long, wide, [heat, 0., 0., 0.]);
        match kind {
            Stone::Shard => self.works.night.add(Thing::Shard, row),
            Stone::Spire => self.works.night.add(Thing::Spire, row),
            Stone::Crag => self.works.night.add(Thing::Crag, row),
            Stone::Chip => self.red(Red::Shard, row),
            Stone::Thorn => self.red(Red::Thorn, row),
            Stone::Pike => self.red(Red::Spire, row),
        }
    }
    /// Splinters `b` seconds after they were thrown from `p`: they turn over until they lie, and then they lie flat.
    pub fn splinters(&mut self, p: P3, b: f32, w: Wreck, seed: i32) {
        const LIFE: f32 = 2.8;
        if b <= 0. || b > LIFE {
            return;
        }
        let run = (1. - (-1.5 * b).exp()) / 1.5;
        for i in 0..w.n {
            let j = seed + i * 7;
            let turn = w.yaw.map_or(dice(j, 1) * TAU, |y| y + (dice(j, 1) - 0.5) * 1.5);
            let (dx, dz) = turned(turn, w.speed * (0.25 + 0.75 * dice(j, 2)) * run);
            let (x, z) = (p[0] + dx, p[2] + dz);
            let lift = w.speed * w.up * (0.1 + 0.9 * dice(j, 3));
            let left = sat((LIFE - b - 0.5 * dice(j, 5)) * 2.4);
            let long = w.size * (0.22 + 0.78 * dice(j, 4).powi(2)) * left;
            let floor = self.floor(x, z) + long * 0.13;
            let y = p[1] + lift * b - 10. * b * b;
            let lies = sat((floor + 0.5 - y) * 1.6);
            let fell = (lift + (lift * lift + 40. * (p[1] - floor).max(0.)).sqrt()) / 20.;
            let (q, c) = (b.min(fell) * (3. + 8. * dice(j, 6)) + i as f32).sin_cos();
            let (ws, wc) = (turn + i as f32).sin_cos();
            let way = [q * ws, c * (1. - 0.88 * lies) + 0.08, q * wc];
            let kind = if w.blood { Stone::Chip } else { Stone::Shard };
            self.glass(kind, [x, y.max(floor), z], way, j as f32, long, long * 1.15, w.heat * (-b * 1.6).exp())
        }
    }
    /// One crag at (x, z), `a` seconds after it broke out of the ground.
    pub fn crag(&mut self, x: f32, z: f32, a: f32, c: Crag, seed: i32) {
        if a <= 0. {
            return;
        }
        let (tilt, up) = c.lean.sin_cos();
        let (dx, dz) = turned(c.turn, tilt);
        let way = [dx, up, dz];
        let foot = [x, self.floor(x, z), z];
        let b = a - c.stands;
        if b <= 0. {
            let sunk = -c.long * (1. - jut(a)) - c.long * 0.07;
            let heat = 0.25 + 2.2 * (-a * 5.).exp() + 2.4 * sat(1. + b / 0.22).powi(2);
            self.glass(c.kind, add(foot, mul(way, sunk)), way, dice(seed, 9) * TAU, c.long, c.long * c.slim, heat);
            return;
        }
        let blood = matches!(c.kind, Stone::Thorn);
        for k in 0..2 {
            let p = add(foot, mul(way, c.long * (0.22 + 0.4 * k as f32)));
            let n = (c.pieces + 1) / 2;
            let w = Wreck {
                n,
                speed: c.fling,
                size: c.long * 0.42,
                up: 0.55,
                yaw: Some(c.turn),
                heat: if blood { 0.6 } else { 2. },
                blood,
            };
            self.splinters(p, b, w, seed + k * 91)
        }
    }
    /// A drop of the corona's fire, drawn out along its velocity.
    pub fn ember(&mut self, p: P3, v: P3, size: f32, heat: f32) {
        if size < 0.02 {
            return;
        }
        let speed = dot(v, v).sqrt();
        let long = 1. + (speed * 0.11).min(1.6);
        let y = if speed > 0.01 { mul(v, 1. / speed) } else { [0., 1., 0.] };
        self.works.night.add(Thing::Gob, rod(p, y, size / long.sqrt(), size * long, [heat, 0., 0., 0.]))
    }
    /// Fire of the corona torn up from a ring, `b` seconds after.
    pub fn corona(&mut self, x: f32, z: f32, b: f32, w: Ring, seed: i32) {
        if b <= 0. || b > 1.1 {
            return;
        }
        let (rise, hang, fall) = (0.12, 0.1, 0.62);
        if b < rise + hang + fall {
            let own = [0., self.lens, 0., 0.];
            let row = [x, z, w.yaw, w.r, w.long, w.high, w.out, b, rise, hang, fall, seed as f32];
            let mut all = [0.; 16];
            all[..12].copy_from_slice(&row);
            all[12..].copy_from_slice(&own);
            self.works.night.add(Thing::Fire, all)
        }
        for i in 0..16 {
            let j = seed + i * 5;
            let turn = (i as f32 + dice(j, 1)) / 16. * TAU;
            let v = 3. + 9. * dice(j, 2);
            let lift = w.high * (1.2 + 1.6 * dice(j, 3));
            let (dx, dz) = turned(turn, 1.);
            let (px, pz) = (x + dx * (w.r + v * b), z + dz * (w.r + v * b));
            let floor = self.floor(px, pz);
            let y = floor + lift * b - 11. * b * b;
            if y >= floor {
                let size = 0.75 * (0.3 + 0.7 * dice(j, 4).powi(2)) * sat((1.1 - b) * 2.4);
                self.ember([px, y, pz], [dx * v, lift - 22. * b, dz * v], size * 0.8, 0.75 - 0.2 * b)
            }
        }
    }
    /// Earth and dust thrown up at (x, z).
    pub fn stirred(&mut self, x: f32, z: f32, b: f32, size: f32, n: i32, seed: i32) {
        if b <= 0. {
            return;
        }
        self.hurl(x, z, size * 0.4, b, n, 5. + size * 2., size * 0.45, seed);
        if b >= 1.1 {
            return;
        }
        for i in 0..3 {
            let (dx, dz) = turned(i as f32 / 3. * TAU + seed as f32, size * (0.4 + 1.1 * spent(b * 5.)));
            let (px, pz) = (x + dx, z + dz);
            let p = [px, self.floor(px, pz) + 0.4 + b, pz];
            self.clod(p, size * (0.55 + b * 0.7), seed + i, 0.08 + b * 0.8, CLOD)
        }
    }
    /// A crescent of fire flying towards `yaw`, its foremost point at `p`, `wide` metres to each side and `deep` from
    /// front to back; `tilt` rolls it about its way. `left` 0..1 of its life.
    #[allow(clippy::too_many_arguments)]
    pub fn slash(&mut self, p: P3, yaw: f32, tilt: f32, wide: f32, deep: f32, left: f32, heat: f32, seed: i32) {
        let [x, y, z] = spun([wide, wide * 0.5, deep], yaw, 0., tilt);
        self.works.night.add(Thing::Crescent, ink::place(p, x, y, z, [left, heat, seed as f32, 0.]))
    }
    /// An arc of fire from `p` along `yaw`, `span` metres long and `high`; it is there from `tail` to `head`, 0..1.
    #[allow(clippy::too_many_arguments)]
    pub fn vault(&mut self, p: P3, yaw: f32, span: f32, high: f32, head: f32, tail: f32, heat: f32, seed: i32) {
        if head <= tail {
            return;
        }
        let (dx, dz) = turned(yaw, span * 0.5);
        // The half ring runs from its +x end to its -x end.
        let [x, y, z] = spun([span * 0.5, high, span * 0.5], yaw + TAU * 0.25, 0., 0.);
        let mid = [p[0] + dx, p[1], p[2] + dz];
        self.works.night.add(Thing::Arc, ink::place(mid, x, y, z, [head, tail, heat, seed as f32]))
    }
    /// A burning sword whose point is at `tip`, lying along `way` from hilt to point, `scale` times his first one.
    pub fn sword(&mut self, tip: P3, way: P3, spin: f32, scale: f32) {
        let y = super::super::storm::unit(way);
        let p = add(tip, mul(y, -TIP * scale));
        self.works.night.add(Thing::Sword, aligned(p, y, spin, scale, scale, [1., 0., 0., 0.]));
        self.works.night.add(Thing::Sheath, aligned(p, y, spin, scale, scale, [0.8, 0., 0., 0.]))
    }
    /// The cut in the air through `p` across `yaw`, `half` metres to each side. Its far end is lifted, and it turns about
    /// its own length to face the eye, so that it stands open from every side. Gives back how far it leans.
    pub fn rift(&mut self, p: P3, yaw: f32, half: f32, l: Rift) -> f32 {
        let tilt = lean(self, p, yaw);
        let (st, ct) = tilt.sin_cos();
        let (s, c) = yaw.sin_cos();
        let along = [-c * ct, st, s * ct];
        let out = less(self.eye, p);
        let mut up = super::super::storm::unit(cross(out, along));
        if up[1] < 0. {
            up = mul(up, -1.)
        }
        let out = cross(along, up);
        let lay =
            |wide: f32, high: f32, own: [f32; 4]| ink::place(p, mul(along, wide), mul(up, high), mul(out, 1.), own);
        if l.drawn > 0. {
            self.works.night.add(Thing::Maw, lay(half, 11., [l.drawn, l.gape, l.heat, l.line]))
        }
        if l.slip > 0.01 || l.sucks > 0.01 {
            self.works.night.add(Thing::Lens, lay(half * 1.35, 17., [l.slip * self.lens, l.sucks * self.lens, 0., 0.]))
        }
        tilt
    }
    /// One of the six shadows in pose `pose` of theirs, flying towards `yaw`.
    pub fn shadow(&mut self, p: P3, yaw: f32, pose: f32, [gone, smear, hot]: P3) {
        let [x, y, z] = spun([SHADE; 3], yaw - TAU * 0.25, 0., 0.);
        self.works.night.add(Thing::Shade, ink::place(p, x, y, z, [pose, gone, smear * self.lens, hot]))
    }
    /// What burns in a hand: the sword and its fire.
    fn held(&mut self, f: &Frame, grown: f32) {
        let size = [grown * BRANDED[0], grown * BRANDED[1], grown * BRANDED[0]];
        self.works.night.add(Thing::Sword, f.row(size, [1., 0., 0., 0.]));
        self.works.night.add(Thing::Sheath, f.row(size, [0.8, 0., 0., 0.]))
    }
}
/// How far the cut leans, by where it is seen from: its far end is the higher one.
pub fn lean(s: &Storm, p: P3, yaw: f32) -> f32 {
    let out = less(s.eye, p);
    let far = (yaw.cos() * out[0] - yaw.sin() * out[2]) / out[0].hypot(out[2]).max(0.01);
    0.06 + 0.24 * far
}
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
        let x = super::super::storm::unit(less(x, mul(y, dot(x, y))));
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
    let (a, b) = (super::super::storm::unit(a), super::super::storm::unit(b));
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
