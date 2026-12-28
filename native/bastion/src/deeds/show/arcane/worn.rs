//! What hangs about the court: the element each archmage wears, power gathering where a spell will leave the hand, the
//! master's six lights, a drawn bowstring, floating gear, and frost, embers and seals on those they have marked.
//! What comes off a body stays behind in the air. A ribbon tied to it streams after it.
use super::kit::*;
use super::{Hue, *};
use std::collections::BTreeMap;
use std::f32::consts::PI;

#[derive(Default)]
pub struct Past {
    roots: Vec<[f32; 4]>,
    tails: BTreeMap<i32, Vec<[f32; 4]>>,
    /// Time, place, seed of the marks it left.
    steps: Vec<([f32; 4], i32)>,
    /// Where its floating piece was, how far the slab is on its way round, and how its stones burn.
    seat: Option<Seat>,
    power: f32,
}
#[derive(Default)]
pub struct Memory {
    past: BTreeMap<u32, Past>,
    pub walls: Vec<walls::Wall>,
    /// The court's towers: site, light of their stones, how far a turret has turned and bowed.
    pub dials: Vec<[f32; 4]>,
    pub shapes: bodies::Shapes,
}
#[derive(Clone, Copy)]
pub struct Seat {
    pub at: P3,
    pub yaw: f32,
    pub pitch: f32,
    pub roll: f32,
    pub size: f32,
    pub heat: f32,
    /// How hard it holds to its place: 1 at once.
    pub tight: f32,
    /// The slab's way round: 0 at his back, 1 before him.
    pub way: f32,
}
struct Focus {
    /// The point the power gathers at.
    at: &'static str,
    tint: Hue,
    size: f32,
}
fn focus(id: Id) -> Focus {
    let of = |at, tint, size| Focus { at, tint, size };
    match id {
        Id::Witch => of("staff", STAR, 1.),
        Id::Goddess => of("handR", INK, 0.6),
        Id::Empress => of("handR", SUN, 1.),
        Id::Pyre => of("staff", FIRE, 1.1),
        Id::Frost => of("staff", FROST, 1.1),
        Id::Archon => of("handR", ARCANE, 0.9),
        Id::Thunder => of("handR", THUNDER, 1.),
        Id::Weaver => of("handR", ARCANE, 0.9),
        Id::Flame => of("staff", FIRE, 0.7),
        Id::Storm => of("staff", THUNDER, 0.7),
        Id::Rime => of("staff", FROST, 0.7),
        Id::Archer => of("handR", ARCANE, 0.4),
        Id::Rune => of("handR", ARCANE, 0.5),
        Id::Dawn => of("handR", DAWN, 0.6),
    }
}
/// The archon's violet, dark enough to keep its colour where flames overlap.
const DEEP: Hue = [0.42, 0.16, 1.25];
const MIST: Hue = [0.2, 0.27, 0.34];

pub struct Worn<'a> {
    pub st: &'a Stance,
    pub kin: &'a Kin,
    pub fig: Figure<'a>,
    pub p: P3,
    pub now: f32,
    /// Seconds into its move, or since it fell.
    pub t: f32,
    /// How much of its element there is, and how it flares: 1 at rest, about 2 as a spell gathers.
    pub on: f32,
    pub surge: f32,
}
impl Worn<'_> {
    pub fn on(&self, name: &str) -> P3 {
        self.fig.on(name).unwrap_or(add(self.p, [0., self.kin.high, 0.]))
    }
    pub fn clip(&self) -> Option<&Clip> {
        self.st.act.map(|a| self.kin.clip(a))
    }
    /// A body slides out of its last pose into a new move. Until it has, nothing burns where the new move holds it.
    fn held(&self) -> f32 {
        if self.st.act.is_some() { eased(self.t, 0.06, 0.24) } else { 1. }
    }
    fn down(&self) -> bool {
        self.st.fell >= 0.
    }
    pub fn who(&self) -> i32 {
        self.st.id as i32
    }
    /// `f` metres ahead of it, `up` above its feet and `r` to its right.
    pub fn spot(&self, f: f32, up: f32, r: f32) -> P3 {
        let (sn, cs) = self.st.yaw.sin_cos();
        add(self.p, [sn * f - cs * r, up, cs * f + sn * r])
    }
    fn flicker(&self, k: i32) -> f32 {
        0.8 + 0.2 * (self.now * (6 + k % 5) as f32 + k as f32 * 2.4).sin()
    }
    /// 0..1 of an image that is there: it comes and goes in a breath.
    fn there(&self) -> f32 {
        self.st.ghost.map_or(1., |(from, left)| sat(from / 0.35).min(sat(left / 0.35)))
    }
}
fn sample(list: &[[f32; 4]], t: f32) -> P3 {
    let k = list.iter().rposition(|q| q[3] <= t).unwrap_or(0);
    let (a, b) = (list[k], list[(k + 1).min(list.len() - 1)]);
    let u = if b[3] > a[3] { sat((t - a[3]) / (b[3] - a[3])) } else { 0. };
    part([a[0], a[1], a[2]], [b[0], b[1], b[2]], u)
}
/// Adds `p` to the end. A leap or a clock set back begins anew.
fn remember(list: &mut Vec<[f32; 4]>, p: P3, now: f32) {
    if let Some(l) = list.last() {
        if now < l[3] || (p[0] - l[0]).hypot(p[2] - l[2]) > 2.5 {
            list.clear()
        } else if now - l[3] < 0.015 {
            return;
        }
    }
    list.push([p[0], p[1], p[2], now]);
    while list.len() > 2 && now - list[1][3] > 2. {
        list.remove(0);
    }
}
/// How far from here it stood `age` seconds ago.
pub fn lag_of(w: &Worn, past: &Past, age: f32) -> P3 {
    if past.roots.is_empty() { [0.; 3] } else { less(sample(&past.roots, w.now - age), w.p) }
}
/// The way loose fire leans on it: up and back, more so the faster it goes.
fn lean(w: &Worn, past: &Past, up: f32, back: f32) -> P3 {
    let l = lag_of(w, past, 0.25);
    let (sn, cs) = w.st.yaw.sin_cos();
    unit([l[0] * 1.6 - sn * back, up, l[2] * 1.6 - cs * back])
}
/// `n` motes that leave `from` one after another and live `life` seconds in the air behind it.
pub fn motes(w: &Worn, past: &Past, from: &[P3], n: i32, life: f32, seed: i32, mut draw: impl FnMut(P3, f32, f32)) {
    if from.is_empty() {
        return;
    }
    for k in 0..n {
        let c = w.now / life + dice(k + seed, 641);
        let u = c.fract();
        let own = c.floor() as i32 * 13 + k + seed;
        let p = from[((dice(own, 642) * from.len() as f32) as usize).min(from.len() - 1)];
        let (dx, dz) = (dice(own, 643) - 0.5, dice(own, 644) - 0.5);
        let q = add(add(p, lag_of(w, past, u * life)), [dx * (0.2 + u), 0., dz * (0.2 + u)]);
        draw(q, u, dice(own, 645))
    }
}
/// Marks left every `gap` metres it has gone, each up to `lasts` seconds.
fn steps(w: &Worn, past: &mut Past, gap: f32, lasts: f32) -> Vec<(P3, i32, f32)> {
    let own = &mut past.steps;
    if own.last().is_some_and(|l| w.now < l.0[3]) {
        own.clear()
    }
    match own.last_mut() {
        Some(l) if (w.p[0] - l.0[0]).hypot(w.p[2] - l.0[2]) <= gap => l.0[3] = l.0[3].max(w.now - lasts * 0.45),
        last => {
            let seed = last.map_or(w.who(), |l| l.1) + 1;
            own.push(([w.p[0], w.p[1], w.p[2], w.now], seed))
        }
    }
    while own.len() > 1 && w.now - own[0].0[3] > lasts {
        own.remove(0);
    }
    own.iter().map(|(q, seed)| ([q[0], q[1], q[2]], *seed, w.now - q[3])).collect()
}
/// Tongues of fire `h` tall off `from`, leaning `back` as it goes.
pub fn tongues(s: &mut Storm, w: &Worn, past: &Past, from: &[P3], h: f32, back: f32) {
    let to = Some(lean(w, past, 1., back));
    for (k, p) in from.iter().enumerate() {
        let k = k as i32;
        let tall = h * (0.65 + 0.7 * dice(k, 651)) * w.flicker(k) * w.on * w.surge;
        s.flame(*p, tall, tall * 0.55, k as f32 * 3.7 + w.st.id as f32, 0.9, to)
    }
}
/// Embers that rise off it and are left behind.
pub fn cinders(s: &mut Storm, w: &Worn, past: &Past, from: &[P3], n: i32, rise: f32) {
    motes(w, past, from, n, 1.5, 31, |p, u, d| {
        s.spark(add(p, [0., u * rise * (0.6 + d), 0.]), 0.07 + 0.05 * d, 2.8 * (1. - u) * w.on, 0.62, 1.6)
    })
}
fn blaze(s: &mut Storm, w: &Worn, past: &mut Past) {
    let (wing, hem) = (w.fig.set("wing"), w.fig.set("hem"));
    tongues(s, w, past, &wing, 0.8, 0.7);
    tongues(s, w, past, &hem, 0.62, 0.5);
    let all: Vec<P3> = wing.into_iter().chain(hem).collect();
    cinders(s, w, past, &all, 16, 1.5)
}
/// A ribbon tied to `p` that streams even from one who stands still: `long` seconds of it, swaying, carried off by
/// `blow` metres a second. `look`: joints, width, tint, alpha.
#[allow(clippy::too_many_arguments)]
pub fn tail(
    s: &mut Storm,
    w: &Worn,
    past: &mut Past,
    key: i32,
    p: P3,
    [long, sway]: [f32; 2],
    blow: P3,
    (n, wide, tint, alpha): (i32, f32, Hue, f32),
) {
    let list = past.tails.entry(key).or_default();
    remember(list, p, w.now);
    let born = list[0][3];
    let line = |u: f32| {
        let age = (1. - u) * long;
        let q = sample(list, born.max(w.now - age));
        let wave = (w.now * 3.1 - age * 5.5 + key as f32).sin() * sway * age;
        add(q, [blow[0] * age + blow[2] * wave, blow[1] * age + wave * 0.6, blow[2] * age - blow[0] * wave])
    };
    streamer(s, line, n, wide, tint, alpha, false)
}
/// Splinters of ice turn about her crown, cold falls off her hem, and the ground she stands on freezes.
fn rime(s: &mut Storm, w: &Worn, past: &mut Past) {
    let off = lag_of(w, past, 0.12);
    for k in 0..9 {
        let f = k as f32;
        let turn = f / 9. * TAU + w.now * 0.55;
        let up = w.kin.tall * 0.86 + 0.16 * (f * 1.7).sin() + 0.06 * (w.now * 1.6 + f).sin();
        let p = round(add(w.p, off), turn, 0.72 + 0.16 * (f * 2.1).sin(), up);
        let long = (0.34 + 0.2 * dice(k, 661)) * w.on * (0.7 + 0.3 * w.surge);
        s.ice(Ice::Shard, p, [turn.cos() * 0.55, 1., turn.sin() * 0.55], turn, long, long * 0.6, 1.1 * w.surge, 0.)
    }
    motes(w, past, &w.fig.set("hem"), 9, 1.7, 47, |p, u, d| {
        if w.on > 0.4 {
            let y = (s.floor(p[0], p[2]) + 0.16).max(p[1] - 0.2);
            s.puff([p[0], y, p[2]], 0.55 + u * 0.8, (d * 40.) as i32, u, MIST)
        }
    });
    motes(w, past, &w.fig.set("collar"), 14, 1.9, 53, |p, u, d| {
        s.glint(add(p, [0., 0.25 - u * 1.7, 0.]), 0.16 + 0.16 * d, FROST, 1.5 * (PI * u).sin() * w.on)
    });
    for (p, seed, age) in steps(w, past, 0.95, 2.6) {
        s.rime(p[0], p[2], 0.95, eased(age, -0.1, 0.35) * w.on, eased(age, 1.2, 2.6), seed)
    }
}
/// Light stands out of his shoulders and fists, holds the slab at his back on two cords, and runs in the ground.
fn forge(s: &mut Storm, w: &Worn, past: &mut Past) {
    let to = lean(w, past, 1., 0.45);
    let shoulder = w.fig.set("shoulder");
    for (k, p) in shoulder.iter().enumerate() {
        let k = k as i32;
        let long = (0.75 + 0.4 * dice(k, 671)) * w.flicker(k) * w.on * w.surge;
        s.jet(add(*p, [0., -0.12, 0.]), to, long, 0.62, DEEP, k * 5 + w.who(), 0.3)
    }
    for p in w.fig.set("fist") {
        s.glint(p, 0.55 * w.flicker(2), ARCANE, 0.7 * w.on * w.surge)
    }
    if let Some(seat) = past.seat {
        for (side, name) in [(-1., "clavL"), (1., "clavR")] {
            let (from, to) = (add(w.on(name), [0., 0.1, 0.]), add(seat.at, [0., 0.5, 0.]));
            let bow = 0.35 * (w.now * 1.8 + side).sin();
            // Three hairs of light that wind about each other and slip along the cord.
            for k in 0..3 {
                let cord = |u: f32| {
                    let h = (PI * u).sin();
                    let turn = u * 9. - w.now * 4. + k as f32 * 2.1;
                    let (y, z) = (turn.sin() * 0.09 * h, turn.cos() * 0.09 * h);
                    add(part(from, to, u), [0., h * 0.35 + y, h * bow * 0.3 + z])
                };
                let ink = if k > 0 { ARCANE } else { WHITE };
                let crest = 0.5 + 0.3 * (w.now * 2.3 + k as f32 * 2.).sin();
                wisp(s, cord, 18, 0.018, crest, ink, 0.85 * w.on)
            }
        }
    }
    motes(w, past, &shoulder, 14, 1.6, 59, |p, u, d| {
        s.glint(add(p, [0., u * 1.4, 0.]), 0.2 + 0.14 * d, ARCANE, 1.6 * (PI * u).sin() * w.on)
    });
    let idle = w.st.act.is_none() && w.st.p == w.st.prev;
    for (p, seed, age) in steps(w, past, 0.9, 1.3) {
        for k in 0..if idle { 0 } else { 4 } {
            let turn = k as f32 / 5. * TAU + dice(seed + k, 672);
            let far = 0.55 + 0.45 * dice(seed + k, 673);
            let (a, b) = (round(p, turn, 0.12, 0.), round(p, turn, far, 0.));
            let heat = 0.6 * w.on * (1. - eased(age, 0.3, 1.3));
            s.crack([a[0], a[2]], [b[0], b[2]], 0.2, DEEP, heat, seed + k)
        }
    }
}
/// Bolts leap between the spikes of his shoulders, run down his arms and find the ground beside him.
fn thunderer(s: &mut Storm, w: &Worn, past: &mut Past) {
    let (spike, crown) = (w.fig.set("spike"), w.fig.set("crown"));
    if spike.is_empty() || crown.is_empty() {
        return;
    }
    let beat = (w.now * 5.).floor() as i32;
    let any = |d: f32| spike[((d * spike.len() as f32) as usize).min(spike.len() - 1)];
    for k in 0..7 {
        if dice(beat + k * 7, 681) > 0.6 + 0.3 * w.surge {
            continue;
        }
        let from = any(dice(beat + k, 682));
        let to = if k % 2 > 0 { crown[k as usize % crown.len()] } else { any(dice(beat + k, 683)) };
        if from != to {
            s.arc(from, to, k * 9 + w.who(), 0.75 * 0.6, w.on, VIOLET_BOLT, 1.)
        }
    }
    for (arm, tip, c) in [("armL", "fingerL", 76), ("armR", "fingerR", 82)] {
        for k in 0..2 {
            if dice(beat + k, 686 + c) < 0.7 {
                s.arc(w.on(arm), w.on(tip), k * 5 + c, 0.25, w.on, VIOLET_BOLT, 1.)
            }
        }
    }
    let c = w.now / 0.6 + dice(w.who(), 684);
    if c.fract() < 0.4 {
        let own = c.floor() as i32 + w.who();
        let q = round(w.p, dice(own, 685) * TAU, 0.95, 0.);
        let foot = [q[0], s.floor(q[0], q[2]) + 0.05, q[2]];
        s.arc(spike[own as usize % spike.len()], foot, own, 0.4, w.on, VIOLET_BOLT, 1.);
        s.glint(foot, 0.9, THUNDER, 1.1 * w.on)
    }
    for p in &spike {
        s.glint(*p, 0.34 * w.flicker(3), THUNDER, 0.8 * w.on)
    }
    motes(w, past, &spike, 12, 0.8, 67, |p, u, d| {
        s.glint(add(p, [0., u * (0.9 - 1.8 * u), 0.]), 0.2 * (1. - u) + 0.05 * d, THUNDER, 2. * (1. - u) * w.on)
    })
}
/// Pale and dark threads stream from her collar and her fingers. Two small rifts stand open behind her shoulders.
fn threaded(s: &mut Storm, w: &Worn, past: &mut Past) {
    let (sn, cs) = w.st.yaw.sin_cos();
    let wind = [-sn * 1.05, -0.12, -cs * 1.05];
    let ties: Vec<P3> = w.fig.set("collar").into_iter().chain([w.on("handL"), w.on("handR")]).collect();
    for (k, p) in ties.into_iter().enumerate() {
        let k = k as i32;
        let (long, sway) = (1.25 + 0.4 * dice(k, 691), 0.16 + 0.16 * dice(k, 692));
        let (wide, ink) = if k % 2 == 0 { (0.035, [0.8, 0.76, 0.66]) } else { (0.075, [0.4, 0.16, 1.2]) };
        tail(s, w, past, k, p, [long, sway], wind, (24, wide, ink, 0.8 * w.on))
    }
    let off = lag_of(w, past, 0.18);
    for (k, side) in [-1., 1.].into_iter().enumerate() {
        let f = k as f32;
        let p = w.spot(-0.75, w.kin.tall * 0.6 + 0.08 * (w.now * 1.3 + f * 2.).sin(), side * 0.95);
        let open = w.on * (0.62 + 0.05 * (w.now * 2. + f).sin() + 0.06 * (w.surge - 1.));
        s.gate([p[0] + off[0], p[1], p[2] + off[2]], 1.1, 1.9, open, false, k as i32 + 3)
    }
    motes(w, past, &w.fig.set("hem"), 12, 1.7, 71, |p, u, d| {
        let tint = if d > 0.5 { WHITE } else { ARCANE };
        s.glint(add(p, [0., u * 1.2, 0.]), 0.2, tint, 1.4 * (PI * u).sin() * w.on)
    })
}
/// Motes drawn in from all sides until the spell goes.
fn charge(s: &mut Storm, w: &Worn) {
    let Some(c) = w.clip() else { return };
    let Some(&next) = c.hits.iter().find(|h| **h > w.t) else { return };
    let u = eased(w.t, (next - 0.6).max(0.), next) * w.held();
    if u <= 0.02 || w.st.act.is_some_and(Verse::turning) {
        return;
    }
    let f = focus(w.kin.id);
    let p = w.on(f.at);
    let big = f.size * if w.st.act == Some(Verse::Attack) { 0.8 } else { 1.35 };
    s.glint(p, big * (0.6 + 1.3 * u), f.tint, 0.4 + 1.3 * u);
    for k in 0..8 {
        let v = (w.t * 2.6 + k as f32 / 8.).fract();
        let r = (1. - v) * (0.6 + big);
        let high = (dice(k + w.who(), 622) * 2. - 1.) * r;
        s.glint(round(p, dice(k + w.who(), 621) * TAU, r, high), 0.28 * big, f.tint, u * v * 1.3)
    }
    if f.tint == THUNDER {
        s.crawl(p, 0.3 * big + 0.15, w.who(), 5, u, VIOLET_BOLT)
    }
    if f.tint == FIRE {
        s.flame(add(p, [0., -0.1, 0.]), big * u, big * 0.55, w.st.id as f32, 0.95, None)
    }
}
/// What burns, freezes or sparks at the head of a staff at rest.
fn pilot(s: &mut Storm, w: &Worn) {
    let f = focus(w.kin.id);
    if f.at != "staff" || w.st.ghost.is_some() {
        return;
    }
    let p = w.on("staff");
    let k = w.held();
    if f.tint == FIRE {
        s.flame(add(p, [0., -0.05, 0.]), 0.5 * f.size * k, 0.34 * f.size, (w.st.id + 3) as f32, 0.85, None)
    } else {
        s.glint(p, k * f.size * (0.5 + 0.08 * (w.now * 3. + w.st.id as f32).sin()), f.tint, 0.35)
    }
}
/// The string of the bow, and the arrow on it until it goes.
fn bowstring(s: &mut Storm, w: &Worn) {
    let (Some(top), Some(low), Some(tip)) = (w.fig.on("limb0"), w.fig.on("limb1"), w.fig.on("nock")) else { return };
    let release = w.clip().and_then(|c| c.hits.first()).copied();
    let (mut drawn, mut snap) = (0., 0.);
    if let Some(r) = release {
        if w.t < r {
            drawn = eased(w.t, r * 0.3, r * 0.4)
        } else if w.t < r + 0.25 {
            snap = ((w.t - r) * 90.).sin() * 0.06 * (1. - (w.t - r) / 0.25)
        }
    }
    let rest = part(top, low, 0.5);
    let mid = add(rest, mul(less(w.on("draw"), rest), drawn + snap));
    for end in [top, low] {
        streamer(s, |u| part(end, mid, u), 1, 0.012, ARCANE, 1., false)
    }
    if drawn >= 0.5 {
        streamer(s, |u| part(mid, tip, u), 2, 0.035, STAR, 1., false)
    }
}
/// It hangs at his back, clear of his arms, and goes over his head to stand before him when he braces.
fn slab(w: &Worn, was: f32, dt: f32) -> Seat {
    let (from, until, ahead, size) = match w.st.act {
        Some(Verse::Law) => (0.12, 1.8, 1.9, 1.5),
        Some(Verse::Charge) => (0.05, 1.6, 1.55, 1.45),
        Some(Verse::Ultimate) => (0.2, 2.7, 2.6, 1.7),
        _ => (9., 9., 1.8, 1.45),
    };
    let out = w.t > from && w.t < until;
    let way = sat(was + if out { dt / 0.26 } else { -dt / 0.5 });
    let u = glide(way);
    let over = (PI * u).sin().max(0.).powf(0.75) * 2.5;
    let bob = (w.now * 1.7 + 2.).sin() * 0.09;
    Seat {
        at: w.spot(-1.3 + (ahead + 1.3) * u, 2.25 - 0.5 * u + over + bob * (1. - u), 0.),
        yaw: w.st.yaw + PI * (1. - u),
        pitch: 0.,
        roll: 0.,
        size: 1.1 + (size - 1.1) * u,
        heat: 0.6 + 1.3 * u,
        tight: 0.45 + 0.4 * u,
        way,
    }
}
fn scroll(w: &Worn) -> Seat {
    let sung = w.st.act.is_some();
    Seat {
        at: add(part(w.on("handR"), w.on("handL"), 0.5), [0., 0.16 + (w.now * 1.7 + 4.).sin() * 0.036, 0.]),
        yaw: w.st.yaw,
        pitch: 0.5,
        roll: 0.,
        size: if sung { 1.15 } else { 0.95 },
        heat: if sung { 1.7 } else { 0.3 },
        tight: 0.5,
        way: 0.,
    }
}
/// What floats beside them follows its place softly, and a move may take it elsewhere.
fn gear(s: &mut Storm, w: &Worn, past: &mut Past, dt: f32) {
    let was = past.seat;
    let (kind, want) = match w.kin.id {
        Id::Archon => (Ware::Slab, slab(w, was.map_or(0., |s| s.way), dt)),
        Id::Dawn => (Ware::Scroll, scroll(w)),
        Id::Goddess => (Ware::Codex, regalia::codex(w)),
        Id::Empress => (Ware::Disc, regalia::sundisc(s, w)),
        _ => return,
    };
    // It keeps up at the same pace whatever the frame rate.
    let u = 1. - (1. - want.tight).powf(dt * 60.);
    let near = was.filter(|q| (q.at[0] - want.at[0]).hypot(q.at[2] - want.at[2]) <= 9.);
    let now = near.map_or(want, |q| {
        let off = want.yaw - q.yaw;
        Seat {
            at: part(q.at, want.at, u),
            yaw: if kind == Ware::Slab { q.yaw + off.sin().atan2(off.cos()) * u } else { want.yaw },
            pitch: q.pitch + (want.pitch - q.pitch) * u,
            size: q.size + (want.size - q.size) * u,
            ..want
        }
    });
    past.seat = Some(now);
    s.ware(kind, now.at, [now.yaw, now.pitch, now.roll], now.size * w.there(), now.heat, w.st.ghost.is_some())
}
/// How brightly its stones burn: they gather before a blow and are spent after it.
fn heat(w: &Worn) -> f32 {
    if w.down() {
        return (0.4 - w.t * 0.3).max(0.);
    }
    let Some(act) = w.st.act else { return 0.45 };
    if act.turning() {
        return 1.6;
    }
    let hits = &w.kin.clip(act).hits;
    let (Some(first), Some(last)) = (hits.first(), hits.last()) else { return 0.45 };
    let big = if act == Verse::Attack { 1. } else { 2.1 };
    if w.t < *first {
        0.45 + big * (w.t / first).powi(2)
    } else if w.t < *last {
        0.45 + big
    } else {
        0.45 + big * (-(w.t - last) * 3.5).exp()
    }
}
fn one(s: &mut Storm, w: &mut Worn, past: &mut Past, dt: f32) {
    let hot = heat(w);
    past.power += (hot - past.power) * (dt * 14.).min(1.);
    w.surge = 0.86 + 0.32 * past.power.min(3.);
    remember(&mut past.roots, w.p, w.now);
    if w.down() {
        past.seat = None
    } else {
        gear(s, w, past, dt)
    }
    if w.st.ghost.is_none() && w.on > 0.02 {
        match w.kin.id {
            Id::Pyre => blaze(s, w, past),
            Id::Frost => rime(s, w, past),
            Id::Archon => forge(s, w, past),
            Id::Thunder => thunderer(s, w, past),
            Id::Weaver => threaded(s, w, past),
            Id::Witch => regalia::comet(s, w, past),
            Id::Goddess => regalia::galaxy(s, w, past),
            Id::Empress => regalia::corona(s, w, past),
            _ => {}
        }
    }
    if w.down() {
        return;
    }
    if w.kin.id == Id::Witch {
        cards::held(s, w.st, w.on("handL"), w.t)
    }
    if w.kin.lord() {
        regalia::lights(s, w)
    }
    pilot(s, w);
    charge(s, w);
    if w.kin.id == Id::Archer {
        bowstring(s, w)
    }
}
pub fn draw(s: &mut Storm, stage: &Stage, r: &Court, _step: u32, lag: f32) {
    let mut all = std::mem::take(&mut s.court.past);
    s.court.shapes.retain(|id, _| stage.stances.iter().any(|b| b.id == *id));
    all.retain(|id, _| stage.stances.iter().any(|b| b.id == *id));
    let rigs = std::mem::take(&mut s.rigs);
    let dt = s.dt;
    for st in &stage.stances {
        // Whoever has just come into sight has no picture yet.
        let Some(kin) = r.mage(st.k).filter(|_| st.row[5] != 0.) else { continue };
        let fig = Figure::new(&st.row, rigs.get(&(st.k.index() as u16)), lag / DT);
        let t = if st.fell < 0. { (st.t - lag).max(0.) } else { (st.fell - lag).max(0.) };
        let p = fig.p;
        bodies::change(s, st, kin, r, p, t);
        bodies::shapes(s, st, r, p, t);
        let on = match st.act {
            _ if st.fell >= 0. => 1. - way(t, 0.2, 1.1),
            _ if bodies::unseen(st, t) => 0.,
            Some(Verse::Arise) => eased(t, 0., 0.6),
            Some(Verse::Change) => {
                let c = kin.clip(Verse::Change).seconds;
                1. - eased(t, c - 0.7, c)
            }
            _ => 1.,
        };
        let mut w = Worn { st, kin, fig, p, now: s.time, t, on, surge: 1. };
        one(s, &mut w, all.entry(st.id).or_default(), dt)
    }
    s.rigs = rigs;
    s.court.past = all;
    hexes(s, stage)
}
fn hexes(s: &mut Storm, stage: &Stage) {
    for (i, (p, _, wide)) in stage.frost.iter().enumerate().take(280) {
        let y = s.floor(p.0, p.1);
        for k in 0..3 {
            let turn = i as f32 + k as f32 * 2.1;
            let at = round([p.0, y, p.1], turn, wide * 0.9, 0.12 + k as f32 * 0.05);
            s.ice(Ice::Shard, at, [turn.cos() * 0.7, 1., turn.sin() * 0.7], turn, 0.55, 0.4, 0.9, 0.)
        }
    }
    for (p, high, n) in &stage.embers {
        for k in 0..*n as i32 {
            let turn = s.time * 3. + k as f32 * 1.26;
            let foot = [p.0, s.floor(p.0, p.1), p.1];
            s.spark(round(foot, turn, 0.45, high * 0.95 + 0.25), 0.3, 1., 0.5, 1.)
        }
    }
    for (i, (p, high, wide, n)) in stage.seals.iter().enumerate() {
        let at = [p.0, s.floor(p.0, p.1) + high * 0.5, p.1];
        s.crawl(at, wide + 0.35, i as i32, *n as i32 * 2, 0.8, VIOLET_BOLT)
    }
}
