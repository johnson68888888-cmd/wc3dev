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
        let slot = (index + 5) as usize;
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
