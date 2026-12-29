//! Locate the first drawn body under each death mark without copying or rescanning its whole batch.
use crate::{math::floor, model::MAX_BODIES};

const RADIUS: f32 = 0.3;
const SIDE: usize = 64;
const END: usize = usize::MAX;

struct Link {
    kind: usize,
    row: usize,
    next: usize,
}

pub struct Falls {
    heads: Vec<usize>,
    links: Vec<Link>,
    indexed: Vec<bool>,
}

impl Default for Falls {
    fn default() -> Self {
        Self { heads: vec![END; SIDE * SIDE], links: Vec::with_capacity(MAX_BODIES), indexed: vec![] }
    }
}

fn cell(x: i32, z: i32) -> usize {
    (x as usize % SIDE) + SIDE * (z as usize % SIDE)
}

impl Falls {
    pub fn reset(&mut self, kinds: usize) {
        self.indexed.clear();
        self.indexed.resize(kinds, false);
        self.heads.fill(END);
        self.links.clear();
    }

    fn add(&mut self, kind: usize, rows: &[[f32; 16]]) {
        for (i, row) in rows.iter().enumerate().rev() {
            let bin = cell(floor(row[3]) as i32, floor(row[11]) as i32);
            let next = std::mem::replace(&mut self.heads[bin], self.links.len());
            self.links.push(Link { kind, row: i, next });
        }
    }

    pub fn facing(&mut self, kind: usize, batch: &[f32], [x, z]: [f32; 2]) -> [f32; 4] {
        let rows = batch.as_chunks::<16>().0;
        let Some(&indexed) = self.indexed.get(kind) else { return [0.; 4] };
        if !indexed {
            self.add(kind, rows);
            self.indexed[kind] = true;
        }
        let mut best = rows.len();
        for j in floor(z - RADIUS) as i32..=floor(z + RADIUS) as i32 {
            for i in floor(x - RADIUS) as i32..=floor(x + RADIUS) as i32 {
                let mut at = self.heads[cell(i, j)];
                while at != END {
                    let link = &self.links[at];
                    at = link.next;
                    if link.kind != kind || link.row >= best {
                        continue;
                    }
                    let r = &rows[link.row];
                    let (dx, dz) = (r[3] - x, r[11] - z);
                    if dx * dx + dz * dz <= RADIUS * RADIUS {
                        best = link.row;
                        break;
                    }
                }
            }
        }
        rows.get(best).map_or([0.; 4], |r| [r[0], r[2], r[8], r[10]])
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn first_in_draw_order_even_across_cells_and_other_kinds() {
        let mut grid = Falls::default();
        let mut a = [[0.; 16]; 4];
        for (i, x) in [64., 0.1, -0.1, -0.2].into_iter().enumerate() {
            a[i][0] = i as f32;
            a[i][3] = x;
        }
        let rows = a.as_flattened();
        grid.reset(2);
        assert_eq!(grid.facing(0, rows, [-0.1, 0.])[0], 1.);
        assert_eq!(grid.facing(1, &rows[48..], [-0.1, 0.])[0], 3.);
        assert_eq!(grid.facing(0, rows, [-0.25, 0.])[0], 2.);
        assert_eq!(grid.facing(0, rows, [3., 3.]), [0.; 4]);
        assert_eq!(grid.links.len(), 5);
        grid.reset(2);
        assert_eq!(grid.facing(0, &[], [-0.1, 0.]), [0.; 4]);
    }

    #[test]
    fn a_full_delivery_indexes_the_horde_only_once() {
        let mut grid = Falls::default();
        grid.reset(1);
        let mut army = vec![[0.; 16]; 10000];
        for (i, row) in army.iter_mut().enumerate() {
            row[0] = i as f32;
            row[3] = (i % 100) as f32;
            row[11] = (i / 100) as f32;
        }
        for row in army.iter().rev().take(160) {
            assert_eq!(grid.facing(0, army.as_flattened(), [row[3], row[11]])[0], row[0]);
        }
        assert_eq!(grid.links.len(), army.len());
    }
}
