//! One main-thread copy per live batch. Packed arrays use copy-on-write when the engine still needs a prior upload.
use bastion_core::worker::Frame;
use godot::prelude::*;
#[derive(Default)]
pub(super) struct Uploads {
    batches: Vec<PackedFloat32Array>,
    active: PackedInt32Array,
    felled: PackedInt32Array,
    pub radar: PackedByteArray,
    pub fog: PackedByteArray,
}
impl Uploads {
    pub fn batch(&mut self, frame: &Frame, index: i32) -> PackedFloat32Array {
        let source = frame.batch(index);
        if source.is_empty() {
            return PackedFloat32Array::new();
        }
        let slot = (index + 6) as usize;
        if slot >= self.batches.len() {
            self.batches.resize_with(slot + 1, Default::default)
        }
        let out = &mut self.batches[slot];
        if out.len() != source.len() {
            out.resize(source.len())
        }
        out.as_mut_slice().copy_from_slice(source);
        out.clone()
    }
    /// Keep a stable shade as actors enter or leave the visible list.
    pub fn nearby(source: &[f32], focus: Vector2, reach: f32, eye: Vector3, band: Vector2) -> PackedFloat32Array {
        let (from, to) = (band.x * band.x, band.y * band.y);
        let mut out = Vec::with_capacity(source.len());
        for (i, row) in source.as_chunks::<16>().0.iter().enumerate() {
            let (dx, dz) = (row[3] - focus.x, row[11] - focus.y);
            let away = eye.distance_squared_to(Vector3::new(row[3], row[7], row[11]));
            if dx * dx + dz * dz <= reach * reach && away >= from && away < to {
                out.extend_from_slice(&bastion_core::crowd::tinted(*row, i));
            }
        }
        out.into()
    }
    /// Feet that touch the ground in this step near the camera: `[kind, x, z, yaw, side]` rows, spread over the crowd.
    pub fn treads<'a>(
        batches: impl Iterator<Item = &'a [f32]>,
        focus: Vector2,
        reach: f32,
        most: usize,
    ) -> PackedFloat32Array {
        let mut out = vec![];
        for (k, source) in batches.enumerate() {
            for row in source.as_chunks::<16>().0 {
                let side = match row[12] {
                    v if (0. ..1.5).contains(&v) => 1.,
                    v if (9.5..11.).contains(&v) => -1.,
                    _ => continue,
                };
                if (row[3] - focus.x).powi(2) + (row[11] - focus.y).powi(2) < reach * reach {
                    out.push([k as f32, row[3], row[11], row[2].atan2(row[10]), side])
                }
            }
        }
        let every = out.len().div_ceil(most).max(1);
        out.iter().step_by(every).flatten().copied().collect()
    }
    /// Nearest stride, impact, wound or fall per kind in [kind, act, x, y, z] rows.
    pub fn heard<'a>(batches: impl Iterator<Item = &'a [f32]>, focus: Vector2, reach: f32) -> PackedFloat32Array {
        let mut out = vec![];
        for (k, source) in batches.enumerate() {
            let mut best = [(reach * reach, None); 4];
            for row in source.as_chunks::<16>().0 {
                let act = match row[12] {
                    _ if bastion_core::lands(row[6]) => 1,
                    v if (40. ..41.5).contains(&v) => 3,
                    _ if row[15] % 2. > 0.7 => 2,
                    v if (0. ..1.5).contains(&v) || (9.5..11.).contains(&v) => 0,
                    _ => continue,
                };
                let away = (row[3] - focus.x).powi(2) + (row[11] - focus.y).powi(2);
                if away < best[act].0 {
                    best[act] = (away, Some(row))
                }
            }
            for (act, (_, row)) in best.into_iter().enumerate() {
                if let Some(row) = row {
                    out.extend_from_slice(&[k as f32, act as f32, row[3], row[7], row[11]])
                }
            }
        }
        out.into()
    }
    /// How loud the horde around the camera is, and how many of it press the given homes.
    pub fn threat(dots: &[f32], focus: Vector2, reach: f32, homes: &[Vector2], radius: f32) -> Vector2 {
        let mut out = Vector2::ZERO;
        for &[x, z, friend] in dots.as_chunks::<3>().0 {
            if friend != 0. {
                continue;
            }
            let p = Vector2::new(x, z);
            out.x += (1. - p.distance_squared_to(focus) / (reach * reach)).max(0.).powi(2);
            out.y += homes.iter().any(|h| p.distance_squared_to(*h) < radius * radius) as u8 as f32;
        }
        out
    }
    /// The middle of everybody in these batches.
    pub fn middle<'a>(batches: impl Iterator<Item = &'a [f32]>) -> Vector2 {
        let (mut sum, mut n) = (Vector2::ZERO, 0);
        for row in batches.flat_map(|source| source.as_chunks::<16>().0) {
            sum += Vector2::new(row[3], row[11]);
            n += 1
        }
        sum / n.max(1) as f32
    }
    pub fn closest(dots: &[f32], p: Vector2, reach: f32, most: usize) -> PackedVector2Array {
        let mut near: Vec<_> = (dots.as_chunks::<3>().0.iter())
            .map(|&[x, z, friend]| (friend != 0., p.distance_squared_to(Vector2::new(x, z)), Vector2::new(x, z)))
            .filter(|b| b.1 <= reach * reach)
            .collect();
        near.sort_by(|a, b| (a.0, a.1).partial_cmp(&(b.0, b.1)).unwrap());
        near.into_iter().take(most).map(|b| b.2).collect()
    }
    pub fn active(&mut self, frame: &Frame) -> PackedInt32Array {
        let out = &mut self.active;
        if !out.as_slice().iter().copied().eq(frame.active_batches()) {
            out.resize(frame.active_batches().count());
            for (v, id) in out.as_mut_slice().iter_mut().zip(frame.active_batches()) {
                *v = id
            }
        }
        out.clone()
    }
    pub fn felled(&mut self, source: &[i32]) -> PackedInt32Array {
        if self.felled.as_slice() != source {
            self.felled.resize(source.len());
            self.felled.as_mut_slice().copy_from_slice(source);
        }
        self.felled.clone()
    }
}
pub fn pixels(out: &mut PackedByteArray, data: &[u8]) -> PackedByteArray {
    if out.len() != data.len() {
        out.resize(data.len())
    }
    out.as_mut_slice().copy_from_slice(data);
    out.clone()
}
