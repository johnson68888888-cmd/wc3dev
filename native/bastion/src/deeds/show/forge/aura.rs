//! What clings to a machine while it moves: footfalls, light gathering before a skill, blades in the hand, wakes of
//! wings, a furnace that breathes. Points on the bodies come from the same pose the picture shows.
use crate::deeds::show::forms::{Glow, Stamp};
mod ascended;
mod emperor;
mod engines;
mod idle;
use super::super::super::sky::{Clip, Feat, Machine, Role, Stance};
use super::*;
use std::collections::BTreeMap;
use std::f32::consts::TAU;

struct Fall {
    x: f32,
    z: f32,
    at: f32,
    weight: f32,
    /// Melt the foot leaves in its print, 0..1.
    hot: f32,
    seed: i32,
}
/// What must be known of the moments before: which feet were up, where points have just been.
#[derive(Default)]
pub struct Memory {
    raised: BTreeMap<(u32, usize), bool>,
    falls: Vec<Fall>,
    /// Where each held his sun when he began to bring it down.
    held: BTreeMap<u32, P3>,
    trails: BTreeMap<(u32, usize), Vec<[f32; 4]>>,
}
/// One machine at the moment that is drawn.
pub struct Wearer<'a> {
    st: &'a Stance,
    m: &'a Machine,
    rules: &'a Forge,
    fig: Figure<'a>,
    p: P3,
    /// Seconds into its move.
    t: f32,
}
const FEET: [&str; 4] = ["foot0", "foot1", "foot2", "foot3"];
pub const HANDS: [&str; 2] = ["hand0", "hand1"];
pub const TIPS: [&str; 4] = ["tip0", "tip1", "tip2", "tip3"];
/// Room for the trails of one body.
const PALM: usize = 8;

impl<'a> Wearer<'a> {
    fn new(st: &'a Stance, r: &'a Forge, rigs: &'a BTreeMap<u16, Rig>, lag: f32) -> Option<Self> {
        let back = lag / DT;
        let fig = Figure::new(&st.row, rigs.get(&(st.k.index() as u16)), back);
        Some(Self {
            st,
            m: r.machine(st.k)?,
            rules: r,
            p: fig.p,
            fig,
            t: if st.fell < 0. { (st.t - lag).max(0.) } else { (st.fell - lag).max(0.) },
        })
    }
    fn has(&self, name: &str) -> bool {
        self.fig.has(name)
    }
    /// Where a point of its body is.
    fn on(&self, name: &str) -> P3 {
        self.fig.on(name).unwrap_or([self.p[0], self.p[1] + self.st.row[5] * self.m.high * 0.5, self.p[2]])
    }
    fn clip(&self) -> Option<&'a Clip> {
        self.st.act.map(|a| self.m.clip(a))
    }
    fn walking(&self) -> bool {
        self.st.act.is_none() && self.st.walks
    }
    /// The way it looks, on the plane.
    fn way(&self) -> (f32, f32) {
        self.st.yaw.sin_cos()
    }
    /// `d` metres ahead of `p` along `yaw`.
    fn out(&self, p: P3, d: f32, yaw: f32) -> P3 {
        let (x, z) = yaw.sin_cos();
        [p[0] + x * d, p[1], p[2] + z * d]
    }
}
/// The hardest blow felt, and where.
struct Felt([f32; 3]);
impl Felt {
    fn shake(&mut self, b: P3, power: f32) {
        if power > self.0[2] {
            self.0 = [b[0], b[2], power]
        }
    }
}
/// One blade of light along `way`, newest first: pointed at both ends, a white edge before and blue behind it.
fn blade(s: &mut Storm, way: &[[f32; 4]], now: f32, wide: f32, power: f32, life: f32) {
    let n = way.len();
    // Seen at too few places it would be a bar.
    if n < 4 {
        return;
    }
    // A curve through the places it was seen at, however few they are.
    const FINE: usize = 5;
    let at = |i: usize| {
        let (k, t) = (i / FINE, (i % FINE) as f32 / FINE as f32);
        let q = |o: usize| way[(k + o).saturating_sub(1).min(n - 1)];
        let (a, b, c, d) = (q(0), q(1), q(2), q(3));
        std::array::from_fn::<f32, 4, _>(|j| {
            b[j] + 0.5
                * t
                * (c[j] - a[j]
                    + t * (2. * a[j] - 5. * b[j] + 4. * c[j] - d[j] + t * (3. * (b[j] - c[j]) + d[j] - a[j])))
        })
    };
    let last = (n - 1) * FINE;
    for (ink, k, slip) in [(BLUE, 1., 0.), ([1.3, 1.6, 2.1], 0.3, 0.25)] {
        for i in 0..=last {
            let (q, a, b) = (at(i), at(i.saturating_sub(1)), at((i + 1).min(last)));
            let p = [q[0], q[1], q[2]];
            let across = unit(cross([a[0] - b[0], a[1] - b[1], a[2] - b[2]], less(s.eye, p)));
            let u = (1. - (now - q[3]) / life).clamp(0., 1.);
            // Full a little behind the point, drawn out to nothing.
            let w = wide * 0.24 * k * u.powf(1.4) * ((1. - u) * 7. + 0.12).min(1.);
            s.point(i == 0, add(p, mul(across, slip * w)), mul(across, w), ink, power * 0.85 * u)
        }
    }
}
/// Light left in the air by a moving point: `life` seconds of its path.
fn trail(s: &mut Storm, b: &Wearer, key: usize, p: P3, wide: f32, power: f32, life: f32) {
    let now = s.time;
    let mut at = s.memory.trails.remove(&(b.st.id, key)).unwrap_or_default();
    if at.last().is_some_and(|l| now < l[3]) {
        at.clear()
    }
    at.retain(|q| now - q[3] <= life);
    if power > 0. {
        let mut way: Vec<[f32; 4]> = at.iter().rev().copied().collect();
        way.insert(0, [p[0], p[1], p[2], now]);
        blade(s, &way, now, wide, power.min(1.), life)
    }
    if at.last().is_none_or(|l| now > l[3]) {
        at.push([p[0], p[1], p[2], now])
    }
    s.memory.trails.insert((b.st.id, key), at);
}
pub fn draw(s: &mut Storm, stage: &Stage, r: &Forge, lag: f32) -> [f32; 3] {
    let mut felt = Felt([0.; 3]);
    let there = |id: u32| stage.stances.iter().any(|b| b.id == id);
    s.memory.raised.retain(|k, _| there(k.0));
    s.memory.trails.retain(|k, _| there(k.0));
    s.memory.held.retain(|k, _| there(*k));
    let rigs = std::mem::take(&mut s.rigs);
    for st in &stage.stances {
        if let Some(b) = Wearer::new(st, r, &rigs, lag) {
            one(s, &b, &mut felt)
        }
    }
    s.rigs = rigs;
    steps(s);
    felt.0
}
fn one(s: &mut Storm, b: &Wearer, felt: &mut Felt) {
    // Whoever has just come into sight has no picture yet.
    if b.st.row[5] == 0. {
        return;
    }
    walk(s, b, felt);
    if b.st.fell >= 0. {
        return wreck(s, b);
    }
    idle::draw(s, b);
    match b.m.role {
        Role::Emperor | Role::Ascended => emperor::aura(s, b, felt),
        Role::Arbiter => engines::judge(s, b),
        Role::Titan => engines::titan(s, b, felt),
        Role::Drake => engines::drake(s, b),
        Role::Falcon => engines::wake(s, b),
        _ if b.st.act == Some(Feat::Skill) => engines::gather(s, b, felt),
        _ => {}
    }
}
/// A foot that comes down is felt: seen on the bones themselves, whatever the clip.
fn walk(s: &mut Storm, b: &Wearer, felt: &mut Felt) {
    // How high its joints rest, and what one step weighs.
    let (high, weight) = match b.m.role {
        Role::Guard => (0.3, 0.42),
        Role::Scorpion => (0.23, 0.15),
        Role::Titan => (0.45, 1.3),
        Role::Drake => (0.4, 0.65),
        Role::Emperor => (0.83, 1.7),
        Role::Ascended => (1.05, 1.7),
        _ => return,
    };
    for (k, name) in FEET.iter().enumerate().filter(|f| b.has(f.1)) {
        let [x, y, z] = b.on(name);
        let up = y - s.floor(x, z) - high;
        let was = s.memory.raised.entry((b.st.id, k)).or_default();
        if up > 0.14 {
            *was = true
        } else if *was && up < 0.05 {
            *was = false;
            if s.memory.falls.len() < 40 {
                let hot = if b.m.role == Role::Titan { 0.75 } else { 0. };
                let seed = (x * 31. + z * 17.).floor() as i32;
                s.memory.falls.push(Fall { x, z, at: s.time, weight, hot, seed })
            }
            felt.shake(b.p, 0.045 * weight * weight)
        }
    }
}
fn steps(s: &mut Storm) {
    let now = s.time;
    let mut falls = std::mem::take(&mut s.memory.falls);
    falls.retain(|f| (0. ..=1.1).contains(&(now - f.at)));
    for f in &falls {
        let a = now - f.at;
        let w = f.weight;
        if w > 1.2 {
            trodden(s, f, a)
        }
        let n = (4. + w * 6.).round() as i32;
        let y = s.floor(f.x, f.z);
        for k in 0..n {
            let (d, c) = (k as f32 / n as f32 * TAU + f.seed as f32).sin_cos();
            let r = w * (0.5 + 1.5 * out3(a * 5.));
            let p = [f.x + c * r, y + 0.2 + a * 0.6, f.z + d * r];
            s.dust(p, w * (0.7 + a * 1.4), f.seed + k, 0.2 + a * 0.75);
            if w < 0.8 || a > 0.45 || k % 2 == 1 {
                continue;
            }
            let h = 2.4 * a * (1. + dice(f.seed + k, 2)) - 7. * a * a;
            if h > 0. {
                let p = [f.x + c * r * 1.2, y + h, f.z + d * r * 1.2];
                s.from(f.x, f.z, f.seed + k);
                s.rubble(Relic::Rock, p, [0.12, 0.1, 0.13], [k as f32, a * 9., a * 6.], 0.)
            }
        }
    }
    s.memory.falls = falls
}
/// Under the heaviest the ground gives: slabs tip up round the foot, and the crack stays.
fn trodden(s: &mut Storm, f: &Fall, a: f32) {
    let w = f.weight;
    if a < 0.05 {
        s.scorch([f.x, f.z], 0.75 * w, [0., 0.75, f.hot], 0.8)
    }
    for i in 0..7 {
        let turn = i as f32 * 0.898 + f.seed as f32;
        let r = w * (0.55 + 0.25 * dice(f.seed + i, 1));
        let size = 0.3 + 0.35 * dice(f.seed + i, 2);
        s.plate(Stamp([f.x + turn.cos() * r, f.z + turn.sin() * r], size, turn), a * 1.9, f.seed + i, 0.)
    }
}
/// The light goes out of a wreck in short circuits.
fn wreck(s: &mut Storm, b: &Wearer) {
    let t = b.t;
    if t > 3.2 {
        return;
    }
    let flick = if dice((s.time * 9.).floor() as i32, 1) > 0.55 { 1. - t / 3.2 } else { 0. };
    // What current is left creeps over its own broken parts and slips into the ground beside them.
    let parts: Vec<P3> =
        ["core0", "core1", "heart", "hub"].iter().chain(&FEET).filter(|n| b.has(n)).map(|n| b.on(n)).collect();
    if flick > 0. && !parts.is_empty() {
        let own = (s.time * 9.).floor() as i32;
        for k in 0..2 {
            let p = parts[(dice(own + k, 803) * parts.len() as f32) as usize % parts.len()];
            s.crawl(p, 0.26, 5 + k, 4, flick * 0.8, PALE);
            let (x, z) = (p[0] + dice(own + k, 804) * 0.9 - 0.45, p[2] + dice(own + k, 805) * 0.9 - 0.45);
            let ground = s.floor(x, z) + 0.04;
            if p[1] - ground < 1.2 {
                s.arc(p, [x, ground, z], own + k, 0.16, Glow(PALE, flick * 0.7), 1.)
            }
        }
    }
    if t < 0.3 {
        s.glow(add(b.p, [0., 1.4, 0.]), 5., AMBER, 1.3 * (1. - t / 0.3))
    }
    for k in 0..5 {
        let u = (t * 0.45 + k as f32 / 5.) % 1.;
        let (d, c) = (k as f32 * 2.4).sin_cos();
        s.fumes(add(b.p, [d * 0.5, 0.5 + u * 2.6, c * 0.5]), 0.7 + u * 1.4, k, 0.05 + u * 0.9)
    }
}
