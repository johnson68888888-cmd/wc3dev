//! Only this crate knows Godot's ABI and owns engine values.
mod catalog;
mod companions;
mod crowd;
mod effects;
mod frame;
use bastion_core::{Catalog, Session, worker::Stream};
use godot::prelude::*;
mod land;
mod upload;
mod weave;
struct Bastion;
#[gdextension]
unsafe impl ExtensionLibrary for Bastion {}
#[derive(GodotClass)]
#[class(base=RefCounted,init)]
pub struct BastionSim {
    content: Option<Catalog>,
    diagnosis: String,
    archive: bastion_core::Archive,
    core: Option<Session>,
    live: Option<Stream>,
    uploads: upload::Uploads,
    army: crowd::Army,
    falls: bastion_core::worker::Falls,
    scratch: Vec<f32>,
    desk: land::Desk,
    ink: bastion_core::deeds::show::Ink,
    storm: bastion_core::deeds::show::storm::Storm,
    brawl: bastion_core::deeds::show::horde::Kit,
    homes: bastion_core::deeds::show::home::Air,
    blow: [f32; 3],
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
    fn rows(&self, index: i32) -> &[f32] {
        match &self.live {
            Some(l) => l.frame.batch(index),
            None => self.core().batch(index),
        }
    }
    fn core_mut(&mut self) -> &mut Session {
        self.core.as_mut().expect("configure before use")
    }
}
#[godot_api]
impl BastionSim {
    #[func]
    fn style(&mut self, json: GString) {
        let Ok(style) = serde_json::from_str(&json.to_string()) else { return };
        if let Some(l) = &mut self.live {
            l.style(style)
        } else if let Some(s) = &mut self.core {
            s.style(style)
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
    fn replay_info(&self, path: GString) -> GString {
        bastion_core::replay_info(std::path::Path::new(&path.to_string())).as_str().into()
    }
    #[func]
    fn watch_replay(&mut self, command: GString) -> i64 {
        self.agent().watch(&command.to_string()) as i64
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
    fn commanders(&mut self) -> bool {
        self.core_mut().commanders().is_ok()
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
    /// The plan under the pointer: `plots` as `[x, z, allowed, turned]` rows, and why the first refused one is.
    #[func]
    fn judge(&self, k: i32, p: Vector2, q: Vector2, vertical: bool, plan: bool) -> VarDictionary {
        let (k, p, q) = (k as usize, p.to_array(), q.to_array());
        let out = match &self.live {
            Some(l) if plan => l.plan(k, p, q, vertical),
            None if plan => self.core().plan(k, p, q, vertical),
            Some(l) => l.judge(k, p, q, vertical),
            None => self.core().judge(k, p, q, vertical),
        };
        let rows = out.plots.iter().flat_map(|v| [v.0.0, v.0.1, f32::from(v.1), f32::from(v.2)]);
        let mut d = VarDictionary::new();
        d.set("plots", &rows.collect::<PackedFloat32Array>());
        d.set("reason", out.reason);
        d
    }
    /// Free trees a sawmill here would take, and the wood in them.
    #[func]
    fn grove(&self, p: Vector2) -> Vector2i {
        let (n, wood) = match &self.live {
            Some(l) => l.grove(p.to_array()),
            None => self.core().grove(p.to_array()),
        };
        Vector2i::new(n as i32, wood)
    }
}
