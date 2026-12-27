//! Only this crate knows Godot's ABI and owns engine values.
use bastion_core::Session;
use godot::prelude::*;
struct Bastion;
#[gdextension]
unsafe impl ExtensionLibrary for Bastion {}
#[derive(GodotClass)]
#[class(base=RefCounted,init)]
pub struct BastionSim {
    core: Option<Session>,
}
fn message(result: Result<(), &'static str>) -> GString {
    result.err().unwrap_or_default().into()
}
impl BastionSim {
    fn core(&self) -> &Session {
        self.core.as_ref().expect("configure before use")
    }
    fn core_mut(&mut self) -> &mut Session {
        self.core.as_mut().expect("configure before use")
    }
}
#[godot_api]
impl BastionSim {
    #[func]
    fn configure(&mut self, table: GString, trees: PackedFloat32Array, terrain: PackedFloat32Array, folder: GString) {
        self.core =
            Some(Session::new(&table.to_string(), trees.as_slice(), terrain.as_slice(), folder.to_string().into()))
    }
    #[func]
    fn begin(&mut self, seed: i64, level: f32, mass: bool) {
        self.core_mut().begin(seed as u32, level, mass)
    }
    #[func]
    fn five(&mut self, formation: PackedFloat32Array, style: i32, tier: i32) -> bool {
        self.core_mut().five(formation.as_slice(), style as u8, tier as usize)
    }
    #[func]
    fn trial(&mut self, k: i32) {
        self.core_mut().trial(k as usize)
    }
    #[func]
    fn encounter(&mut self, k: i32, kind: i32) {
        self.core_mut().encounter(k as usize, kind as u8)
    }
    #[func]
    fn command(&mut self, text: GString) -> GString {
        message(self.core_mut().command(&text.to_string()))
    }
    #[func]
    fn check_site(&self, key: i32, x: f32, z: f32, vertical: bool) -> GString {
        message(self.core().check_site(key as usize, x, z, vertical))
    }
    #[func]
    fn profile(&mut self, capture: bool) {
        self.core_mut().profile(capture)
    }
    #[func]
    fn costs(&self) -> GString {
        self.core().costs().as_str().into()
    }
    #[func]
    fn advance(&mut self, count: i32) -> i64 {
        self.core_mut().advance(count.max(0) as u32) as i64
    }
    #[func]
    fn cargo(&self) -> GString {
        self.core().cargo().as_str().into()
    }
    #[func]
    fn academy(&self) -> GString {
        self.core().academy().as_str().into()
    }
    #[func]
    fn summary(&mut self) -> GString {
        self.core_mut().summary().as_str().into()
    }
    #[func]
    fn hit_actor(&self, eye: Vector3, ray: Vector3, pad: f32, foes: bool) -> i64 {
        self.core().hit_actor(eye.to_array(), ray.to_array(), pad, foes)
    }
    #[func]
    fn active_batches(&self) -> PackedInt32Array {
        self.core().active_batches().collect()
    }
    #[func]
    fn batch(&self, index: i32) -> PackedFloat32Array {
        self.core().batch(index).into()
    }
    #[func]
    fn felled(&self) -> PackedInt32Array {
        self.core().felled().collect()
    }
    #[func]
    fn minimap(&mut self) -> PackedByteArray {
        self.core_mut().minimap().as_slice().into()
    }
    #[func]
    fn preview(&self, k: i32) -> PackedByteArray {
        self.core().preview(k as usize).as_slice().into()
    }
    #[func]
    fn explore(&mut self, k: i32, p: Vector2, difficulty: f32, fog: bool, sky: i32) -> GString {
        message(self.core_mut().explore(k as usize, p.to_array(), difficulty, fog, sky as usize))
    }
    #[func]
    fn fog(&self) -> PackedByteArray {
        self.core().fog().into()
    }
    #[func]
    fn heights(&self) -> PackedFloat32Array {
        self.core().heights().into()
    }
    #[func]
    fn trees(&self) -> PackedFloat32Array {
        self.core().trees().into()
    }
    #[func]
    fn landscape(&self) -> PackedByteArray {
        self.core().landscape().into()
    }
    #[func]
    fn events(&mut self) -> i64 {
        self.core_mut().events() as i64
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
