//! World positions, animation and light of a single horde fighter.
mod impact;
mod slashes;
use super::{super::storm::Figure, kit::*};
use crate::{
    deeds::{
        horde::{Kin, Technique},
        show::storm::{P3, add, cross, dot, less, mul, unit},
    },
    model::P,
};
pub(super) use slashes::{Claws, Cuts};
use std::{collections::BTreeMap, sync::Arc};

/// Tips of the limbs over one clip, metres, at 101 even moments.
pub type Tips = BTreeMap<String, Vec<P3>>;
/// Light a limb throws while it burns.
pub struct Tone {
    pub hue: Hue,
    pub lamp: Hue,
}
pub struct Body<'a> {
    pub kin: &'a Kin,
    pub act: &'a Technique,
    pub tips: &'a Tips,
    pub fig: Figure<'a>,
    pub land: Arc<super::super::Land>,
    pub tone: Tone,
    pub root: P3,
    pub forward: P3,
    pub side: P3,
    pub h: f32,
    /// Seconds into the move, share of the clip, and the seconds the clip has.
    pub s: f32,
    pub t: f32,
    pub duration: f32,
    pub reach: f32,
    pub leap: P,
}
/// The hue every blow of a fighter is drawn in and its light, as in the web game.
pub fn tone(id: &str) -> Tone {
    let (hue, lamp) = match id {
        "U01" => ([1., 0.42, 0.12], 0xe78d44),
        "U02" => ([0.486, 0.89, 0.046], 0xb8df37),
        "U03" => ([0.53, 0.808, 1.], 0x95ccff),
        "U04" => ([1., 0.516, 0.21], 0xf9a853),
        "U05" => ([1., 0.023, 0.136], 0xff1751),
        "U06" => ([0.047, 0.97, 0.736], 0x22f0b7),
        "S02" => ([1., 0.113, 0.029], 0xfc492b),
        "S04" => ([1., 0.06, 0.023], 0xdf1839),
        "S06" => ([1., 0.274, 0.053], 0xfe7c28),
        "E02" => ([1., 0.33, 0.044], 0xef8d2b),
        "E04" => ([1., 0.072, 0.039], 0xfe2b41),
        "C01" => ([1., 0.3, 0.04], 0xff7a22),
        "F02" => ([1., 0.334, 0.038], 0xff8b14),
        "F04" => ([1., 0.035, 0.083], 0xf51e39),
        "F06" => ([0.51, 0.184, 1.], 0x9b54ff),
        "F08" => ([0.53, 1., 0.047], 0xb9f427),
        "C02" => ([1., 0.5, 0.1], 0xf2a03a),
        "father" => ([1., 0.02, 0.045], 0xf0203a),
        _ => ([0.635, 0.283, 1.], 0xb754fe),
    };
    let part = |k: u32| ((lamp >> k & 255) as f32 / 255.).powf(2.2);
    Tone { hue, lamp: [part(16), part(8), part(0)] }
}
/// Which way a body looks and what lies to its side.
pub fn facing(yaw: f32) -> (P3, P3) {
    let way = [yaw.sin(), 0., yaw.cos()];
    (way, beside(way))
}
impl<'a> Body<'a> {
    pub(super) fn moving(kin: &'a Kin, st: &super::Stance, fig: Figure<'a>, k: &Kit, n: usize, s: f32) -> Option<Self> {
        let act = &kin.moves[n];
        let clip = 2 + act.clip;
        let root = fig.p;
        let (forward, side) = facing(st.yaw);
        let tips = super::paths().get(&kin.id)?;
        Some(Self {
            kin,
            act,
            tips: &tips[act.clip.min(1)],
            land: k.heights.clone(),
            tone: tone(&kin.id),
            root,
            forward,
            side,
            h: kin.height,
            s,
            t: act.phase(s),
            duration: kin.clips[clip.min(3)],
            reach: st.reach,
            leap: st.leap,
            fig,
        })
    }
    /// `x` metres ahead, `y` up and `z` to the side of it.
    pub fn local(&self, x: f32, y: f32, z: f32) -> P3 {
        let p = add(self.root, add(mul(self.forward, x), mul(self.side, z)));
        [p[0], p[1] + y, p[2]]
    }
    pub fn low(&self, p: P3, y: f32) -> P3 {
        [p[0], self.land.floor(p[0], p[2]) + y, p[2]]
    }
    pub fn floor(&self, p: P3) -> P3 {
        self.low(p, 0.055)
    }
    pub fn tip(&self, name: &str) -> P3 {
        self.tip_at(name, self.t)
    }
    /// Where a tip is at share `u` of the clip, smoothly through the moments kept.
    pub fn tip_at(&self, name: &str, u: f32) -> P3 {
        let Some(keys) = self.tips.get(name) else { return self.local(0., self.h * 0.5, 0.) };
        let last = keys.len() - 1;
        let i = sat(u) * last as f32;
        let n = (i as usize).min(last - 1);
        let f = i - n as f32;
        let (a, b, c, d) = (keys[n.max(1) - 1], keys[n], keys[n + 1], keys[(n + 2).min(last)]);
        let at = |k: usize| {
            b[k] + 0.5
                * f
                * (c[k] - a[k]
                    + f * (2. * a[k] - 5. * b[k] + 4. * c[k] - d[k] + f * (3. * (b[k] - c[k]) + d[k] - a[k])))
        };
        self.local(at(0), at(1), at(2))
    }
    pub fn anchor(&self, name: &str) -> P3 {
        self.fig.on(name).unwrap_or_else(|| self.local(0., self.h * 0.7, 0.))
    }
    pub fn is(&self, id: &str) -> bool {
        self.kin.id == id
    }
    fn wet(&self) -> bool {
        self.is("U02") || self.is("F08")
    }
    pub fn force(&self) -> f32 {
        if self.act.clip > 0 { 1. } else { 0.62 }
    }
    pub fn shine(&self, k: &mut Kit, p: P3, force: f32, r: f32) {
        if force > 0.005 {
            k.light(add(p, [0., 0.21 * r, 0.]), self.tone.lamp, force * r * r, 2.42 * r)
        }
    }
    /// A limb that gathers itself: light on it, and sparks running in.
    pub fn warm(&self, k: &mut Kit, p: P3, gain: f32, r: f32, c: Hue) {
        if gain <= 0.005 {
            return;
        }
        k.halo(p, r, c, gain);
        for i in 0..k.many(15, 5) {
            let i = i as f32;
            let f = (i * 0.618 + self.t * 3.33).fract();
            let a = i * 2.4 + self.t * 10.;
            let rad = (1. - f) * r * 0.71;
            let q = add(p, add(mul(self.side, rad * a.cos()), mul(self.forward, 0.33 * rad * (a * 1.5).sin())));
            let size = (0.018 + 0.061 * noise(i + 6.)) * r;
            let power = 1.72 * gain * (f * std::f32::consts::PI).sin();
            k.spark([q[0], q[1] + rad * a.sin(), q[2]], size, power, c, 1.6)
        }
    }
    pub fn prime(&self, k: &mut Kit, tag: &str, gain: f32, r: f32) {
        self.warm(k, self.tip(tag), gain, r, self.tone.hue)
    }
}
