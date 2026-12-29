//! Footprints for rows of buildings and stepped wall lines.
use crate::{
    math,
    model::*,
    research::{GATE, STONE, WOOD},
};
/// Longest dragged wall in cells, and longest dragged row of anything else.
const LINE: usize = 200;
const ROW: i32 = 20;
/// One footprint of a placement: its centre and whether it lies along the other axis.
pub type Plot = (P, bool);
/// Footprints between the press and the pointer: walls step cell by cell, anything else stands side by side.
pub fn plots(r: &Rules, k: Building, p: P, q: P, vertical: bool) -> Vec<Plot> {
    let (dx, dz) = (math::round(q.0 - p.0) as i32, math::round(q.1 - p.1) as i32);
    if k == GATE || k == CC || (dx, dz) == (0, 0) {
        return vec![(p, vertical)];
    }
    let (ax, az) = (dx.abs(), dz.abs());
    if !matches!(k, WOOD | STONE) {
        let along = ax >= az;
        let size = r.buildings[k].dims(vertical);
        let (len, side) = if along { (dx, size.0) } else { (dz, size.1) };
        let step = (len.signum() * side) as f32;
        return (0..(len.abs() / side + 1).min(ROW))
            .map(|i| i as f32 * step)
            .map(|d| (if along { p.offset(d, 0.) } else { p.offset(0., d) }, vertical))
            .collect();
    }
    let mut line = vec![(p, false)];
    let (mut ix, mut iz) = (0, 0);
    while (ix < ax || iz < az) && line.len() < LINE {
        let across = iz >= az || ix < ax && (2 * ix + 1) * az < (2 * iz + 1) * ax;
        if across {
            ix += 1
        } else {
            iz += 1
        }
        line.push((p.offset((ix * dx.signum()) as f32, (iz * dz.signum()) as f32), !across));
    }
    line[0].1 = line[1].1;
    line
}
