//! The fighters of the horde camp as data. tools/horde.mjs writes the row from the web game's own tables.
use crate::kinds::{
    UnitKind,
    roster::{Plays, Roster},
};
use serde::Deserialize;

/// One contact of a move: when, where, how hard, and what it leaves on whoever it hits.
#[derive(Clone, Default, Deserialize)]
#[serde(default)]
pub struct Contact {
    pub time: f32,
    pub kind: String,
    /// Metres ahead, counted from the body only when `fix` is set; otherwise the blow lands where it was aimed.
    pub x: f32,
    pub fix: bool,
    /// Metres to its side.
    pub z: f32,
    /// Share of the distance to the mark at which it lands instead.
    pub along: f32,
    /// A great arm strikes whoever stands before it within this many metres.
    pub near: f32,
    pub r: f32,
    /// Nobody nearer than this is struck.
    pub inner: f32,
    pub amount: f32,
    /// What it does to a building, where that is not a share of `amount`.
    pub wall: Option<f32>,
    /// Only once the king's rage has come this far.
    pub stage: u32,
    /// Contacts that share a number strike nobody twice.
    pub once: u32,
    pub push: f32,
    pub stop: f32,
    /// Cosine of half the fan before the body.
    pub arc: f32,
    /// Only whoever stands nearest its middle.
    pub single: bool,
    /// Share of the harm for all but the one it is aimed at. 0 is the whole for everybody.
    pub others: f32,
    /// It fills the lane from the body to its mark, `r` metres to either side.
    pub lane: bool,
    /// Share of the harm that heals the body, and the most of it.
    pub drain: f32,
    pub most: f32,
    /// Times as much against somebody nearly dead.
    pub low: f32,
    /// Drags its victim to this many metres before the body.
    pub haul: f32,
    /// Metres towards the body, share of the way to the middle of the blow, metres away from it.
    pub pull: f32,
    pub draw: f32,
    pub radial: f32,
    pub lift: f32,
    /// Seconds its victims hang in the net, and seconds they fall out of it.
    pub hang: f32,
    pub fall: f32,
    /// Added for every dose of poison in the victim.
    pub stack: f32,
    /// The head it comes from, as a bit.
    pub head: u32,
    /// Where and when a missile left, and its number in the row.
    pub origin: P3,
    pub release: f32,
    pub order: f32,
    pub span: f32,
    pub bleed: f32,
    pub bind: f32,
    pub hush: f32,
    pub sunder: f32,
    /// Damage of every tick of a pool, and of each ghost fire that follows.
    pub pool: f32,
    /// The pool burns.
    pub fire: bool,
    pub wisps: f32,
}
#[derive(Clone, Copy, PartialEq, Eq, Debug, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Look {
    Blow,
    Shake,
    Spew,
    Dive,
    Burrow,
    Sew,
    Lure,
    Rend,
    Tackle,
    Twin,
    Behead,
    Drag,
    Quake,
    Maul,
    Pounce,
    Howl,
    Wail,
    Sever,
    Dirge,
    Sunstrike,
    Sunfall,
    Firewave,
    Pyre,
    Pierce,
    Flurry,
    Snarl,
    Descend,
    Ridges,
    Crownfall,
    Eclipse,
    Needles,
    Tethers,
    Prison,
    Lance,
    Hoarfrost,
    Abyss,
    Shackle,
    Boils,
    Jail,
    Weep,
    Ribs,
    Harvest,
    Knell,
    Rewind,
    Heave,
    Bellow,
    Rush,
    Muster,
    Nova,
    Chore,
}
type P3 = [f32; 3];
#[derive(Clone, Deserialize)]
pub struct Technique {
    pub name: String,
    pub look: Look,
    /// 0 is the swing, 1 the cast, 2 the great move's own clip.
    pub clip: usize,
    pub seconds: f32,
    /// Radians it turns past its mark, so that the head of its weapon meets it.
    #[serde(default)]
    pub veer: f32,
    /// Shares of the clip at even moments of the move.
    #[serde(default)]
    pub curve: Vec<f32>,
    pub cd: f32,
    pub range: Option<f32>,
    #[serde(default)]
    pub near: f32,
    /// Only against fighters.
    pub troops: bool,
    /// At the farthest one in reach.
    pub pick: bool,
    /// It stays on its mark until the last contact.
    #[serde(default)]
    pub follows: bool,
    /// Something it does with nobody near: of itself once it has stood `first` seconds and then `every` so many, or
    /// only when it is told to.
    #[serde(default)]
    pub chore: bool,
    #[serde(default)]
    pub first: f32,
    #[serde(default)]
    pub every: f32,
    /// Seconds of one round of its clip, when the move is several of them, and metres it walks each second.
    #[serde(default)]
    pub cycle: f32,
    #[serde(default)]
    pub pace: f32,
    /// It crosses to its mark between these seconds.
    pub rush: Option<(f32, f32)>,
    /// The most metres it crosses. 0 is all the way.
    #[serde(default)]
    pub dash: f32,
    /// Only once the king's rage has come this far.
    #[serde(default)]
    pub stage: u32,
    /// Second and metres off the ground, second and share of the clip.
    pub lift: Vec<(f32, f32)>,
    pub beat: Vec<(f32, f32)>,
    pub events: Vec<Contact>,
    /// Second, clip, and whether it is heard where the blow lands.
    pub sound: Vec<(f32, usize, bool)>,
}
impl Technique {
    /// Share of the clip shown `t` seconds in: eased between holds, straight through a blow.
    pub fn phase(&self, t: f32) -> f32 {
        if self.cycle > 0. {
            let u = crate::math::fract(t / self.cycle + 0.001);
            return if u < 0.002 && t > 0.01 { 1. } else { u };
        }
        if let Some(last) = self.curve.len().checked_sub(1).filter(|n| *n > 0) {
            let at = (t / self.seconds).clamp(0., 1.) * last as f32;
            let i = (at as usize).min(last - 1);
            return self.curve[i] + (self.curve[i + 1] - self.curve[i]) * (at - i as f32);
        }
        if self.beat.is_empty() {
            return (t / self.seconds).clamp(0., 1.);
        }
        for w in self.beat.windows(2) {
            let ((from, a), (to, b)) = (w[0], w[1]);
            if t > to {
                continue;
            }
            let f = ((t - from) / (to - from)).clamp(0., 1.);
            let quick = (b - a).abs() / (to - from) > 0.7;
            return a + (b - a) * if quick { f * f * (2. - f) } else { f * f * (3. - 2. * f) };
        }
        self.beat.last().map_or(1., |k| k.1)
    }
    pub fn height(&self, t: f32) -> f32 {
        let Some(k) = self.lift.iter().position(|k| t < k.0) else { return self.lift.last().map_or(0., |k| k.1) };
        if k == 0 {
            return self.lift[0].1;
        }
        let ((a, low), (b, high)) = (self.lift[k - 1], self.lift[k]);
        low + (high - low) * (t - a) / (b - a)
    }
    /// Seconds to its last contact, at least its own length.
    pub fn lasts(&self) -> f32 {
        self.events.iter().fold(self.seconds, |t, e| t.max(e.time))
    }
}
/// What the hits of a leader leave in their victims.
#[derive(Clone, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Creed {
    /// Every so many moves that hit, a blast follows.
    Crown { every: u32, delay: f32, r: f32, amount: f32 },
    /// So many threads within the time close: harm, and it is held.
    Cocoon { most: u32, time: f32, amount: f32, hold: f32 },
    /// Struck by all three heads within the time, its soul bursts.
    Souls { time: f32, r: f32, amount: f32 },
    /// Harm every second for each dose.
    Venom { most: u32, time: f32, amount: f32 },
}
fn common() -> Vec<u32> {
    vec![32, 32, 0]
}
/// How the corpse king changes as his life runs out.
#[derive(Clone, Deserialize)]
pub struct Reign {
    /// Shares of his life at which his second and his third stage begin.
    pub rage: [f32; 2],
    /// Times his pace in the last stage, and seconds by which his plain blow comes sooner there.
    pub pace: f32,
    pub haste: f32,
    /// Elites he calls up, and how far from him they rise.
    pub guards: u32,
    pub ring: f32,
    /// Seconds from the last stage to the first nova.
    pub wait: f32,
}
#[derive(Clone, Deserialize)]
pub struct Kin {
    pub unit: UnitKind,
    /// Others with the same body and moves: the younger mothers of the camps.
    #[serde(default)]
    pub also: Vec<UnitKind>,
    pub id: String,
    pub height: f32,
    pub range: f32,
    /// Its longest reach.
    pub sight: f32,
    pub hue: [f32; 3],
    /// Its plain blow is a shot.
    pub ranged: bool,
    /// Seconds of the idle, walk, swing, cast and death of the web rig.
    pub clips: [f32; 5],
    /// Poses of the swing, the cast and the great move. They follow the 80 of the common clips.
    #[serde(default = "common")]
    pub frames: Vec<u32>,
    /// The order it makes its moves in, over and over. Empty: the best one that is ready.
    #[serde(default)]
    pub order: Vec<usize>,
    #[serde(default)]
    pub creed: Option<Creed>,
    #[serde(default)]
    pub reign: Option<Reign>,
    /// Share of the stride, metres ahead and to the left where each foot comes down.
    pub feet: Vec<(f32, f32, f32)>,
    /// The plain blow, then its skills.
    pub moves: Vec<Technique>,
}
impl Plays for Kin {
    fn kinds(&self) -> impl Iterator<Item = UnitKind> {
        std::iter::once(self.unit).chain(self.also.iter().copied())
    }
}
impl Kin {
    /// One of the great ones, under whose feet the ground gives.
    pub fn great(&self) -> bool {
        self.creed.is_some() || self.reign.is_some()
    }
    /// The pose of its body `t` seconds into move `d`.
    pub fn pose(&self, d: &Technique, t: f32) -> f32 {
        let first = 80 + self.frames[..d.clip].iter().sum::<u32>();
        first as f32 + (self.frames[d.clip] - 1) as f32 * d.phase(t)
    }
}
#[derive(Clone, Deserialize)]
pub struct Sunder {
    pub most: f32,
    pub time: f32,
}
#[derive(Clone, Deserialize)]
pub struct Pool {
    pub ticks: u32,
    pub every: f32,
    pub r: f32,
}
#[derive(Clone, Deserialize)]
pub struct Ail {
    pub sunder: Sunder,
    /// Share of the pace left to somebody bound.
    pub bind: f32,
    pub pool: Pool,
}
#[derive(Clone, Deserialize)]
pub struct Howl {
    pub pace: f32,
    pub time: f32,
}
#[derive(Clone, Deserialize)]
pub struct Cry {
    pub r: f32,
    pub amount: f32,
    pub push: f32,
}
#[derive(Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Passive {
    pub low: f32,
    pub hide: f32,
    pub scent: f32,
    pub howl: Howl,
    pub cry: Cry,
    pub bleed_time: f32,
}
#[derive(Clone, Deserialize)]
pub struct Blades {
    pub leave: Vec<f32>,
    pub speed: f32,
    pub reach: f32,
}
#[derive(Clone, Deserialize)]
pub struct Legion {
    /// Share of a blow a building takes.
    pub siege: f32,
    pub ail: Ail,
    pub passive: Passive,
    pub blades: Blades,
    pub kin: Roster<Kin>,
    pub crowd: super::Crowd,
    pub sounds: Vec<String>,
}
impl Legion {
    pub fn kin(&self, k: UnitKind) -> Option<&Kin> {
        self.kin.of(k)
    }
}
