//! Keep one set of instance buffers per mesh so a moving front need not resize every draw.
use super::*;
use bastion_core::crowd::{BANDS, Camera, Crowd};

#[derive(Default)]
pub(super) struct Army {
    crowd: Crowd,
    buffers: Vec<[PackedFloat32Array; BANDS]>,
    kind: usize,
    panorama: bool,
}

#[godot_api(secondary)]
impl BastionSim {
    #[func]
    fn crowd_terrain(&mut self, heights: PackedFloat32Array) {
        self.army.crowd.terrain(heights.as_slice());
    }

    #[func]
    fn crowd_view(&mut self, pose: Transform3D, lens: Vector3, sun: Vector3, limits: Vector4, awakened: bool) {
        self.army.crowd.look(Camera {
            eye: pose.origin.to_array(),
            right: (pose.basis * Vector3::RIGHT).to_array(),
            up: (pose.basis * Vector3::UP).to_array(),
            back: (pose.basis * Vector3::BACK).to_array(),
            sun: sun.to_array(),
            lens: lens.to_array(),
            near: limits.x,
            far: limits.y,
            fine: limits.z,
            pad: limits.w,
            awakened,
        });
    }

    #[func]
    fn split_crowd(&mut self, index: i32, height: f32, bands: i32) -> PackedInt32Array {
        let kind = index as usize;
        let (source, slots) = match &self.live {
            Some(l) => (l.frame.batch(index), l.frame.detail_slots(kind)),
            None => {
                let s = self.core.as_ref().unwrap();
                (s.batch(index), s.detail_slots(kind))
            }
        };
        let army = &mut self.army;
        army.kind = kind;
        if kind >= army.buffers.len() {
            army.buffers.resize_with(kind + 1, Default::default);
        }
        army.panorama = army.crowd.split(source, slots, height, bands as usize);
        if army.panorama {
            return PackedInt32Array::from(&[0, 0, slots.len() as i32, 0, 0][..]);
        }
        PackedInt32Array::from(&army.crowd.lists.each_ref().map(|rows| rows.len() as i32)[..])
    }

    #[func]
    fn crowd_rows(&mut self, level: i32) -> PackedFloat32Array {
        if self.army.panorama {
            return self.batch(self.army.kind as i32);
        }
        let army = &mut self.army;
        let rows = &army.crowd.lists[level as usize];
        let out = &mut army.buffers[army.kind][level as usize];
        // Keep slack small. The renderer uploads the whole buffer even when only a prefix is visible.
        let n = rows.len();
        let capacity = out.len() / 16;
        if n > capacity || n * 2 < capacity {
            let block = if n < 128 { 1 } else { 64 };
            out.resize(n.next_multiple_of(block) * 16);
        }
        let data = rows.as_flattened();
        out.as_mut_slice()[..data.len()].copy_from_slice(data);
        out.clone()
    }
}
