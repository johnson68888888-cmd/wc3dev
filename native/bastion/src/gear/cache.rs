//! Rebuild only when the hero changes equipment. The per-unit hot path reads a few precomputed values.
use super::*;
use crate::hero::{self, defs::Rank};
#[derive(Clone, Copy)]
pub struct Modifiers {
    pub art: defs::Miracle,
    pub add: [f32; 15],
    pub powers: [f32; 20],
    pub gems: [f32; 20],
    pub sets: [u8; 4],
    pub mask: u32,
    pub cleave: bool,
    pub steal: f32,
    pub interval: f32,
}
impl Default for Modifiers {
    fn default() -> Self {
        Self {
            art: defs::Miracle::default(),
            add: [0.; 15],
            powers: [0.; 20],
            gems: [0.; 20],
            sets: [0; 4],
            mask: 0,
            cleave: false,
            steal: 0.,
            interval: 1.,
        }
    }
}
impl Modifiers {
    pub fn has(&self, key: usize) -> bool {
        self.mask & (1 << key) != 0
    }
    fn add(&mut self, k: usize, v: f32) {
        if k == 5 { self.interval *= 1. - v } else { self.add[k] += v }
    }
    fn wear(&mut self, r: &Rules, kit: &Kit, g: &Gear, kind: usize) {
        let d = &r.stores;
        if g.art == Some(kind) {
            self.art = d.artifacts[kind].effect;
        }
        if let Some(k) = g.leg {
            self.mask |= 1 << k;
            for &(a, v) in &d.legends[k].bonus {
                self.add(a, v)
            }
        }
        if let Some((set, _)) = g.set {
            self.sets[set] += 1
        }
        if let Some(a) = g.skill_bonus(d, kit) {
            self.powers[a.k] += a.v
        }
        for a in g.values(d, kit) {
            if a.k == 0 && a.t == 1 && g.slot(d) == 0 { self.cleave = true } else { self.add(a.k, a.v) }
        }
        let dmg = g.growth(d);
        self.add(2, dmg as f32);
        if dmg >= d.growth.cap {
            self.steal += d.growth.steal
        }
        for &j in g.holes.iter().flatten() {
            let color = j / 3 - 1;
            let grade = j % 3;
            let mul = g.gem_mul(d, kit);
            match g.slot(d) {
                0 => {
                    let key = &d.kinds[kind].gems[color];
                    if let Some(i) = r.champion.spells.iter().position(|s| s.key == *key) {
                        self.gems[i] += d.gems.weapon[color][grade] * mul
                    }
                }
                5 => self.add([3, 5, 6][color], d.gems.trinket[color][grade] * mul),
                _ => self.add(12 + color, d.gems.armor[grade] * mul),
            }
        }
    }
    pub fn rank(&self, key: usize, mut v: Rank) -> Rank {
        use hero::*;
        let a = self.powers[key];
        let b = 1. + self.gems[key];
        match key {
            PIERCE => v.dmg *= b * (1. + a),
            FLARE => {
                v.r += a;
                v.dps *= b
            }
            AURA => v.r += a,
            INSTINCT | CRITICAL | BLADE => v.chance += a,
            STOMP => {
                v.stun += a;
                v.dmg *= b
            }
            BULWARK => {
                v.dur += a;
                v.take = (1. - (1. - v.take) * b).max(0.)
            }
            MEND | DEATH => v.hps += a,
            CLEAVE => v.pct += a,
            UNBOWED | STORM | WYRM => v.dur += a,
            WINDWALK => v.mul = (v.mul + a) * b,
            DASH => {
                v.dmg *= b;
                v.refund *= 1. + a
            }
            BLOOD => v.steal += a,
            NOVA => {
                v.r += a;
                v.dmg *= b
            }
            RAISE => {
                v.max += a.max(0.) as usize;
                v.burst *= b
            }
            _ => (),
        }
        self.rank_artifact(key, v)
    }
    fn rank_artifact(&self, key: usize, mut v: Rank) -> Rank {
        use hero::*;
        match key {
            DAWN => v.stun += self.art.stun,
            STOMP => v.r += self.art.stomp_r,
            UNBOWED => v.dur += self.art.unbowed_dur,
            STORM => {
                v.r += self.art.storm_r;
                v.dur += self.art.storm_dur
            }
            NOVA => {
                v.r += self.art.nova_r;
                v.stun += self.art.freeze_add
            }
            RAISE => v.count += self.art.extra_ghoul,
            WYRM => v.dur += self.art.wyrm_dur,
            _ => (),
        }
        v
    }
    pub fn cooldown(&self, r: &Rules, key: usize, cd: f32) -> f32 {
        let raw = if key == hero::DAWN {
            (cd + self.powers[key] - if self.has(10) { r.stores.legends[10].cd } else { 0. }).max(0.)
        } else {
            cd
        };
        if key % 5 == 4 { raw * (1. - self.gems[key]).max(0.) } else { raw }
    }
}
impl Kit {
    /// The totals of a set of worn pieces. Previews pass their own set.
    pub(super) fn total(&self, r: &Rules, kind: usize, worn: &[Option<&Gear>]) -> Modifiers {
        let mut m = Modifiers::default();
        for g in worn.iter().flatten() {
            m.wear(r, self, g, kind)
        }
        if m.sets[0] >= 2 {
            m.add(6, r.stores.sets[0].crit)
        }
        if m.sets[2] >= 2 {
            m.interval /= 1. + r.stores.sets[2].haste
        }
        m
    }
    pub(crate) fn worn(&self) -> [Option<&Gear>; WORN] {
        std::array::from_fn(|i| self.slots[i].as_ref())
    }
}
impl State {
    pub fn refresh_gear(&mut self, r: &Rules) {
        let seat = &mut self.seats[self.acting];
        let kind = seat.hero;
        seat.kit.mods = kind.map_or_else(Modifiers::default, |k| seat.kit.total(r, k.hero_slot(), &seat.kit.worn()));
    }
}
