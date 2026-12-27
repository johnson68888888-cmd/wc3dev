//! Only this crate knows Godot's ABI and owns engine values.
use bastion_core::{Catalog, Session, worker::Stream};
use godot::prelude::*;
struct Bastion;
#[gdextension]
unsafe impl ExtensionLibrary for Bastion {}
#[derive(GodotClass)]
#[class(base=RefCounted,init)]
pub struct BastionSim {
    content: Option<Catalog>,
    diagnosis: String,
    core: Option<Session>,
    live: Option<Stream>,
    batches: Vec<PackedFloat32Array>,
}
fn message(result: Result<(), &'static str>) -> GString {
    result.err().unwrap_or_default().into()
}
impl BastionSim {
    fn agent(&mut self) -> &mut Stream {
        self.live.as_mut().expect("start_stream before play")
    }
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
    fn catalog(&mut self, folder: GString, mods: GString) -> GString {
        let root = std::path::PathBuf::from(folder.to_string());
        let mods = std::path::PathBuf::from(mods.to_string());
        match Catalog::load(&root, &mods) {
            Err(why) => {
                self.diagnosis = why;
                GString::new()
            }
            Ok(value) => {
                self.diagnosis = value.notices.join("\n");
                let data = value.screen.as_str().into();
                self.content = Some(value);
                data
            }
        }
    }
    #[func]
    fn problems(&self) -> GString {
        self.diagnosis.as_str().into()
    }
    #[func]
    fn picture(&self, key: GString) -> PackedByteArray {
        self.content.as_ref().unwrap().image(&key.to_string()).into()
    }
    #[func]
    fn configure(&mut self, trees: PackedFloat32Array, terrain: PackedFloat32Array, folder: GString) {
        self.core = Some(Session::new(
            self.content.as_ref().unwrap(),
            trees.as_slice(),
            terrain.as_slice(),
            folder.to_string().into(),
        ))
    }
    #[func]
    fn start_stream(&mut self) -> bool {
        if let Some(v) = &self.live {
            return !v.failed;
        }
        self.live = self.core.take().and_then(|s| Stream::start(s).ok());
        self.live.is_some()
    }
    #[func]
    fn launch(&mut self, json: GString) -> i64 {
        let Ok(start) = serde_json::from_str(&json.to_string()) else { return 0 };
        self.agent().launch(start) as i64
    }
    #[func]
    fn submit(&mut self, json: GString) -> i64 {
        self.agent().command(json.to_string()) as i64
    }
    #[func]
    fn store_game(&mut self, path: GString, local: GString) -> i64 {
        self.agent().save(path.to_string().into(), local.to_string()) as i64
    }
    #[func]
    fn write_replay(&mut self, path: GString) -> i64 {
        self.agent().record(path.to_string().into()) as i64
    }
    #[func]
    fn schedule(&mut self, n: i32) -> i32 {
        self.agent().request(n.max(0) as u32) as i32
    }
    #[func]
    fn receive(&mut self) -> i32 {
        let l = self.agent();
        let changed = l.poll();
        if l.failed {
            return -1;
        }
        i32::from(changed) | (i32::from(!l.replies.is_empty()) << 1) | (i32::from(l.map_changed) << 2)
    }
    #[func]
    fn receipts(&mut self) -> GString {
        let l = self.agent();
        let json = serde_json::to_string(&l.replies).unwrap();
        l.replies.clear();
        json.as_str().into()
    }
    #[func]
    fn completed(&mut self) -> i32 {
        self.agent().steps as i32
    }
    #[func]
    fn elapsed_us(&mut self) -> i64 {
        self.agent().cost as i64
    }
    #[func]
    fn outstanding(&mut self) -> i32 {
        self.agent().pending as i32
    }
    #[func]
    fn shutdown(&mut self) {
        if let Some(l) = self.live.as_mut() {
            l.stop()
        }
    }
    #[func]
    fn stopped(&self) -> bool {
        self.live.as_ref().is_none_or(Stream::stopped)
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
        if let Some(l) = &self.live {
            return message(l.check_site(key as usize, x, z, vertical));
        }
        message(self.core().check_site(key as usize, x, z, vertical))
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
            return l.frame.summary.as_str().into();
        }
        self.core_mut().summary().as_str().into()
    }
    #[func]
    fn hit_actor(&self, eye: Vector3, ray: Vector3, pad: f32, foes: bool) -> i64 {
        if let Some(l) = &self.live {
            return l.frame.hit_actor(eye.to_array(), ray.to_array(), pad, foes);
        }
        self.core().hit_actor(eye.to_array(), ray.to_array(), pad, foes)
    }
    #[func]
    fn active_batches(&self) -> PackedInt32Array {
        if let Some(l) = &self.live {
            return l.frame.active_batches().collect();
        }
        self.core().active_batches().collect()
    }
    #[func]
    fn batch(&mut self, index: i32) -> PackedFloat32Array {
        let Some(l) = &self.live else { return self.core().batch(index).into() };
        let source = l.frame.batch(index);
        if source.is_empty() {
            return PackedFloat32Array::new();
        }
        let slot = (index + 4) as usize;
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
    #[func]
    fn felled(&self) -> PackedInt32Array {
        if let Some(l) = &self.live {
            return l.frame.felled().into();
        }
        self.core().felled().collect()
    }
    #[func]
    fn minimap(&mut self) -> PackedByteArray {
        if let Some(l) = &self.live {
            return l.radar.as_slice().into();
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
    fn explore(&mut self, k: i32, p: Vector2, difficulty: f32, fog: bool, sky: i32) -> GString {
        message(self.core_mut().explore(k as usize, p.to_array(), difficulty, fog, sky as usize))
    }
    #[func]
    fn fog(&self) -> PackedByteArray {
        if let Some(l) = &self.live {
            return l.fog.as_slice().into();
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
