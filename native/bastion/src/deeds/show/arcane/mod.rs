//! What the arcane court's magic looks like, drawn anew every frame from the age of each sign. Transcribed from the web
//! game's shows of the same names (games/bastion3d/src/arcane/*-show.ts), number for number.
pub mod bodies;
mod cards;
mod codex;
mod debris;
mod dusk;
pub mod halls;
mod hits;
mod judge;
mod kit;
pub mod lent;
mod lion;
mod moment;
mod night;
mod pyre;
mod rank;
mod regalia;
mod siege;
mod snare;
pub mod spires;
mod starfall;
mod turning;
mod walls;
mod weaver;
mod worn;
use super::super::arcane::{
    Clip, Court, Dart, Flown, Id, Kin, Note, Sign, Stage, Stance, Verse, WINGS, deal, five, panes, seal, trap,
};
use super::grand::*;
use super::loom::*;
use super::storm::Hue;
use super::storm::*;
use super::*;
pub use worn::Memory;

/// Channel order determines which draw controls each part of the particle.
fn particles<const N: usize>(count: i32, seed: i32, channels: [i32; N]) -> impl Iterator<Item = (i32, [f32; N])> {
    (0..count).map(move |k| (k, channels.map(|j| dice(k + seed, j))))
}
pub const STAR: Hue = [1.7, 1.15, 0.5];
pub const ARCANE: Hue = [0.85, 0.42, 2.1];
pub const FROST: Hue = [0.5, 1.05, 1.9];
pub const THUNDER: Hue = [0.75, 0.7, 2.2];
pub const SUN: Hue = [2., 1.15, 0.34];
pub const FIRE: Hue = [2., 0.72, 0.12];
pub const WHITE: Hue = [1.25, 1.3, 1.5];
pub const DAWN: Hue = [1.5, 1.25, 0.75];
pub const INK: Hue = [0.22, 0.6, 1.9];
pub const VIOLET_BOLT: Hue = [0.62, 0.5, 2.1];
pub const GLOOM: Hue = [0.36, 0.17, 0.95];
const RIME_DUST: Hue = [0.45, 0.55, 0.65];

/// A sign with its heights brought down to the world's.
pub struct Mark<'a> {
    pub p: P3,
    pub yaw: f32,
    pub size: f32,
    pub seed: i32,
    pub path: Vec<f32>,
    pub stage: &'a Stage,
    lag: f32,
}
impl<'a> Mark<'a> {
    fn of(s: &Storm, n: &Note, stage: &'a Stage, lag: f32) -> Self {
        use Sign::*;
        let mut path = n.path.clone();
        // Where triples of a path are points, they stand on their own ground.
        let (from, until, stride) = match n.kind {
            Link | Finger | Converge | Rifts | Dealt | CardBolt | Laid | Tossed | Traded | PeakBolts | Replay => {
                (0, path.len(), 3)
            }
            Ray | Hymn | Seal | Pounce | CardShot | Breath | StormEye | Comet | Omen => (0, 3, 3),
            Fivefold => (1, 4, 3),
            Sprung => (0, path.len(), 4),
            _ => (0, 0, 3),
        };
        for i in (from..until.min(path.len())).step_by(stride) {
            path[i + 1] += s.floor(path[i], path[i + 2])
        }
        let p = [n.p.0, n.y + s.floor(n.p.0, n.p.1), n.p.1];
        Self { p, yaw: n.yaw, size: n.size, seed: n.seed, path, stage, lag }
    }
    /// The same where only the times count.
    fn of_flat(n: &Note, stage: &'a Stage, lag: f32) -> Self {
        Self { p: [n.p.0, 0., n.p.1], yaw: n.yaw, size: n.size, seed: n.seed, path: n.path.clone(), stage, lag }
    }
    /// The point `f` metres ahead of it and `r` to its right, `up` above the ground there.
    fn ahead(&self, s: &Storm, f: f32, r: f32, up: f32) -> P3 {
        ahead(s, self.p, self.yaw, f, r, up)
    }
    fn at(&self, i: usize) -> P3 {
        [self.path[i], self.path[i + 1], self.path[i + 2]]
    }
    /// Seconds since the caster of a great move fell, below 0 while it lives.
    fn cut(&self) -> f32 {
        self.cut_of(0)
    }
    fn cut_of(&self, at: usize) -> f32 {
        let who = self.path[at] as u32;
        self.stage
            .stances
            .iter()
            .find(|b| b.id == who)
            .map_or(9., |b| if b.fell < 0. { -1. } else { b.fell - self.lag })
    }
}
pub fn ahead(s: &Storm, p: P3, yaw: f32, f: f32, r: f32, up: f32) -> P3 {
    let (sn, cs) = yaw.sin_cos();
    let (x, z) = (p[0] + sn * f - cs * r, p[2] + cs * f + sn * r);
    [x, s.floor(x, z) + up, z]
}
pub fn draw(s: &mut Storm, stage: &Stage, step: u32, r: &Court, lag: f32) {
    worn::draw(s, stage, r, step, lag);
    spires::draw(s, stage, r, lag);
    for note in &stage.notes {
        let a = (step as f32 - note.at as f32) * DT - lag;
        if a < 0. {
            continue;
        }
        let n = &Mark::of(s, note, stage, lag);
        spell(s, n, a, note.kind, r);
    }
    for q in &stage.shots {
        hits::fly(s, q, lag)
    }
    for q in &stage.strips {
        let now = step as f32 * DT - lag;
        let (from, until) = (q.from as f32 * DT, q.until as f32 * DT);
        let on = way(now, from, from + 0.2) * (1. - way(now, until - 0.5, until));
        let p = [q.p.0, s.floor(q.p.0, q.p.1), q.p.1];
        if q.long < 3. {
            s.hearth(p, 0.9 * on, 1.2, q.seed as f32, 0.85)
        } else {
            pyre::firewall_at(s, p, q.yaw, [q.long, 2.4], q.seed, on, 0.)
        }
    }
    walls::draw(s, stage, step, lag)
}
fn spell(s: &mut Storm, n: &Mark, a: f32, kind: Sign, r: &Court) {
    use Sign::*;
    match kind {
        HitFeather => hits::flames(s, n, a, 1.),
        HitEmber => hits::flames(s, n, a, 0.8),
        HitCone => hits::ices(s, n, a, 7, 0.4),
        HitIcicle => hits::ices(s, n, a, 5, 0.3),
        HitThread => hits::stars(s, n, a, WHITE, 5, 5., 0.6),
        HitArrow => hits::stars(s, n, a, ARCANE, 6, 6., 0.6),
        Firering => rank::firering(s, n, a),
        Drawn => rank::drawn(s, n, a),
        Link => rank::link(s, n, a),
        ColdFan => rank::coldfan(s, n, a),
        LongShot => rank::longshot(s, n, a),
        Knuckle => rank::knuckle(s, n, a),
        Guard => kit::dust_wave(s, n.p, 1.8, 8, a, n.seed, 0.6),
        Ray => rank::ray(s, n, a),
        Hymn => rank::hymn(s, n, a),
        Firewall => pyre::firewall(s, n, a),
        Firewind => pyre::firewind(s, n, a),
        Wings => pyre::wings(s, n, a),
        Fold => pyre::fold(s, n, a),
        EmberBurst => pyre::emberburst(s, n, a),
        Tundra => pyre::tundra(s, n, a),
        Lance => pyre::lance(s, n, a),
        Burial => pyre::burial(s, n, a),
        Shatter => pyre::shatter(s, n, a),
        Fist => judge::fist(s, n, a),
        Law => judge::law(s, n, a),
        Dent => judge::dent(s, n, a),
        Brace => kit::dust_wave(s, n.p, 2.4, 8, a, n.seed, 0.6),
        Ram => judge::ram(s, n, a),
        Court => judge::court(s, n, a),
        Volley => judge::volley(s, n, a),
        Finger => judge::finger(s, n, a),
        Cage => judge::cage(s, n, a),
        Pierce => judge::pierce(s, n, a),
        Downfall => judge::downfall(s, n, a),
        _ => summons(s, n, a, kind, r),
    }
}
fn summons(s: &mut Storm, n: &Mark, a: f32, kind: Sign, r: &Court) {
    use Sign::*;
    match kind {
        Masks => weaver::masks(s, n, a),
        Gate => weaver::gate(s, n, a),
        Phantom => weaver::phantom(s, n, a),
        Fade => weaver::fade(s, n, a),
        Snip => weaver::snip(s, n, a),
        Rifts => weaver::rifts(s, n, a),
        Muster => weaver::muster(s, n, a),
        HomeCome => weaver::homecome(s, n, a),
        Conduct => weaver::conduct(s, n, a),
        Steam => weaver::steam(s, n, a),
        Six => weaver::six(s, n, a),
        Replay => weaver::replay(s, n, a),
        Dealt => cards::dealt(s, n, a),
        CardBlade => cards::blade(s, n, a),
        CardFlame => cards::flame(s, n, a),
        CardBolt => cards::bolt(s, n, a),
        Laid => snare::laid(s, n, a),
        TrapGone => snare::gone(s, n, a),
        Sprung => snare::sprung(s, n, a),
        TrapBlow => snare::burst(s, n, a),
        Traded => snare::traded(s, n, a),
        Tossed => lion::tossed(s, n, a),
        Seal => lion::seal(s, n, a),
        Unseal => lion::unseal(s, n, a),
        Pounce => lion::pounce(s, n, a),
        Pounced => lion::pounced(s, n, a),
        Ripped => lion::ripped(s, n, a),
        Fivefold => lion::fivefold(s, n, a),
        Landed => lion::landed(s, n, a),
        Roar => lion::roar(s, n, a),
        Swept => lion::swept(s, n, a),
        Stroke => codex::stroke(s, n, a),
        Leaf => codex::leaf(s, n, a),
        Slapped => codex::slapped(s, n, a),
        PeakBolts => codex::peakbolts(s, n, a),
        Codex => codex::codex(s, n, a),
        Opened => codex::opened(s, n, a),
        Risen => codex::risen(s, n, a),
        Shut => codex::shut(s, n, a),
        _ => royal_or_tower(s, n, a, kind, r),
    }
}
fn royal_or_tower(s: &mut Storm, n: &Mark, a: f32, kind: Sign, r: &Court) {
    use Sign::*;
    match kind {
        Turn => turning::turned(s, n, a, r),
        Bloom => turning::bloom(s, n, a),
        Gather => turning::gather(s, n, a),
        Crowned => turning::crowned(s, n, a),
        SunCards => night::suncards(s, n, a),
        SunIce => night::sunice(s, n, a),
        Well => night::well(s, n, a),
        Collapse => night::collapse(s, n, a),
        StepOut => moment::stepout(s, n, a),
        StepIn => moment::stepin(s, n, a),
        Thousand => moment::thousand(s, n, a),
        Sundered => moment::sundered(s, n, a),
        Trinity => moment::trinity(s, n, a),
        Dusk => dusk::dusk(s, n, a),
        Sunfall => dusk::sunfall(s, n, a),
        CardShot => dusk::cardshot(s, n, a),
        CastT02 => spires::leaves(s, n, a, FIRE),
        CastT03 => spires::leaves(s, n, a, THUNDER),
        CastT04 => spires::leaves(s, n, a, FROST),
        CastT05 | CastT07 => spires::leaves(s, n, a, ARCANE),
        DomeUp => spires::leaves(s, n, a, WHITE),
        Scar => spires::scar(s, n, a),
        Breath => siege::breath(s, n, a),
        StormEye => siege::stormeye(s, n, a),
        SkyBolt => siege::skybolt(s, n, a),
        Comet => siege::comet(s, n, a),
        Glacier => siege::glacier(s, n, a),
        Backlash => siege::backlash(s, n, a),
        Swelling => starfall::swelling(s, n, a),
        Upheaval => starfall::upheaval(s, n, a),
        Omen => starfall::omen(s, n, a),
        Doom => starfall::doom(s, n, a),
        Cataclysm => starfall::cataclysm(s, n, a),
        _ => {}
    }
}
