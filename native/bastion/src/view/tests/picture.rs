//! Read the same instance channels as actor.gdshader and the separate calamity clock in war/effects.gd.
use super::*;
use crate::war;

#[derive(Clone, Copy, Default)]
pub(super) struct Picture {
    pub p: P,
    pub y: f32,
    pub yaw: f32,
    pub clip: u32,
    pub key: f32,
    pub blend: f32,
    pub from: f32,
    pub cycle: f32,
}

fn group(r: &Rules, k: UnitKind, key: f32) -> u32 {
    if key < 80. || is_hero(k) || r.units[k].wild.active() {
        return (key / 20.) as u32;
    }
    if let Some(m) = r.sky.machine(k) {
        return m.clips.iter().find(|c| (c.base..c.base + c.frames).contains(&key)).map_or(4, |c| c.base as u32);
    }
    if let Some(m) = r.arcane.mage(k) {
        return m.clips.iter().find(|c| (c.base..c.base + c.frames).contains(&key)).map_or(4, |c| c.base as u32);
    }
    if let Some(m) = r.tide.fighter(k) {
        return m.skills.iter().find(|c| (c.base..c.base + c.frames).contains(&key)).map_or(4, |c| c.base as u32);
    }
    if let Some(m) = r.legion.kin(k) {
        let mut start = 80;
        for n in &m.frames {
            if key < (start + n) as f32 {
                return start;
            }
            start += n;
        }
    }
    if r.doom.servitor(k).is_some() {
        return if key < 112. {
            80
        } else if key < 156. {
            112
        } else {
            156
        };
    }
    4
}
fn between(a: P, b: P, back: f32) -> P {
    a.offset((b.0 - a.0) * back, (b.1 - a.1) * back)
}
pub(super) fn angle(delta: f32) -> f32 {
    use std::f32::consts::{PI, TAU};
    (delta + PI).rem_euclid(TAU) - PI
}
impl Picture {
    pub fn read(g: &Sim, r: &Rules, u: &Body, v: &View, back: f32) -> Option<Self> {
        if war::lord(u.k) {
            let a = g.s.war.actors.iter().find(|a| a.id == u.id)?;
            let c = &r.war.forms[a.form].clips[a.clip];
            let t = ((g.s.step - a.start) as f32 - back).max(0.) * DT / c.seconds;
            let part = if a.clip < 2 { t.fract() } else { t.min(1.) };
            return Some(Self {
                p: between(a.last, a.prev, back),
                y: g.height(a.last) * (1. - back) + g.height(a.prev) * back,
                yaw: a.yaw + angle(a.old_yaw - a.yaw) * back,
                clip: [3, 0, 2].get(a.clip).copied().unwrap_or(80 + c.start),
                key: c.start as f32 + part * (c.frames - 1) as f32,
                cycle: (c.frames - 1) as f32,
                ..Self::default()
            });
        }
        let row = v.batches[u.k.index()].get(..16)?;
        let mut pace = (row[15] / 512.).floor();
        if pace >= 64. && row[12] >= 20. {
            pace = 64. - pace
        }
        let first = (row[12] / 20.).floor() * 20.;
        let mut key = row[12] - pace * back / 16.;
        let loose = !u.hero() && !r.units[u.k].wild.active() && row[12] >= 80.;
        if key < first && !loose {
            let wraps = first == 0. || first == 60. || first == 100. && u.k == UnitKind::BLADEMASTER;
            key = if wraps { key + 19. } else { first }
        }
        let note = (row[6] * 1e7).round() as u32;
        let blend = match note & 7 {
            n @ 1..=2 => ((2 - n) as f32 + back) * 0.5,
            n @ 3..=6 => ((6 - n) as f32 + back) * 0.25,
            _ => 0.,
        };
        Some(Self {
            p: P(row[3] + row[13] * back, row[11] + row[14] * back),
            y: row[7] + row[4] * back,
            yaw: row[2].atan2(row[0]) - row[1] * 1e3 * back - r.units[u.k].yaw,
            clip: group(r, u.k, row[12]),
            key,
            blend,
            from: (note >> 4) as f32 / 8.,
            cycle: 19.,
        })
    }
}
