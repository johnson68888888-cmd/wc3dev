//! The fighters of the horde camp as data. tools/horde.mjs writes the row from the web game's own tables.
use crate::kinds::UnitKind;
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
    pub r: f32,
    /// Nobody nearer than this is struck.
    pub inner: f32,
    pub amount: f32,
    /// Contacts that share a number strike nobody twice.
    pub once: u32,
    pub push: f32,
    pub stop: f32,
    /// Cosine of half the fan before the body.
    pub arc: f32,
    /// Only whoever stands nearest its middle.
    pub single: bool,
    /// Times as much against somebody nearly dead.
    pub low: f32,
    /// Drags its victim to this many metres before the body.
    pub haul: f32,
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
}
#[derive(Clone, Deserialize)]
pub struct Technique {
    pub name: String,
    pub look: Look,
    /// Played on the cast clip, otherwise on the swing.
    pub cast: bool,
    pub seconds: f32,
    pub cd: f32,
    pub range: Option<f32>,
    #[serde(default)]
    pub near: f32,
    /// Only against fighters.
    pub troops: bool,
    /// At the farthest one in reach.
    pub pick: bool,
    /// It crosses to its mark between these seconds.
    pub rush: Option<(f32, f32)>,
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
    /// Share of the stride, metres ahead and to the left where each foot comes down.
    pub feet: Vec<(f32, f32, f32)>,
    /// The plain blow, then its skills.
    pub moves: Vec<Technique>,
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
    pub kin: Vec<Kin>,
    pub crowd: super::Crowd,
    pub sounds: Vec<String>,
}
impl Legion {
    pub fn kin(&self, k: UnitKind) -> Option<&Kin> {
        self.kin.iter().find(|m| m.unit == k || m.also.contains(&k))
    }
}
