//! Frame buffers, reports and snapshots exposed to GDScript.
use super::*;
#[godot_api(secondary)]
impl BastionSim {
    #[func]
    fn realm(&self) -> PackedByteArray {
        match &self.live {
            Some(l) => l.realm(),
            None => self.core().realm(),
        }
        .into()
    }
    /// Rings under the selection and under the body `hover`. They follow a click at once, without the simulation.
    #[func]
    fn rings(&mut self, hover: i64) -> PackedFloat32Array {
        let out = &mut self.scratch;
        match &self.live {
            Some(l) => l.rings(hover as u32, out),
            None => self.core.as_ref().unwrap().rings(hover as u32, out),
        }
        out.as_slice().into()
    }
    #[func]
    fn bars(&mut self, mode: i32) -> PackedFloat32Array {
        let out = &mut self.scratch;
        match &self.live {
            Some(l) => l.bars(mode, out),
            None => self.core.as_ref().unwrap().bars(mode, out),
        }
        out.as_slice().into()
    }
    /// Where a fighter in sight stands. Somebody else may have struck it down already.
    #[func]
    fn whereabouts(&self, id: i64) -> Vector2 {
        let p = match &self.live {
            Some(l) => l.frame.whereabouts(id as u32),
            None => self.core().whereabouts(id as u32),
        };
        p.map_or(Vector2::INF, |p| Vector2::new(p[0], p[1]))
    }
    #[func]
    fn chosen(&self) -> PackedInt32Array {
        match &self.live {
            Some(l) => l.chosen(),
            None => self.core().chosen(),
        }
        .into()
    }
    #[func]
    fn profile(&mut self, capture: bool) {
        if let Some(l) = &mut self.live { l.profile(capture) } else { self.core_mut().profile(capture) }
    }
    #[func]
    fn costs(&self) -> GString {
        if let Some(l) = &self.live {
            return l.costs.as_str().into();
        }
        self.core().costs().as_str().into()
    }
    #[func]
    fn advance(&mut self, count: i32) -> i64 {
        self.core_mut().advance(count.max(0) as u32) as i64
    }
    #[func]
    fn cargo(&self) -> GString {
        if let Some(l) = &self.live {
            return l.frame.cargo.as_ref().into();
        }
        self.core().cargo().as_str().into()
    }
    #[func]
    fn academy(&self) -> GString {
        if let Some(l) = &self.live {
            return l.frame.academy.as_ref().into();
        }
        self.core().academy().as_str().into()
    }
    #[func]
    fn summary(&mut self) -> GString {
        if let Some(l) = &self.live {
            return l.summary().as_str().into();
        }
        self.core_mut().summary().as_str().into()
    }
    /// What `tactics/news.gd` lays over the last panel. Without the worker it is always the whole one.
    #[func]
    fn news(&mut self) -> GString {
        if let Some(l) = &mut self.live {
            return l.news().as_str().into();
        }
        format!("[[{}]]", self.core_mut().summary()).as_str().into()
    }
    #[func]
    fn hit_actor(&self, eye: Vector3, ray: Vector3, pad: f32, foes: bool) -> i64 {
        if let Some(l) = &self.live {
            return l.frame.hit_actor(eye.to_array(), ray.to_array(), pad, foes);
        }
        self.core().hit_actor(eye.to_array(), ray.to_array(), pad, foes)
    }
    #[func]
    fn active_batches(&mut self) -> PackedInt32Array {
        if let Some(l) = &self.live {
            return self.uploads.active(&l.frame);
        }
        self.core().active_batches().collect()
    }
    #[func]
    pub(super) fn batch(&mut self, index: i32) -> PackedFloat32Array {
        let Some(l) = &self.live else { return self.core().batch(index).into() };
        self.uploads.batch(&l.frame, index)
    }
    /// Where the fight is.
    #[func]
    fn middle(&self) -> Vector2 {
        let Some(l) = &self.live else {
            return upload::Uploads::middle(self.core().active_batches().map(|k| self.rows(k)));
        };
        upload::Uploads::middle(l.frame.active_batches().map(|k| self.rows(k)))
    }
    #[func]
    fn start_falls(&mut self, kinds: i32) {
        self.falls.reset(kinds as usize);
    }
    #[func]
    fn facing_at(&mut self, kind: i32, at: Vector2) -> Vector4 {
        let rows = match &self.live {
            Some(l) => l.frame.batch(kind),
            None => self.core.as_ref().unwrap().batch(kind),
        };
        Vector4::from_array(self.falls.facing(kind as usize, rows, at.to_array()))
    }
    #[func]
    fn nearby(&self, index: i32, focus: Vector2, reach: f32, eye: Vector3, band: Vector2) -> PackedFloat32Array {
        upload::Uploads::nearby(self.rows(index), focus, reach, eye, band)
    }
    #[func]
    fn heard(&self, kinds: i32, focus: Vector2, reach: f32) -> PackedFloat32Array {
        upload::Uploads::heard((0..kinds).map(|k| self.rows(k)), focus, reach)
    }
    #[func]
    fn treads(&self, kinds: i32, focus: Vector2, reach: f32, most: i32) -> PackedFloat32Array {
        upload::Uploads::treads((0..kinds).map(|k| self.rows(k)), focus, reach, most.max(1) as usize)
    }
    #[func]
    fn threat(&self, focus: Vector2, reach: f32, homes: PackedVector2Array, radius: f32) -> Vector2 {
        upload::Uploads::threat(self.rows(-3), focus, reach, homes.as_slice(), radius)
    }
    /// The `most` bodies nearest to `p` within `reach`, foes before friends: x and z of each.
    #[func]
    fn closest(&self, p: Vector2, reach: f32, most: i32) -> PackedVector2Array {
        upload::Uploads::closest(self.rows(-3), p, reach, most.max(0) as usize)
    }
    #[func]
    fn felled(&mut self) -> PackedInt32Array {
        if let Some(l) = &self.live {
            return self.uploads.felled(l.frame.felled());
        }
        self.core().felled().collect()
    }
    #[func]
    fn minimap(&mut self) -> PackedByteArray {
        if let Some(l) = &self.live {
            return upload::pixels(&mut self.uploads.radar, &l.radar);
        }
        self.core_mut().minimap().as_slice().into()
    }
    #[func]
    fn preview(&self, k: i32) -> PackedByteArray {
        if let Some(l) = &self.live {
            return l.preview(k as usize).as_slice().into();
        }
        self.core().preview(k as usize).as_slice().into()
    }
    #[func]
    fn council(&mut self, json: GString) -> GString {
        message(self.core_mut().council(&json.to_string()))
    }
    #[func]
    fn fog(&mut self) -> PackedByteArray {
        if let Some(l) = &self.live {
            return upload::pixels(&mut self.uploads.fog, &l.fog);
        }
        self.core().fog().into()
    }
    #[func]
    fn heights(&self) -> PackedFloat32Array {
        if let Some(l) = &self.live {
            return l.frame.heights().into();
        }
        self.core().heights().into()
    }
    #[func]
    fn trees(&self) -> PackedFloat32Array {
        if let Some(l) = &self.live {
            return l.frame.trees().into();
        }
        self.core().trees().into()
    }
    #[func]
    fn landscape(&self) -> PackedByteArray {
        if let Some(l) = &self.live {
            return l.frame.landscape().into();
        }
        self.core().landscape().into()
    }
    #[func]
    fn events(&mut self) -> GString {
        if let Some(l) = &mut self.live {
            return l.events().into();
        }
        self.core_mut().events().into()
    }
    #[func]
    fn snapshot(&self) -> GString {
        self.core().snapshot().as_str().into()
    }
    #[func]
    fn restore(&mut self, data: GString) -> bool {
        self.core_mut().restore(&data.to_string())
    }
}
