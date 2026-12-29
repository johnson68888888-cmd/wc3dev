//! Client layers and the scale conversion from each lair to world space.
use super::*;
/// The liquids: torn walls and the drops off them.
#[derive(Clone, Copy)]
pub enum Wet {
    Bile,
    Gore,
    /// Her blood, brighter and wetter than what is torn out of the living.
    Vein,
    Pyre,
}
pub const WETS: usize = 4;
pub(super) const WALLS: [usize; WETS] = [12, 8, 18, 28];
pub(super) const DROPS: [usize; WETS] = [330, 150, 620, 700];
/// Ground that is something else for a while: a hole, a pool. Raw rows of place, size, seed and age.
#[derive(Clone, Copy)]
pub enum Patch {
    Hole,
    Pool,
    Groove,
    /// Spilt blood, and the dusk over the floor of her dance.
    Spill,
    Gloom,
}
pub const PATCHES: usize = 5;
/// Steel and sinew of the runaway god.
#[derive(Clone, Copy)]
pub enum Iron {
    Spike,
    Plate,
    Cord,
}
pub const IRONS: usize = 3;
pub(super) const IRON: [usize; IRONS] = [12, 96, 60];
#[derive(Default)]
pub struct Works {
    pub walls: [Vec<[f32; 16]>; WETS],
    pub drops: [Vec<[f32; 16]>; WETS],
    pub patches: [Vec<[f32; 16]>; PATCHES],
    /// The four joints of the bone emperor's finger.
    pub bones: [Vec<[f32; 16]>; 4],
    pub irons: [Vec<[f32; 16]>; IRONS],
    pub night: night::Night,
    pub blood: blood::Blood,
    /// Pieces of the ground they broke (show/sod.rs).
    pub sods: Vec<[f32; 16]>,
    /// What stands about them (show/dread.rs), in the world's own metres.
    pub dreads: Vec<[f32; 16]>,
}
impl Works {
    pub fn clear(&mut self) {
        self.walls
            .iter_mut()
            .chain(&mut self.drops)
            .chain(&mut self.patches)
            .chain(&mut self.bones)
            .chain(&mut self.irons)
            .chain(&mut self.night.lists)
            .chain(&mut self.blood.lists)
            .chain([&mut self.dreads, &mut self.sods])
            .for_each(Vec::clear)
    }
    pub fn lists(&self) -> impl Iterator<Item = &Vec<[f32; 16]>> {
        self.walls
            .iter()
            .chain(&self.drops)
            .chain(&self.patches)
            .chain(&self.bones)
            .chain(&self.irons)
            .chain(&self.night.lists)
            .chain(&self.blood.lists)
    }
}
/// Which numbers of a row are metres.
#[derive(Clone, Copy)]
pub(super) enum Row {
    Card,
    Solid,
    Ribbon,
    Wall,
}
impl Row {
    fn grow(self, row: &mut [f32; 16], k: f32) {
        let own: &[usize] = match self {
            Row::Card => &[0, 1, 2, 3, 7],
            Row::Solid | Row::Ribbon => &[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
            Row::Wall => &[0, 1, 3, 4, 5, 6],
        };
        for &i in own {
            row[i] *= k
        }
    }
}
/// Every list a show may add to, with the kind of its rows.
fn lists(s: &mut Storm) -> impl Iterator<Item = (Row, &mut Vec<[f32; 16]>)> {
    let cards = [&mut s.beams, &mut s.jets, &mut s.rings, &mut s.dusts, &mut s.smokes, &mut s.sparks];
    let w = &mut s.works;
    cards
        .into_iter()
        .chain(&mut w.patches)
        .chain(&mut s.loom.cards)
        .map(|l| (Row::Card, l))
        .chain(
            s.relics
                .iter_mut()
                .chain([&mut s.gobs, &mut w.sods])
                .chain(&mut w.drops)
                .chain(&mut w.bones)
                .chain(&mut w.irons)
                .map(|l| (Row::Solid, l)),
        )
        .chain(s.walls.iter_mut().chain(&mut w.walls).map(|l| (Row::Wall, l)))
        .chain([(Row::Ribbon, &mut s.ribbons)])
        .chain(w.night.rows())
        .chain(w.blood.rows())
}
/// Rock and slabs of the floor, as pieces of the very ground they came out of.
pub fn torn_ground(s: &mut Storm, kind: Relic, row: &[f32; 16]) {
    let p = [row[3], row[7], row[11]];
    let k = s.lens;
    let rest = s.lay.unwrap_or([p[0], p[2]]).map(|v| v * k);
    let seed = ((rest[0] * 31.).abs() + (rest[1] * 17.).abs() + (row[0] + row[6]).abs() * 900.) as i32;
    let own = sod::axes(row);
    let (axes, yaw) = match kind {
        Relic::Slab => {
            let axes = sod::plate(row);
            (axes, sod::lay(&axes))
        }
        Relic::Crust => ([mul(own[0], 0.5), mul(own[1], 0.24), mul(own[2], 0.5)], 0.),
        // A lump is as thick as it is wide.
        _ => ([mul(own[0], 0.55), mul(own[1], 0.72), mul(own[2], 0.5)], 0.),
    };
    let heat = row[12].min(1.4);
    sod::put(&mut s.works.sods, p, axes, sod::Piece { rest, yaw, seed, heat, wet: 0. }, k)
}
/// Draws `f` through a lens of `k`: what it adds in its own metres comes out in the world's.
pub(super) fn through(s: &mut Storm, k: f32, f: impl FnOnce(&mut Storm)) {
    let before: Vec<usize> = lists(s).map(|(_, l)| l.len()).collect();
    let eye = s.eye;
    s.lens = k;
    s.eye = eye.map(|v| v / k);
    f(s);
    s.lens = 1.;
    s.eye = eye;
    for ((kind, list), from) in lists(s).zip(before) {
        list[from..].iter_mut().for_each(|row| kind.grow(row, k))
    }
}
