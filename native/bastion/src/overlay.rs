//! Rings and health bars. The client lays them out from a finished frame and its own selection, so a click shows in the
//! same picture however long the simulation still works on its step.
use crate::{
    local::{Pad, Selection},
    model::*,
    probe::Capsule,
};
/// Which ring it is. The shader keeps the colours.
#[derive(Clone, Copy)]
enum Ring {
    Own,
    Guided,
    Foe,
    HoverOwn,
    HoverFoe,
}
/// The way back to the last step sits in the first column, as in the unit batches.
fn row(out: &mut Vec<f32>, prev: P, p: P, y: f32, data: [f32; 4]) {
    out.extend_from_slice(&[prev.0 - p.0, 0., 0., p.0, 0., 1., 0., y, prev.1 - p.1, 0., 1., p.1]);
    out.extend_from_slice(&data);
}
/// Each row ends in `[half width, half depth, ring, lift above the ground]`.
pub fn rings(r: &Rules, actors: &[Capsule], pads: &[Pad], ui: &Selection, hover: u32, out: &mut Vec<f32>) {
    out.clear();
    let mut body = |u: &Capsule, kind: Ring| {
        row(out, u.prev, u.pos, u.base, [u.ring, u.ring, kind as u8 as f32, u.lift]);
    };
    let few = ui.picked.is_empty() && ui.inspect == 0;
    for u in actors.iter().filter(|u| u.visible && (!few || u.id == hover)) {
        let foe = !u.ally && !u.friend;
        if u.ally && ui.picked.contains(&u.id) {
            body(u, if u.auto { Ring::Guided } else { Ring::Own })
        } else if u.id == ui.inspect {
            body(u, if foe { Ring::Foe } else { Ring::Guided })
        } else if u.id == hover {
            body(u, if foe { Ring::HoverFoe } else { Ring::HoverOwn })
        }
    }
    for b in pads.iter().filter(|b| ui.wards.contains(&b.id) || b.id == ui.inspect) {
        let (w, d) = b.dims(r);
        let half = |v: i32| (v as f32 * 0.95 + 0.4) * 0.5;
        let kind = if b.own { Ring::Own } else { b.side() };
        row(out, b.at(), b.at(), b.footing(), [half(w), half(d), kind as u8 as f32, 0.]);
    }
}
/// Whose bars show: the hurt, everyone, or only the heroes.
pub const HURT: i32 = 0;
pub const ALWAYS: i32 = 1;
/// Each row ends in `[life left, width in metres, side, height above the feet]`. The side is 1 own, 2 friend, -1 foe.
pub fn bars(actors: &[Capsule], mode: i32, out: &mut Vec<f32>) {
    out.clear();
    for u in actors.iter().filter(|u| u.visible && !crate::war::lord(u.k)) {
        let mate = u.ally || u.friend;
        let hero = is_hero(u.k);
        let shown = match mode {
            ALWAYS => true,
            HURT => u.share < 1. && (mate || u.fresh),
            _ => hero,
        };
        if !shown {
            continue;
        }
        let wide = (u.radius * 1.9).clamp(if mate { 0.8 } else { 0.7 }, 4.2);
        let side = if u.ally { 1. } else { 2. - 3. * (!u.friend) as u8 as f32 };
        row(out, u.prev, u.pos, u.base, [u.share, wide, side, u.tall + 0.36]);
    }
}
impl Pad {
    fn side(&self) -> Ring {
        if self.hostile() { Ring::Foe } else { Ring::Guided }
    }
}
